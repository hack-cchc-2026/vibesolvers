// Activación del lunes: importación por CSV con errores por fila (sin reemplazar la última versión
// válida), la lista de requisitos evaluada desde el estado y la página /activacion.

import { test } from "node:test";
import assert from "node:assert/strict";
import { EJEMPLOS_CSV } from "../src/datos/importacion.ts";
import { ErrorDePermiso, Gobernanza } from "../src/dominio/gobernanza.ts";
import {
  Importaciones,
  leerCsv,
  TIPOS_IMPORTACION,
  validarCsv,
} from "../src/dominio/importacion.ts";
import { evaluarRequisitos } from "../src/dominio/requisitos.ts";
import { ETAPAS } from "../src/paginas/activacion-contenido.ts";
import { paginaActivacion } from "../src/paginas/activacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

test("los ejemplos ficticios pasan la validación", () => {
  const unidades = validarCsv("unidades", EJEMPLOS_CSV.unidades).filas;
  for (const tipo of TIPOS_IMPORTACION)
    assert.deepEqual(validarCsv(tipo, EJEMPLOS_CSV[tipo], { unidades }).errores, [], tipo);
});

test("el CSV respeta comillas, comas dentro de un campo y punto y coma", () => {
  assert.deepEqual(leerCsv('a,b\n"x, y","di ""hola"""\n'), [
    ["a", "b"],
    ["x, y", 'di "hola"'],
  ]);
  assert.deepEqual(leerCsv("a;b\r\n1;2"), [
    ["a", "b"],
    ["1", "2"],
  ]);
});

test("errores por fila: formato, vacío, repetido y columnas faltantes", () => {
  const r = validarCsv(
    "contactos",
    [
      "proyecto,unidad,destino,canal,autorizado",
      "Edificio X,1104,+56 9 5550 1104,sms,si",
      "Edificio X,11B,hola,fax,quizas",
      ",1204,+56 9 5550 1204,sms,si",
      "Edificio X,1104,+56 9 5550 1105,sms,si",
    ].join("\n"),
  );
  const por = (fila: number) => r.errores.filter((e) => e.fila === fila).map((e) => e.columna);
  assert.deepEqual(por(2), []);
  assert.deepEqual(por(3), ["unidad", "destino", "canal", "autorizado"]);
  assert.deepEqual(por(4), ["proyecto"]);
  assert.match(r.errores.find((e) => e.fila === 5)?.error ?? "", /Repite la fila 2/);
  assert.match(
    validarCsv("turnos", "rol,nombre").errores[0]?.error ?? "",
    /Faltan columnas: destino, desde, hasta/,
  );
});

test("nunca mezclar torres: una conexión con una unidad de otra torre se rechaza", () => {
  const unidades = validarCsv("unidades", EJEMPLOS_CSV.unidades).filas;
  const r = validarCsv(
    "conexiones",
    "id,proyecto,torre,recinto,instalacion,unidades,validada_por,fecha\nX,Edificio Mirador Ñuñoa,A,baño,montante,1104|1105,Administración,2026-11-20",
    { unidades },
  );
  assert.equal(r.errores.length, 1);
  assert.match(r.errores[0]?.error ?? "", /1105 es de la torre B/);
});

test("un archivo con errores no reemplaza la última versión válida", async () => {
  const imp = new Importaciones(almacenEnMemoria());
  await assert.rejects(
    imp.importar("agente", { tipo: "contactos", csv: EJEMPLOS_CSV.contactos }, AHORA),
    ErrorDePermiso,
  );
  const v1 = await imp.importar(
    "jefatura",
    { tipo: "contactos", csv: EJEMPLOS_CSV.contactos },
    AHORA,
  );
  assert.equal(v1.vigente, 1);
  const malo = await imp.importar(
    "ejecutivo",
    {
      tipo: "contactos",
      csv: `${EJEMPLOS_CSV.contactos}\nEdificio Mirador Ñuñoa,1504,no-es-telefono,sms,si`,
    },
    AHORA,
  );
  assert.equal(malo.errores.length, 1);
  assert.equal(malo.errores[0]?.fila, 5);
  assert.equal(malo.vigente, 1);
  const vigente = await imp.vigente("contactos");
  assert.ok(vigente);
  assert.equal(vigente.version, 1);
  assert.equal(vigente.filas.length, 3);
});

test("requisitos: el reinicio se deshabilita fuera de demo, la telefonía bloquea y lo importado cuenta", () => {
  const base = { telefonia_verificada: false, pausas: [] };
  const demo = evaluarRequisitos({ gobernanza: { ...base, modo: "demo" }, importado: {} });
  const estado = (l: typeof demo, id: string) => l.find((r) => r.id === id)?.estado;
  assert.equal(estado(demo, "reinicio_deshabilitado"), "pendiente");
  assert.equal(estado(demo, "telefonia"), "bloqueado");
  assert.equal(estado(demo, "conexiones"), "pendiente");
  assert.equal(estado(demo, "prueba_interna"), "pendiente");
  const obs = evaluarRequisitos({
    gobernanza: { ...base, modo: "observacion" },
    importado: { conexiones: 2, turnos: 1, responsables: 1 },
  });
  assert.equal(estado(obs, "reinicio_deshabilitado"), "cumplido");
  assert.equal(estado(obs, "conexiones"), "cumplido");
  assert.equal(estado(obs, "guardia"), "cumplido");
  for (const r of obs) assert.ok(r.evidencia && r.responsable && r.bloquea, r.id);
});

test("/activacion muestra requisitos, importaciones y errores por fila, con JS válido", async () => {
  const almacen = almacenEnMemoria();
  const imp = new Importaciones(almacen);
  await imp.importar(
    "jefatura",
    { tipo: "unidades", csv: "proyecto,torre,unidad\n<b>X</b>,A,12x" },
    AHORA,
  );
  const gobernanza = await new Gobernanza(almacen).estado();
  const html = paginaActivacion("Inmobiliaria Demo", {
    gobernanza,
    importaciones: await imp.estado(),
    requisitos: evaluarRequisitos({ gobernanza, importado: {} }),
  });
  for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
  assert.ok(!html.includes("<b>X</b>"));
  for (const texto of [
    "Último intento rechazado",
    "Validar e importar",
    "Telefonía e identidad",
    "docs/activacion.md",
  ])
    assert.ok(html.includes(texto), texto);
});

test("cada requisito pertenece a una etapa, y cada planilla trae su plantilla y un ejemplo que valida", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = await new Gobernanza(almacen).estado();
  const requisitos = evaluarRequisitos({ gobernanza, importado: {} });
  assert.deepEqual(
    ETAPAS.flatMap((e) => e.requisitos).toSorted(),
    requisitos.map((r) => r.id).toSorted(),
  );
  const html = paginaActivacion("Inmobiliaria Demo", {
    gobernanza,
    importaciones: await new Importaciones(almacen).estado(),
    requisitos,
  });
  const archivo = (nombre: string) => {
    const m = new RegExp(`download="${nombre}\\.csv" href="data:text/csv;charset=utf-8,([^"]+)"`);
    const csv = decodeURIComponent(m.exec(html)?.[1] ?? "");
    // El BOM hace que Excel lea las tildes.
    assert.ok(csv.startsWith("\uFEFF"), nombre);
    return csv.slice(1);
  };
  const unidades = validarCsv("unidades", EJEMPLOS_CSV.unidades).filas;
  for (const tipo of TIPOS_IMPORTACION) {
    const ejemplo = archivo(`ejemplo-${tipo}`);
    assert.deepEqual(validarCsv(tipo, ejemplo, { unidades }).errores, [], tipo);
    assert.equal(archivo(`plantilla-${tipo}`).trim(), ejemplo.split("\n")[0], tipo);
  }
});
