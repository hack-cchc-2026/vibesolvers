// El catálogo del agente. En modo demo es CATALOGO (src/datos/demo.ts).
// En los otros modos sale de los edificios y departamentos de D1 (src/dominio/edificios.ts).
// El equipo y los subcontratos salen de lo importado en /activacion.
// Ver src/dominio/catalogo-importado.ts.
// AgendaDO arma el catálogo al despertar y después de cada cambio de modo, importación o D1.
// Motivo: el dominio lee el catálogo de forma síncrona; por eso queda armado en memoria.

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
    // Lee D1 también en demo.
    // Motivo: la misma lectura carga la tabla de permisos (src/transporte/d1.ts).
    const propios = await this.edificiosPropios();
    const importado = armarCatalogo(
      (await importacionesDe(almacen).estado()).vigentes,
      DATOS_GARANTIA,
    );
    this.origen = importado;
    // Peligro: fuera del demo, el catálogo nunca usa CATALOGO. Sin datos propios, queda vacío.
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
