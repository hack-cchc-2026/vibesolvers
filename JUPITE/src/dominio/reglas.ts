// Reglas versionadas: cada regla de operación (cuándo derivar, a quién avisar, cuántos reintentos)
// dice su disparador, datos mínimos, exclusiones, acción, aprobador, responsable, plazo interno,
// alternativa ante fallo y criterio de cierre. Solo la jefatura publica una versión nueva; cada
// versión guarda autor, vigencia y motivo, y la anterior se puede recuperar (restaurar crea una
// versión nueva con el contenido viejo: nada se borra). Las correcciones del equipo alimentan
// una revisión, nunca un cambio automático.

import { ErrorDeDatos } from "./agenda.ts";
import { exigirPermiso, type ActorGobernanza } from "./gobernanza.ts";
import { aTexto, texto } from "./texto.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

/** Un parámetro configurable de la regla (reintentos, minutos de acuse…). */
export type ValorParametro = number | string | boolean;

export interface ContenidoRegla {
  id: string;
  nombre: string;
  disparador: string;
  datos_minimos: string;
  exclusiones: string;
  accion: string;
  aprobador: string;
  responsable: string;
  plazo_interno: string;
  alternativa: string;
  cierre: string;
  parametros: Readonly<Record<string, ValorParametro>>;
}

export interface VersionRegla extends ContenidoRegla {
  version: number;
  autor: ActorGobernanza | "inicial";
  creado: string;
  vigente_desde: string;
  motivo: string;
  /** Si es una restauración, la versión cuyo contenido recupera. */
  restaura?: number;
}

/** Como la regla se cita en la traza: «derivacion_constructora@v2». */
export function citaRegla(r: Pick<VersionRegla, "id" | "version">): string {
  return `${r.id}@v${String(r.version)}`;
}

type Historial = Record<string, VersionRegla[]>;

export class Reglas {
  private readonly almacen: Almacen;
  private readonly iniciales: readonly ContenidoRegla[];

  constructor(almacen: Almacen, iniciales: readonly ContenidoRegla[]) {
    this.almacen = almacen;
    this.iniciales = iniciales;
  }

  private async historial(): Promise<Historial> {
    const guardado = (await this.almacen.get<Historial>("reglas")) ?? {};
    const h: Historial = { ...guardado };
    for (const r of this.iniciales)
      h[r.id] ??= [
        {
          ...r,
          version: 1,
          autor: "inicial",
          creado: "2026-12-01T12:00:00.000Z",
          vigente_desde: "2026-12-01T12:00:00.000Z",
          motivo: "Valores iniciales configurables, mientras la empresa no indique otros",
        },
      ];
    return h;
  }

  /** La versión vigente de cada regla a esta hora, con su historial. */
  async lista(ahora: Date): Promise<{ vigente: VersionRegla; versiones: VersionRegla[] }[]> {
    const h = await this.historial();
    return Object.values(h).map((versiones) => ({
      vigente: vigenteDe(versiones, ahora),
      versiones,
    }));
  }

  async vigente(id: string, ahora: Date): Promise<VersionRegla> {
    const versiones = (await this.historial())[id];
    if (!versiones) throw new ErrorDeDatos(`No existe la regla ${id}.`);
    return vigenteDe(versiones, ahora);
  }

  /** Un parámetro de la regla vigente, con el valor por defecto si la regla no lo trae. */
  async parametro<T extends ValorParametro>(
    id: string,
    nombre: string,
    ahora: Date,
    defecto: T,
  ): Promise<T> {
    const valor = (await this.vigente(id, ahora)).parametros[nombre];
    return typeof valor === typeof defecto ? (valor as T) : defecto;
  }

  /** La jefatura publica una versión con parámetros o textos cambiados. */
  async publicar(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<VersionRegla> {
    const quien = exigirPermiso(actor, "publicar_regla", body.motivo);
    const h = await this.historial();
    const id = aTexto(body.id);
    const versiones = h[id];
    if (!versiones) throw new ErrorDeDatos(`No existe la regla ${id}.`);
    const actual = vigenteDe(versiones, ahora);
    const pedidos = (
      typeof body.parametros === "object" && body.parametros !== null ? body.parametros : {}
    ) as Record<string, unknown>;
    const parametros: Record<string, ValorParametro> = { ...actual.parametros };
    for (const [k, v] of Object.entries(pedidos)) {
      const antes = actual.parametros[k];
      if (antes === undefined) throw new ErrorDeDatos(`La regla ${id} no tiene el parámetro ${k}.`);
      parametros[k] = convertir(v, antes, k);
    }
    const plazo = texto(body.plazo_interno, 200);
    const desde = texto(body.vigente_desde, 40);
    const vigenteDesde =
      desde && !Number.isNaN(Date.parse(desde))
        ? new Date(desde).toISOString()
        : ahora.toISOString();
    return this.guardar(h, {
      ...actual,
      parametros,
      ...(plazo ? { plazo_interno: plazo } : {}),
      version: (versiones.at(-1)?.version ?? 0) + 1,
      autor: quien.actor,
      creado: ahora.toISOString(),
      vigente_desde: vigenteDesde,
      motivo: quien.motivo,
    });
  }

  /** Recupera el contenido de una versión anterior como versión nueva (vigente desde ahora). */
  async restaurar(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<VersionRegla> {
    const quien = exigirPermiso(actor, "publicar_regla", body.motivo);
    const h = await this.historial();
    const id = aTexto(body.id);
    const versiones = h[id] ?? [];
    const numero = Number(body.version);
    const vieja = versiones.find((v) => v.version === numero);
    if (!vieja)
      throw new ErrorDeDatos(`La regla ${id} no tiene la versión ${String(body.version)}.`);
    const {
      version: _v,
      autor: _a,
      creado: _c,
      vigente_desde: _d,
      motivo: _m,
      restaura: _r,
      ...contenido
    } = vieja;
    return this.guardar(h, {
      ...contenido,
      version: (versiones.at(-1)?.version ?? 0) + 1,
      autor: quien.actor,
      creado: ahora.toISOString(),
      vigente_desde: ahora.toISOString(),
      motivo: quien.motivo,
      restaura: vieja.version,
    });
  }

  private async guardar(h: Historial, nueva: VersionRegla): Promise<VersionRegla> {
    const versiones = h[nueva.id] ?? [];
    await guardarJuntas(this.almacen, { reglas: { ...h, [nueva.id]: [...versiones, nueva] } });
    return nueva;
  }

  async reiniciar(): Promise<void> {
    await guardarJuntas(this.almacen, { reglas: {} });
  }
}

/** La última versión ya vigente (las programadas a futuro esperan su fecha). */
function vigenteDe(versiones: readonly VersionRegla[], ahora: Date): VersionRegla {
  const ya = versiones.filter((v) => Date.parse(v.vigente_desde) <= ahora.getTime());
  const v = ya.at(-1) ?? versiones[0];
  if (!v) throw new ErrorDeDatos("Regla sin versiones.");
  return v;
}

/** Convierte lo que llega del formulario al tipo que ya tenía el parámetro. */
function convertir(valor: unknown, antes: ValorParametro, nombre: string): ValorParametro {
  if (typeof antes === "number") {
    const n = Number(valor);
    if (!Number.isFinite(n) || n < 0)
      throw new ErrorDeDatos(`${nombre} debe ser un número positivo.`);
    return n;
  }
  if (typeof antes === "boolean") return valor === true || valor === "true";
  const t = texto(valor, 200);
  if (!t) throw new ErrorDeDatos(`${nombre} no puede quedar vacío.`);
  return t;
}
