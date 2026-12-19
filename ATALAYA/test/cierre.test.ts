import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { ErrorDeDatos } from "../src/dominio/agenda.ts";
import { evaluarGarantia } from "../src/dominio/garantias.ts";
import { casoDeReclamo } from "../src/dominio/panel.ts";
import {
  aplicarCierre,
  armarCierre,
  causaDelAgente,
  Cierres,
  ultimosCierres,
  visitasParaCerrar,
  type Partida,
  type ReclamoConDecision,
} from "../src/dominio/cierre.ts";
import type { Visita } from "../src/dominio/tipos.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

const PARTIDAS: Partida[] = [
  { id: "pintura", nombre: "Pintura y empaste" },
  { id: "griferia", nombre: "Grifería" },
  { id: "impermeabilizacion", nombre: "Impermeabilización" },
];

const RECLAMO: ReclamoConDecision = {
  id: "REC-1001",
  creado: AHORA.toISOString(),
  nombre_cliente: "Pedro",
  telefono_contacto: null,
  proyecto: "Proyecto A",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio",
  urgencia: "alta",
  diagnostico: null,
  resuelto_en_llamada: false,
  decision: {
    partida: { id: "impermeabilizacion", nombre: "Impermeabilización" },
    responsable: { tipo: "subcontratista", nombre: "Subcontrato A" },
  },
};

const VISITA: Visita = {
  id: "VIS-501",
  reclamo_id: "REC-1001",
  tecnico_id: "t1",
  inicio: AHORA.toISOString(),
  fin: AHORA.toISOString(),
  creado: AHORA.toISOString(),
};

const opciones = { id: "CIE-701", partidas: PARTIDAS };

test("cierre sin cambios: el agente acertó y el reclamo queda cerrado", () => {
  const c = armarCierre(
    RECLAMO,
    VISITA,
    { por_nombre: "Técnico", resuelto: true },
    AHORA,
    opciones,
  );
  assert.equal(c.acierto, true);
  assert.deepEqual(c.correcciones, []);
  assert.equal(c.estado, "cerrado");
  assert.equal(c.causa, "falla_construccion");
  assert.equal(c.partida?.id, "impermeabilizacion");
  assert.equal(c.visita_id, "VIS-501");
  assert.equal(c.por.tipo, "tecnico");
});

test("cierre con corrección: guarda valor del agente → valor corregido, y reabre si no se resolvió", () => {
  const c = armarCierre(
    RECLAMO,
    VISITA,
    {
      por_tipo: "subcontratista",
      por_nombre: "Maestro del subcontrato",
      categoria: "terminaciones",
      partida_id: "pintura",
      causa: "mal_uso",
      resuelto: "false",
      comentario: "Condensación por no ventilar",
    },
    AHORA,
    opciones,
  );
  assert.equal(c.acierto, false);
  assert.equal(c.estado, "reabierto");
  assert.equal(c.por.tipo, "subcontratista");
  assert.deepEqual(c.correcciones, [
    { campo: "categoria", agente: "humedad", corregido: "terminaciones" },
    { campo: "partida", agente: "Impermeabilización", corregido: "Pintura y empaste" },
    { campo: "causa", agente: "falla de construcción", corregido: "mal uso" },
  ]);
});

test("cierre: rechaza datos que faltan o no existen, y reclamos resueltos en la llamada", () => {
  const armar = (datos: Record<string, unknown>, r = RECLAMO) =>
    armarCierre(r, VISITA, datos, AHORA, opciones);
  assert.throws(() => armar({ resuelto: true }), ErrorDeDatos);
  assert.throws(() => armar({ por_nombre: "X" }), /resuelto/);
  assert.throws(() => armar({ por_nombre: "X", resuelto: true, causa: "magia" }), /causa/);
  assert.throws(() => armar({ por_nombre: "X", resuelto: true, partida_id: "nada" }), /partida/);
  assert.throws(() => armar({ por_nombre: "X", resuelto: true, categoria: "nada" }), /categoría/);
  assert.throws(
    () => armar({ por_nombre: "X", resuelto: true }, { ...RECLAMO, resuelto_en_llamada: true }),
    /resolvió en la llamada/,
  );
});

test("causa que supone el agente: falla de construcción, salvo que la garantía diga propietario", () => {
  assert.equal(causaDelAgente(RECLAMO), "falla_construccion");
  const { decision: _, ...sinDecision } = RECLAMO;
  assert.equal(causaDelAgente(sinDecision), "falla_construccion");
  assert.equal(
    causaDelAgente({
      ...RECLAMO,
      decision: {
        ...RECLAMO.decision,
        responsable: { tipo: "propietario", nombre: "Propietario" },
      },
    } as ReclamoConDecision),
    "mal_uso",
  );
});

test("sin decision de garantía, la partida la pone quien cerró y cuenta como corrección", () => {
  const { decision: _, ...sinDecision } = RECLAMO;
  const c = armarCierre(
    sinDecision,
    null,
    { por_nombre: "X", resuelto: true, partida_id: "griferia" },
    AHORA,
    opciones,
  );
  assert.deepEqual(c.correcciones, [{ campo: "partida", agente: null, corregido: "Grifería" }]);
  assert.equal(c.visita_id, null);
});

test("lo corregido manda: aplicarCierre pisa categoría y partida, y conserva el resto", () => {
  const c = armarCierre(
    RECLAMO,
    VISITA,
    { por_nombre: "X", resuelto: true, categoria: "terminaciones", partida_id: "pintura" },
    AHORA,
    opciones,
  );
  const visto = aplicarCierre(RECLAMO, c);
  assert.equal(visto.categoria, "terminaciones");
  assert.equal(visto.decision?.partida.id, "pintura");
  assert.equal(visto.decision.responsable.nombre, "Subcontrato A");
  assert.equal(visto.cierre?.id, "CIE-701");
  assert.equal(aplicarCierre(RECLAMO, undefined).cierre, null);
  assert.equal(aplicarCierre(RECLAMO, undefined).categoria, "humedad");
});

test("Cierres guarda el registro de auditoría y el último cierre de cada reclamo manda", async () => {
  const cierres = new Cierres(almacenEnMemoria());
  const reabierto = await cierres.registrar(
    RECLAMO,
    VISITA,
    { por_nombre: "A", resuelto: false },
    AHORA,
    PARTIDAS,
  );
  const cerrado = await cierres.registrar(
    RECLAMO,
    VISITA,
    { por_nombre: "B", resuelto: true },
    new Date(AHORA.getTime() + 3600_000),
    PARTIDAS,
  );
  assert.equal(reabierto.id, "CIE-701");
  assert.equal(cerrado.id, "CIE-702");
  const lista = await cierres.lista();
  assert.equal(lista.length, 2);
  assert.equal(ultimosCierres(lista).get("REC-1001")?.estado, "cerrado");
  await cierres.reiniciar();
  assert.deepEqual(await cierres.lista(), []);
});

test("visitasParaCerrar: pendientes primero, sin los resueltos en la llamada ni los sin visita", () => {
  const otro = { ...RECLAMO, id: "REC-1002" };
  const enLlamada = { ...RECLAMO, id: "REC-1003", resuelto_en_llamada: true };
  const sinVisita = { ...RECLAMO, id: "REC-1004" };
  const visitas = [VISITA, { ...VISITA, id: "VIS-502", reclamo_id: "REC-1002" }];
  const cerrado = armarCierre(
    RECLAMO,
    VISITA,
    { por_nombre: "X", resuelto: true },
    AHORA,
    opciones,
  );
  const filas = visitasParaCerrar([RECLAMO, otro, enLlamada, sinVisita], visitas, [cerrado]);
  assert.deepEqual(
    filas.map((f) => [f.reclamo.id, f.pendiente]),
    [
      ["REC-1002", true],
      ["REC-1001", false],
    ],
  );
  assert.equal(filas[1]?.reclamo.cierre?.id, "CIE-701");
  assert.equal(filas.at(-1)?.historial.length, 1);
});

test("la decisión de garantía real (evaluarGarantia) sirve tal cual como reclamo.decision", () => {
  const decision = evaluarGarantia(
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "depto 1204",
      descripcion: "gotea la llave del lavamanos",
    },
    DATOS_GARANTIA,
    AHORA,
  );
  assert.ok(decision);
  const reclamo: ReclamoConDecision = { ...RECLAMO, proyecto: "Edificio Mirador Ñuñoa", decision };
  const c = armarCierre(
    reclamo,
    VISITA,
    { por_nombre: "X", resuelto: true, partida_id: "electrico" },
    AHORA,
    { id: "CIE-701", partidas: DATOS_GARANTIA.partidas },
  );
  assert.deepEqual(c.correcciones[0], {
    campo: "partida",
    agente: decision.partida.nombre,
    corregido: "Instalación eléctrica",
  });
  assert.equal(casoDeReclamo(reclamo, c, DATOS_GARANTIA).subcontratista, "Electro Quillay");
});
