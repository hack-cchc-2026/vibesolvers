// Importación por CSV para activar el lunes: unidades, contactos autorizados, preferencias,
// mudanzas, conexiones físicas, responsables y turnos. Cada archivo se valida fila por fila; si
// alguna falla no se guarda nada y sigue vigente la última versión válida (con su número), y el
// intento queda a la vista con los errores por fila.

import { ErrorDeDatos } from "./agenda.ts";
import { exigirPermiso } from "./gobernanza.ts";
import { aTexto } from "./texto.ts";
import { guardarJuntas, type Almacen } from "./tipos.ts";

export const TIPOS_IMPORTACION = [
  "unidades",
  "contactos",
  "preferencias",
  "mudanzas",
  "conexiones",
  "responsables",
  "turnos",
] as const;
export type TipoImportacion = (typeof TIPOS_IMPORTACION)[number];

type Fila = Record<string, string>;
type Regla = (valor: string, fila: Fila) => string | null;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TELEFONO = /^\+?\d[\d ]{7,15}$/;
const CORREO = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const UNIDAD = /^\d{2,5}$/;

const unoDe =
  (...opciones: string[]): Regla =>
  (v) =>
    opciones.includes(v) ? null : `debe ser ${opciones.join(", ")}`;
const patron =
  (re: RegExp, como: string): Regla =>
  (v) =>
    re.test(v) ? null : `formato inválido (se espera ${como})`;
const destino: Regla = (v) =>
  TELEFONO.test(v) || CORREO.test(v) ? null : "no es un teléfono ni un correo válido";

/** Las columnas de cada archivo, en orden, con su validación (todas son obligatorias). */
const ESQUEMAS: Readonly<Record<TipoImportacion, Readonly<Record<string, Regla | null>>>> = {
  unidades: { proyecto: null, torre: null, unidad: patron(UNIDAD, "un número como 1204") },
  contactos: {
    proyecto: null,
    unidad: patron(UNIDAD, "un número como 1204"),
    destino,
    canal: unoDe("sms", "whatsapp", "correo"),
    autorizado: unoDe("si", "no"),
  },
  preferencias: {
    proyecto: null,
    unidad: patron(UNIDAD, "un número como 1204"),
    canal: unoDe("sms", "whatsapp", "correo", "llamada"),
    horario: unoDe("manana", "tarde", "cualquiera"),
  },
  mudanzas: {
    proyecto: null,
    unidad: patron(UNIDAD, "un número como 1204"),
    fecha: patron(FECHA, "AAAA-MM-DD"),
    tipo: unoDe("entrada", "salida"),
  },
  conexiones: {
    id: null,
    proyecto: null,
    torre: null,
    recinto: null,
    instalacion: null,
    unidades: (v) =>
      v.split("|").every((u) => UNIDAD.test(u.trim()))
        ? null
        : "lista de unidades separadas por | (ej. 1004|1104|1204)",
    validada_por: null,
    fecha: patron(FECHA, "AAAA-MM-DD"),
  },
  responsables: {
    proyecto: null,
    rol: unoDe("administracion", "guardia", "respaldo", "ejecutivo", "jefatura"),
    nombre: null,
    destino,
  },
  turnos: {
    rol: unoDe("guardia", "respaldo", "ejecutivo", "jefatura"),
    nombre: null,
    destino,
    desde: patron(FECHA_HORA, "AAAA-MM-DDTHH:MM"),
    hasta: (v, f) =>
      !FECHA_HORA.test(v)
        ? "formato inválido (se espera AAAA-MM-DDTHH:MM)"
        : v <= (f.desde ?? "")
          ? "termina antes de empezar"
          : null,
  },
};

export function columnasDe(tipo: TipoImportacion): string[] {
  return Object.keys(ESQUEMAS[tipo]);
}

export interface ErrorDeFila {
  /** La fila del archivo, contando el encabezado como la 1. */
  fila: number;
  columna: string;
  error: string;
}

/** Separa un CSV (coma o punto y coma, comillas dobles con "" para escaparlas). */
export function leerCsv(texto: string): string[][] {
  const sep = (texto.split("\n")[0] ?? "").includes(";") ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charAt(i);
    if (comillas) {
      if (ch === '"' && texto.charAt(i + 1) === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) {
      fila.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto.charAt(i + 1) === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += ch;
  }
  if (campo || fila.length) filas.push([...fila, campo]);
  return filas.filter((f) => f.some((c) => c.trim()));
}

/** Lo que ya está cargado y sirve para cruzar datos (las torres de cada unidad). */
export interface ContextoImportacion {
  unidades: readonly Fila[];
}

const MAX_FILAS = 5_000;

/** Valida un archivo completo: las filas leídas y los errores por fila (vacío si está todo bien). */
export function validarCsv(
  tipo: TipoImportacion,
  texto: string,
  ctx: ContextoImportacion = { unidades: [] },
): { filas: Fila[]; errores: ErrorDeFila[] } {
  const esquema = ESQUEMAS[tipo];
  const columnas = Object.keys(esquema);
  const [encabezado, ...resto] = leerCsv(texto);
  const errores: ErrorDeFila[] = [];
  if (!encabezado)
    return { filas: [], errores: [{ fila: 1, columna: "", error: "Archivo vacío" }] };
  const cab = encabezado.map((c) => c.trim().toLowerCase());
  const faltan = columnas.filter((c) => !cab.includes(c));
  if (faltan.length)
    return {
      filas: [],
      errores: [
        { fila: 1, columna: faltan.join(", "), error: `Faltan columnas: ${faltan.join(", ")}` },
      ],
    };
  if (!resto.length) errores.push({ fila: 2, columna: "", error: "No hay filas de datos" });
  if (resto.length > MAX_FILAS)
    errores.push({ fila: MAX_FILAS + 2, columna: "", error: `Más de ${String(MAX_FILAS)} filas` });
  const torreDe = new Map(
    ctx.unidades.map((u) => [`${u.proyecto ?? ""}|${u.unidad ?? ""}`, u.torre]),
  );
  const vistas = new Map<string, number>();
  const filas = resto.map((valores, i) => {
    const n = i + 2;
    const fila: Fila = Object.fromEntries(
      columnas.map((c) => [c, (valores[cab.indexOf(c)] ?? "").trim()]),
    );
    for (const [c, regla] of Object.entries(esquema)) {
      const v = fila[c] ?? "";
      const error = !v ? "vacío" : regla ? regla(v, fila) : null;
      if (error) errores.push({ fila: n, columna: c, error });
    }
    // Una fila por clave: dos contactos o dos preferencias de la misma unidad se contradicen.
    const clave =
      tipo === "unidades" || tipo === "contactos" || tipo === "preferencias"
        ? `${fila.proyecto ?? ""}|${fila.unidad ?? ""}`
        : tipo === "conexiones"
          ? (fila.id ?? "")
          : null;
    if (clave) {
      const previa = vistas.get(clave);
      if (previa) errores.push({ fila: n, columna: "", error: `Repite la fila ${String(previa)}` });
      else vistas.set(clave, n);
    }
    // Nunca mezclar torres: cada unidad de una conexión tiene que ser de la torre declarada.
    if (tipo === "conexiones" && torreDe.size)
      for (const u of (fila.unidades ?? "").split("|").map((x) => x.trim())) {
        const torre = torreDe.get(`${fila.proyecto ?? ""}|${u}`);
        if (torre === undefined)
          errores.push({
            fila: n,
            columna: "unidades",
            error: `La unidad ${u} no está en el archivo de unidades`,
          });
        else if (torre !== fila.torre)
          errores.push({
            fila: n,
            columna: "unidades",
            error: `La unidad ${u} es de la torre ${torre}, no de la ${fila.torre ?? ""}`,
          });
      }
    return fila;
  });
  return { filas, errores };
}

export interface VersionImportada {
  tipo: TipoImportacion;
  version: number;
  filas: Fila[];
  por: string;
  hora: string;
}

export interface IntentoImportacion {
  tipo: TipoImportacion;
  hora: string;
  por: string;
  filas: number;
  errores: ErrorDeFila[];
  /** La versión que quedó vigente después del intento (la nueva o la anterior). */
  vigente: number | null;
}

interface EstadoImportacion {
  vigentes: Partial<Record<TipoImportacion, VersionImportada>>;
  intentos: IntentoImportacion[];
}

export class Importaciones {
  private readonly almacen: Almacen;

  constructor(almacen: Almacen) {
    this.almacen = almacen;
  }

  async estado(): Promise<EstadoImportacion> {
    return (
      (await this.almacen.get<EstadoImportacion>("importaciones")) ?? { vigentes: {}, intentos: [] }
    );
  }

  async vigente(tipo: TipoImportacion): Promise<VersionImportada | null> {
    return (await this.estado()).vigentes[tipo] ?? null;
  }

  /** Valida e importa. Con errores no guarda nada: sigue vigente la versión anterior. */
  async importar(
    actor: unknown,
    body: Record<string, unknown>,
    ahora: Date,
  ): Promise<IntentoImportacion> {
    const quien = exigirPermiso(actor, "importar_datos");
    const tipo = aTexto(body.tipo) as TipoImportacion;
    if (!TIPOS_IMPORTACION.includes(tipo))
      throw new ErrorDeDatos(`Tipo desconocido: ${tipo}. Son ${TIPOS_IMPORTACION.join(", ")}.`);
    const e = await this.estado();
    const unidades = e.vigentes.unidades?.filas ?? [];
    const { filas, errores } = validarCsv(tipo, aTexto(body.csv).slice(0, 500_000), { unidades });
    const anterior = e.vigentes[tipo] ?? null;
    const nueva: VersionImportada | null = errores.length
      ? null
      : {
          tipo,
          version: (anterior?.version ?? 0) + 1,
          filas,
          por: quien.actor,
          hora: ahora.toISOString(),
        };
    const intento: IntentoImportacion = {
      tipo,
      hora: ahora.toISOString(),
      por: quien.actor,
      filas: filas.length,
      errores: errores.slice(0, 200),
      vigente: nueva?.version ?? anterior?.version ?? null,
    };
    await guardarJuntas(this.almacen, {
      importaciones: {
        vigentes: nueva ? { ...e.vigentes, [tipo]: nueva } : e.vigentes,
        intentos: [...e.intentos, intento].slice(-30),
      } satisfies EstadoImportacion,
    });
    return intento;
  }

  async reiniciar(): Promise<void> {
    await this.almacen.put("importaciones", { vigentes: {}, intentos: [] });
  }
}
