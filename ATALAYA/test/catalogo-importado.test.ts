// El catálogo de una inmobiliaria real sale de lo importado en /activacion: proyectos, equipo,
// subcontratos y unidades, validados contra lo ya cargado. Con eso el agente valida proyectos y
// unidades, decide la garantía y elige a quién llamar, sin tocar el código.

import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { EJEMPLOS_CSV } from "../src/datos/importacion.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { armarCatalogo, idDeEmpresa } from "../src/dominio/catalogo-importado.ts";
import { evaluarGarantia } from "../src/dominio/garantias.ts";
import {
  Importaciones,
  TIPOS_IMPORTACION,
  validarCsv,
  type TipoImportacion,
} from "../src/dominio/importacion.ts";
import { evaluarRequisitos } from "../src/dominio/requisitos.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { paginaActivacion } from "../src/paginas/activacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const PARTIDAS = DATOS_GARANTIA.partidas.map((p) => p.id);

/** Importa los ejemplos en orden (proyectos, equipo, subcontratos, unidades…) como jefatura. */
async function importarEjemplos(tipos: readonly TipoImportacion[] = TIPOS_IMPORTACION) {
  const almacen = almacenEnMemoria();
  const imp = new Importaciones(almacen, PARTIDAS);
  for (const tipo of tipos) {
    const r = await imp.importar("jefatura", { tipo, csv: EJEMPLOS_CSV[tipo] }, AHORA);
    assert.deepEqual(r.errores, [], tipo);
  }
  return { almacen, imp };
}

test("los ejemplos del catálogo pasan validados contra proyectos, equipo y partidas", async () => {
  const { imp } = await importarEjemplos();
  const e = await imp.estado();
  for (const t of TIPOS_IMPORTACION) assert.ok(e.vigentes[t], t);
});

test("la validación cruza contra lo cargado: proyecto, partida y técnico", () => {
  const proyectos = validarCsv("proyectos", EJEMPLOS_CSV.proyectos).filas;
  const equipo = validarCsv("equipo", EJEMPLOS_CSV.equipo).filas;
  const r = validarCsv(
    "subcontratos",
    [
      "proyecto;partida;empresa;contacto;telefono;tecnico_id;hasta",
      "Torre Inventada;electrico;Electro X;Ana;+56 9 1111 2222;;",
      "Edificio Mirador Ñuñoa;jardines;Verde SpA;Luis;+56 9 1111 3333;;",
      "Edificio Mirador Ñuñoa;pisos;Pisos Y;Eva;+56 9 1111 4444;nadie;",
      "Edificio Mirador Ñuñoa;electrico;Electro Z;Ema;+56 9 1111 5555;;",
      "Edificio Mirador Ñuñoa;electrico;Electro W;Ivo;+56 9 1111 6666;;",
    ].join("\n"),
    { unidades: [], proyectos, equipo, partidas: PARTIDAS },
  );
  const de = (fila: number) => r.errores.filter((e) => e.fila === fila).map((e) => e.columna);
  assert.deepEqual(de(2), ["proyecto"]);
  assert.deepEqual(de(3), ["partida"]);
  assert.deepEqual(de(4), ["tecnico_id"]);
  assert.deepEqual(de(5), []);
  assert.match(r.errores.find((e) => e.fila === 6)?.error ?? "", /Repite la fila 5/);
});

test("columnas opcionales: la empresa del equipo propio y la entrega por unidad pueden faltar", () => {
  assert.deepEqual(validarCsv("unidades", "proyecto,torre,unidad\nX,A,101").errores, []);
  const r = validarCsv(
    "equipo",
    "id;nombre;cargo;especialidades;dias;rol\nana;Ana;técnica;humedad|vuelo;1|9;tecnico",
  );
  assert.deepEqual(
    r.errores.map((e) => e.columna),
    ["especialidades", "dias"],
  );
});

test("sin proyectos, equipo o unidades no hay catálogo propio y se dice qué falta", async () => {
  const { imp } = await importarEjemplos(["proyectos", "equipo"]);
  const c = armarCatalogo((await imp.estado()).vigentes, DATOS_GARANTIA);
  assert.equal(c.catalogo, null);
  assert.deepEqual(c.faltan, ["unidades"]);
});

test("el catálogo importado trae proyectos, unidades, equipo, jefatura y garantías", async () => {
  const { imp } = await importarEjemplos();
  const c = armarCatalogo((await imp.estado()).vigentes, DATOS_GARANTIA);
  const cat = c.catalogo;
  assert.ok(cat);
  assert.deepEqual(cat.proyectos, ["Edificio Mirador Ñuñoa"]);
  assert.deepEqual(cat.unidades?.["Edificio Mirador Ñuñoa"], [1004, 1104, 1204, 1304, 1105, 1205]);
  assert.equal(cat.jefatura, "carolina");
  assert.equal(cat.equipo.find((t) => t.id === "rodrigo")?.empresa, "Gasfitería Los Aromos");
  assert.equal(cat.equipo.find((t) => t.id === "jorge")?.empresa, undefined);
  assert.equal(cat.garantias?.subcontratistas.length, 3);
  assert.match(c.versiones, /proyectos v1 · equipo v1 · subcontratos v1 · unidades v1/);

  // La garantía se decide con los datos importados: agua y desagües → el subcontratista importado.
  const g = cat.garantias;
  assert.ok(g);
  const d = evaluarGarantia(
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1204",
      descripcion: "filtración en el desagüe del baño",
      partida: "agua_desagues",
    },
    g,
    AHORA,
  );
  assert.ok(d);
  assert.equal(d.responsable.tipo, "subcontratista");
  assert.equal(d.responsable.nombre, "Gasfitería Los Aromos");
  assert.equal(idDeEmpresa("Gasfitería Los Aromos"), "gasfiteria-los-aromos");
  // El impermeabilizador respondía hasta 2025-03-10: después responde la constructora importada.
  const imper = evaluarGarantia(
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1204",
      descripcion: "entra agua por la losa de la terraza",
      partida: "impermeabilizacion",
    },
    g,
    AHORA,
  );
  assert.equal(imper?.responsable.nombre, "Constructora Cordillera Azul");
});

test("con el catálogo importado el agente rechaza proyectos y unidades que no están", async () => {
  const { imp } = await importarEjemplos();
  const cat = armarCatalogo((await imp.estado()).vigentes, DATOS_GARANTIA).catalogo;
  assert.ok(cat);
  const agenda = new Agenda(almacenEnMemoria(), cat);
  const base = {
    nombre_cliente: "Pedro",
    categoria: "humedad",
    descripcion: "Mancha de humedad en el dormitorio",
    urgencia: "media",
    datos_confirmados: true,
  };
  const ok = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...base, proyecto: "Edificio Mirador Ñuñoa", unidad: "depto 1204" },
    AHORA,
  );
  assert.equal(ok.ok, true, aTexto(ok.error));
  const otraUnidad = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...base, proyecto: "Edificio Mirador Ñuñoa", unidad: "depto 1801" },
    AHORA,
  );
  assert.equal(otraUnidad.ok, false);
  const demo = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...base, proyecto: "Condominio Los Robles, Chicureo", unidad: "casa 12" },
    AHORA,
  );
  assert.equal(demo.ok, false);
});

test("requisito y página: el catálogo pendiente avisa que sigue el demo", async () => {
  const gobernanza = { modo: "observacion" as const, telefonia_verificada: false, pausas: [] };
  const pendiente = evaluarRequisitos({ gobernanza, importado: { proyectos: 1 } });
  assert.equal(pendiente.find((r) => r.id === "catalogo")?.estado, "pendiente");
  const listo = evaluarRequisitos({
    gobernanza,
    importado: { proyectos: 1, equipo: 2, unidades: 1 },
  });
  assert.match(listo.find((r) => r.id === "catalogo")?.evidencia ?? "", /equipo v2/);

  const { imp } = await importarEjemplos();
  const html = paginaActivacion("Inmobiliaria X", {
    gobernanza: {
      modo: "observacion",
      telefonia_verificada: false,
      pausas: [],
      edificios_piloto: [],
      historial: [],
    } as unknown as Parameters<typeof paginaActivacion>[1]["gobernanza"],
    importaciones: await imp.estado(),
    requisitos: listo,
    catalogo: {
      origen: "importado",
      versiones: "proyectos v1",
      faltan: [],
      resumen: { proyectos: 1, equipo: 4, unidades: 6, subcontratos: 4 },
    },
  });
  assert.match(html, /catálogo importado/);
  assert.match(html, /entrega \(opcional\)/);
});
