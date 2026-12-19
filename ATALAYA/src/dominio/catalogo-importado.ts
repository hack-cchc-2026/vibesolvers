// El catálogo de una inmobiliaria real, armado con lo que importó en /activacion (proyectos, equipo,
// subcontratos y unidades). Fuera del modo demo el agente valida proyectos y unidades, decide la
// garantía y elige a quién llamar con esto, en vez de los edificios ficticios: una inmobiliaria o
// un proyecto nuevo es un CSV, no un cambio de código. Las partidas de garantía (art. 18 LGUC) no
// las define el cliente: llegan por parámetro.

import type { DatosGarantia, ProyectoGarantia } from "./garantias.ts";
import type { TipoImportacion, VersionImportada } from "./importacion.ts";
import { CATEGORIAS, type Catalogo, type Categoria, type Tecnico } from "./tipos.ts";

/** Los colores de la agenda, en orden; se repiten si el equipo es más grande. */
const COLORES = [
  "#2563eb",
  "#ea580c",
  "#7c3aed",
  "#0f766e",
  "#be123c",
  "#a16207",
  "#4d7c0f",
  "#0369a1",
];

/** Los archivos sin los cuales no hay catálogo propio (y sigue el del demo). */
const IMPORTACIONES_DEL_CATALOGO = ["proyectos", "equipo", "unidades"] as const;

type Vigentes = Partial<Record<TipoImportacion, Pick<VersionImportada, "filas" | "version">>>;

export interface CatalogoImportado {
  /** null si falta alguno de los archivos obligatorios. */
  catalogo: Catalogo | null;
  faltan: string[];
  /** «proyectos v2 · equipo v1 · …», para la traza y /activacion. */
  versiones: string;
  resumen: { proyectos: number; equipo: number; unidades: number; subcontratos: number };
}

/** Un id corto para la empresa subcontratista («Gasfitería Los Aromos» → "gasfiteria-los-aromos"). */
export function idDeEmpresa(empresa: string): string {
  return empresa
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

const lista = (v: string | undefined) =>
  (v ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);

export function armarCatalogo(
  vigentes: Vigentes,
  base: Pick<DatosGarantia, "partidas" | "porCategoria">,
): CatalogoImportado {
  const filas = (t: TipoImportacion) => vigentes[t]?.filas ?? [];
  const faltan = IMPORTACIONES_DEL_CATALOGO.filter((t) => !vigentes[t]?.filas.length);
  const versiones = (["proyectos", "equipo", "subcontratos", "unidades"] as const)
    .filter((t) => vigentes[t])
    .map((t) => `${t} v${String(vigentes[t]?.version ?? 0)}`)
    .join(" · ");
  const resumen = {
    proyectos: filas("proyectos").length,
    equipo: filas("equipo").length,
    unidades: filas("unidades").length,
    subcontratos: filas("subcontratos").length,
  };
  if (faltan.length) return { catalogo: null, faltan: [...faltan], versiones, resumen };

  const equipo: Tecnico[] = filas("equipo").map((f, i) => ({
    id: f.id ?? "",
    nombre: f.nombre ?? "",
    cargo: f.cargo ?? "",
    especialidades: lista(f.especialidades).filter((e): e is Categoria =>
      (CATEGORIAS as readonly string[]).includes(e),
    ),
    dias: lista(f.dias).map(Number),
    color: COLORES[i % COLORES.length] ?? "#2563eb",
    ...(f.empresa ? { empresa: f.empresa } : {}),
    ...(f.correo ? { correo: f.correo } : {}),
  }));
  const proyectos = filas("proyectos").map((f) => f.proyecto ?? "");
  const direcciones = Object.fromEntries(
    filas("proyectos").map((f) => [f.proyecto ?? "", f.direccion ?? ""]),
  );
  const unidades: Record<string, number[]> = {};
  for (const f of filas("unidades")) (unidades[f.proyecto ?? ""] ??= []).push(Number(f.unidad));

  // Una empresa subcontratista por nombre, con el contacto y el técnico de su primera fila.
  const subcontratistas = new Map<string, DatosGarantia["subcontratistas"][number]>();
  for (const f of filas("subcontratos")) {
    const id = idDeEmpresa(f.empresa ?? "");
    if (!subcontratistas.has(id))
      subcontratistas.set(id, {
        id,
        empresa: f.empresa ?? "",
        contacto: { nombre: f.contacto ?? "", telefono: f.telefono ?? "" },
        ...(f.tecnico_id ? { tecnico_id: f.tecnico_id } : {}),
        activo: true,
      });
  }
  const proyectosGarantia: ProyectoGarantia[] = filas("proyectos").map((p) => ({
    proyecto: p.proyecto ?? "",
    constructora: {
      nombre: p.constructora ?? "",
      contacto: { nombre: p.contacto_constructora ?? "", telefono: p.telefono_constructora ?? "" },
    },
    recepcion: p.recepcion ?? "",
    entrega: p.entrega ?? "",
    unidades: filas("unidades")
      .filter((u) => u.proyecto === p.proyecto && u.entrega)
      .map((u) => ({ numero: u.unidad ?? "", entrega: u.entrega ?? "" })),
    subcontratos: filas("subcontratos")
      .filter((s) => s.proyecto === p.proyecto)
      .map((s) => ({
        partida: s.partida ?? "",
        subcontratista: idDeEmpresa(s.empresa ?? ""),
        ...(s.hasta ? { hasta: s.hasta } : {}),
      })),
  }));
  const jefatura = filas("equipo").find((f) => f.rol === "jefatura")?.id;
  return {
    catalogo: {
      equipo,
      proyectos,
      direcciones,
      unidades,
      ...(jefatura ? { jefatura } : {}),
      garantias: {
        partidas: base.partidas,
        porCategoria: base.porCategoria,
        subcontratistas: [...subcontratistas.values()],
        proyectos: proyectosGarantia,
      },
    },
    faltan: [],
    versiones,
    resumen,
  };
}
