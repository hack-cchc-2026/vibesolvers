// El catálogo con que trabaja el agente: el del demo en modo demo, y fuera de él los edificios y
// departamentos propios (D1, src/dominio/edificios.ts) sobre lo que la inmobiliaria importó en
// /activacion (equipo, subcontratos; ver src/dominio/catalogo-importado.ts). AgendaDO lo arma al despertar y después de cada cambio de
// modo o importación, así las llamadas síncronas del dominio lo leen al día.

import { CATALOGO } from "../datos/demo.ts";
import { DATOS_GARANTIA } from "../datos/garantias.ts";
import { armarCatalogo, type CatalogoImportado } from "../dominio/catalogo-importado.ts";
import { catalogoDeEdificios, type Edificio } from "../dominio/edificios.ts";
import { Gobernanza } from "../dominio/gobernanza.ts";
import { evaluarRequisitos, type EntradaRequisitos } from "../dominio/requisitos.ts";
import { Importaciones } from "../dominio/importacion.ts";
import type { Almacen, Catalogo } from "../dominio/tipos.ts";

const IDS_PARTIDAS = DATOS_GARANTIA.partidas.map((p) => p.id);

/** Las importaciones con las partidas de garantía para validar los subcontratos. */
export function importacionesDe(almacen: Almacen): Importaciones {
  return new Importaciones(almacen, IDS_PARTIDAS);
}

export class CatalogoVivo {
  private actual: Catalogo = CATALOGO;
  private origen: CatalogoImportado | null = null;

  /** `edificios` lee los edificios propios (D1); fuera del demo el catálogo sale de ahí. */
  private readonly edificiosPropios: () => Promise<Edificio[]>;

  constructor(edificiosPropios: () => Promise<Edificio[]> = () => Promise.resolve([])) {
    this.edificiosPropios = edificiosPropios;
  }

  get catalogo(): Catalogo {
    return this.actual;
  }

  async refrescar(almacen: Almacen): Promise<void> {
    const modo = (await new Gobernanza(almacen).estado()).modo;
    // Se lee siempre, también en demo: de paso carga la tabla de permisos (src/transporte/d1.ts).
    const propios = await this.edificiosPropios();
    const importado = armarCatalogo(
      (await importacionesDe(almacen).estado()).vigentes,
      DATOS_GARANTIA,
    );
    this.origen = importado;
    // Fuera del demo nunca se cae en los datos ficticios: sin nada cargado, el catálogo está vacío.
    this.actual =
      modo === "demo" ? CATALOGO : catalogoDeEdificios(propios, importado.catalogo ?? null);
  }

  /** De dónde sale el catálogo vigente: para /activacion, /salud y las páginas. */
  async vigente(almacen: Almacen) {
    await this.refrescar(almacen);
    return {
      origen: this.actual === CATALOGO ? ("demo" as const) : ("importado" as const),
      versiones: this.origen?.versiones ?? "",
      faltan: this.origen?.faltan ?? [],
      resumen: this.origen?.resumen ?? null,
      proyectos: [...this.actual.proyectos],
      equipo: [...this.actual.equipo],
    };
  }

  /** Lo que muestra /activacion: requisitos evaluados, importaciones y el catálogo vigente. */
  async vistaActivacion(
    almacen: Almacen,
    acceso?: EntradaRequisitos["acceso"],
    mensajeria?: EntradaRequisitos["mensajeria"],
  ) {
    const gobernanza = await new Gobernanza(almacen).estado();
    const importaciones = await importacionesDe(almacen).estado();
    const importado = Object.fromEntries(
      Object.entries(importaciones.vigentes).map(([t, v]) => [t, v.version]),
    );
    return {
      gobernanza,
      importaciones,
      catalogo: await this.vigente(almacen),
      requisitos: evaluarRequisitos({
        gobernanza,
        importado,
        ...(acceso ? { acceso } : {}),
        mensajeria: mensajeria ?? null,
      }),
    };
  }

  /** Los edificios que se pueden habilitar en el piloto: los importados, si ya están. */
  async edificios(almacen: Almacen): Promise<string[]> {
    const importados = (await importacionesDe(almacen).vigente("proyectos"))?.filas ?? [];
    return importados.length
      ? importados.map((f) => f.proyecto ?? "")
      : [...(await this.vigente(almacen)).proyectos];
  }
}
