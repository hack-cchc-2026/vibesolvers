// Los indicadores del panel: mediana y p95, numerador y denominador (también con denominador
// cero), «sin datos» si falta la fuente, y un costo estimado que nunca se muestra como medido.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calcularIndicadores,
  type EntradaIndicadores,
  type Indicador,
  mediana,
  percentil,
} from "../src/dominio/indicadores.ts";
import type { Costo, Evento, Intento } from "../src/dominio/traza.ts";
import { seccionIndicadores } from "../src/paginas/indicadores.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const antes = (h: number) => new Date(AHORA.getTime() - h * 3_600_000).toISOString();

let n = 0;
function evento(e: Partial<Evento>): Evento {
  n++;
  return {
    id: `EVT-${String(n)}`,
    hora: antes(1),
    reclamo_id: null,
    conversacion_id: null,
    actor: "sistema",
    tipo: "costo",
    resumen: "",
    regla: null,
    disparado_por: null,
    datos: {},
    costo: null,
    ...e,
  };
}

function intento(tool: string, duracion: number, extra: Partial<Intento> = {}): Intento {
  return {
    tool,
    clave: null,
    reclamo_id: null,
    conversacion_id: null,
    incidente_id: null,
    actor: "agente_ia",
    version_agente: "prueba",
    reglas: [],
    fuente: "worker",
    inicio: antes(2),
    fin: antes(2),
    duracion_ms: duracion,
    espera_humana_ms: 0,
    procesamiento_ms: duracion,
    resultado: "ok",
    error: null,
    reintentos: 0,
    reintento_de: null,
    costo: { tipo: "desconocido", usd: null, detalle: "" },
    ...extra,
  };
}

const vacia = (e: Partial<EntradaIndicadores> = {}): EntradaIndicadores => ({
  eventos: [],
  reclamos: [],
  tareas: undefined,
  incidentes: undefined,
  solicitudes: undefined,
  filtros: undefined,
  ...e,
});

function por(ind: Indicador[], id: string): Indicador {
  const i = ind.find((x) => x.id === id);
  assert.ok(i, id);
  return i;
}

test("mediana y p95 por rango más cercano", () => {
  assert.equal(mediana([]), null);
  assert.equal(percentil([], 95), null);
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
  const cien = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentil(cien, 95), 95);
  assert.equal(percentil(cien, 50), 50);
  assert.equal(percentil([10, 20, 30], 95), 30);
  assert.equal(percentil([7], 95), 7);
});

test("latencia por tool con los intentos medidos del período, también fallidos y repetidos", () => {
  const eventos = [
    ...[100, 300, 200, 400].map((d) => evento({ intento: intento("registrar_reclamo", d) })),
    evento({ intento: intento("registrar_reclamo", 5000, { resultado: "error", error: "x" }) }),
    evento({ intento: intento("registrar_reclamo", 50, { reintento_de: "EVT-1" }) }),
    // Sin medir (null) o fuera del período: no entran.
    evento({ intento: intento("registrar_reclamo", 0, { duracion_ms: null }) }),
    evento({ intento: intento("registrar_reclamo", 9999, { inicio: antes(24 * 40) }) }),
    evento({
      intento: intento("agendar_visita", 30_000, {
        espera_humana_ms: 29_000,
        procesamiento_ms: 1000,
      }),
    }),
  ];
  const { latencias } = calcularIndicadores(vacia({ eventos }), AHORA);
  assert.deepEqual(latencias, [
    {
      tool: "agendar_visita",
      intentos: 1,
      errores: 0,
      reintentos: 0,
      mediana_ms: 30_000,
      p95_ms: 30_000,
      espera_humana_mediana_ms: 29_000,
    },
    {
      tool: "registrar_reclamo",
      intentos: 6,
      errores: 1,
      reintentos: 1,
      mediana_ms: 250,
      p95_ms: 5000,
      espera_humana_mediana_ms: 0,
    },
  ]);
});

test("cada indicador trae período, numerador y denominador; con denominador cero no hay valor", () => {
  const { indicadores, periodo } = calcularIndicadores(
    vacia({ tareas: [], incidentes: [], solicitudes: [], filtros: {} }),
    AHORA,
  );
  assert.equal(periodo.texto, "18-11-2026 a 18-12-2026 (30 días, hora de Chile)");
  for (const i of indicadores) {
    assert.equal(i.periodo, periodo, i.id);
    if (i.estado !== "medido") continue;
    assert.equal(i.denominador, 0, i.id);
    assert.equal(i.valor, null, i.id);
  }
  // Sin costos no hay tipo: es desconocido, no «US$ 0 medido».
  assert.equal(por(indicadores, "costo_por_incidente").tipo_costo, "desconocido");
  assert.equal(por(indicadores, "urgencias_no_detectadas").estado, "no_medible");
  const html = seccionIndicadores(calcularIndicadores(vacia(), AHORA));
  assert.ok(html.includes("sin datos"));
  assert.ok(html.includes("no medible aún"));
  assert.ok(html.includes("18-11-2026 a 18-12-2026"));
});

test("sin el registro de incidentes, sus indicadores dicen «sin datos»", () => {
  const { indicadores } = calcularIndicadores(vacia({ incidentes: undefined }), AHORA);
  for (const id of ["costo_por_incidente", "contactos_preventivos_utiles"]) {
    const i = por(indicadores, id);
    assert.equal(i.estado, "sin_datos");
    assert.equal(i.numerador, null);
    assert.equal(i.denominador, null);
  }
});

test("pendientes vencidos, contactos útiles, visitas devueltas y aceptación al primer envío", () => {
  const tareas = [
    { tipo: "confirmar_visita", estado: "pendiente", vence: antes(1) },
    { tipo: "revisar_solicitud", estado: "pendiente", vence: antes(-5) },
    { tipo: "acuse_emergencia", estado: "pendiente", vence: antes(3) },
    { tipo: "confirmar_visita", estado: "hecha", vence: antes(10) },
    "basura",
  ];
  const incidentes = [
    {
      id: "INC-1",
      creado: antes(5),
      reclamos: ["REC-1", "REC-2"],
      contactos: [
        { estado: "respondido", respuesta: "confirma_dano" },
        { estado: "respondido", respuesta: "sin_dano" },
        { estado: "desconocido", respuesta: "sin_respuesta" },
        { estado: "enviado", respuesta: null },
        { estado: "propuesto", respuesta: null },
        { estado: "descartado", respuesta: null },
      ],
      alertas: [],
    },
  ];
  const paso = (accion: string, detalle = "") => ({ accion, detalle, hora: antes(2) });
  const solicitudes = [
    { creado: antes(4), estado: "aceptada", historial: [paso("enviada"), paso("aceptar")] },
    {
      creado: antes(4),
      estado: "aceptada",
      historial: [paso("enviada"), paso("pedir_antecedentes", "Faltan fotos"), paso("aceptar")],
    },
    {
      creado: antes(4),
      estado: "declinada",
      historial: [paso("enviada"), paso("declinar", "Mal uso")],
    },
    { creado: antes(4), estado: "enviada", historial: [paso("enviada")] },
    // Fuera del período: no cuenta.
    { creado: antes(24 * 60), estado: "declinada", historial: [paso("declinar", "Viejo")] },
  ];
  const { indicadores } = calcularIndicadores(
    vacia({ tareas, incidentes, solicitudes, filtros: {} }),
    AHORA,
  );
  const vencidos = por(indicadores, "pendientes_vencidos");
  assert.deepEqual([vencidos.numerador, vencidos.denominador], [2, 3]);
  assert.deepEqual(vencidos.motivos, ["confirmar_visita", "acuse_emergencia"]);
  const utiles = por(indicadores, "contactos_preventivos_utiles");
  assert.deepEqual([utiles.numerador, utiles.denominador, utiles.valor], [2, 4, 0.5]);
  const devueltas = por(indicadores, "visitas_devueltas");
  assert.deepEqual([devueltas.numerador, devueltas.denominador], [2, 4]);
  assert.deepEqual(devueltas.motivos, ["Pidió antecedentes: Faltan fotos", "Declinada: Mal uso"]);
  const primero = por(indicadores, "aceptacion_primer_envio");
  assert.deepEqual([primero.numerador, primero.denominador], [1, 3]);
});

test("recurrencias por unidad y categoría, y urgencias con riesgo inmediato sin alerta", () => {
  const reclamo = (id: string, unidad: string, categoria: string, h = 5) => ({
    id,
    creado: antes(h),
    proyecto: "Edificio A",
    unidad,
    categoria,
  });
  const reclamos = [
    reclamo("REC-1", "depto 1204", "humedad", 50),
    reclamo("REC-2", "1204", "humedad", 10),
    reclamo("REC-3", "1204", "electricidad", 9),
    reclamo("REC-4", "804", "gas", 8),
    reclamo("REC-5", "805", "gas", 7),
  ];
  const filtros = {
    "REC-4": { riesgo: { inmediato: true } },
    "REC-5": { riesgo: { inmediato: true } },
    "REC-1": { riesgo: { inmediato: false } },
  };
  const eventos = [evento({ tipo: "alerta_emergencia", reclamo_id: "REC-5" })];
  const { indicadores } = calcularIndicadores(
    vacia({ reclamos, filtros, eventos, incidentes: [] }),
    AHORA,
  );
  const rec = por(indicadores, "recurrencias");
  assert.deepEqual([rec.numerador, rec.denominador, rec.motivos], [1, 5, ["REC-2"]]);
  const omitidas = por(indicadores, "urgencias_omitidas");
  assert.deepEqual([omitidas.numerador, omitidas.denominador], [1, 2]);
  assert.deepEqual(omitidas.motivos, ["REC-4"]);
  // Si la alerta quedó en el incidente (y no en la traza), tampoco es omitida.
  const conIncidente = calcularIndicadores(
    vacia({
      reclamos,
      filtros,
      eventos,
      incidentes: [{ id: "INC-9", creado: antes(8), reclamos: ["REC-4"], alertas: [{}] }],
    }),
    AHORA,
  );
  assert.equal(por(conIncidente.indicadores, "urgencias_omitidas").numerador, 0);
});

test("costo por incidente y por caso resuelto: sin doble conteo y con su tipo", () => {
  const costo = (usd: number, tipo: Costo["tipo"]): Costo => ({
    concepto: "voz",
    usd,
    detalle: tipo === "estimado" ? "estimado" : "medido",
    tipo,
  });
  // Un costo del reclamo REC-2 también marcado con el incidente: se cuenta una vez.
  const eventos = [
    evento({ reclamo_id: "REC-1", costo: costo(0.2, "medido") }),
    evento({
      reclamo_id: "REC-2",
      costo: costo(0.1, "medido"),
      datos: { incidente_id: "INC-1" },
    }),
    evento({ reclamo_id: "REC-3", costo: costo(0.3, "medido") }),
    evento({ reclamo_id: "REC-1", tipo: "visita_agendada" }),
  ];
  const incidentes = [{ id: "INC-1", creado: antes(5), reclamos: ["REC-1", "REC-2"] }];
  const medidos = calcularIndicadores(vacia({ eventos, incidentes }), AHORA).indicadores;
  const inc = por(medidos, "costo_por_incidente");
  assert.deepEqual([inc.numerador, inc.denominador, inc.tipo_costo], [0.3, 1, "medido"]);
  assert.ok(Math.abs((inc.valor ?? 0) - 0.3) < 1e-9);
  const res = por(medidos, "costo_por_caso_resuelto");
  assert.deepEqual([res.numerador, res.denominador, res.tipo_costo], [0.6, 1, "medido"]);

  // Basta una parte estimada para que el costo sea estimado (y la página lo diga).
  const conEstimado = [...eventos, evento({ reclamo_id: "REC-1", costo: costo(0.05, "estimado") })];
  const ind = calcularIndicadores(vacia({ eventos: conEstimado, incidentes }), AHORA);
  const estimado = por(ind.indicadores, "costo_por_incidente");
  assert.equal(estimado.tipo_costo, "estimado");
  assert.match(estimado.detalle, /Medido US\$0\.3000 \+ estimado US\$0\.0500/);
  const html = seccionIndicadores(ind);
  assert.ok(html.includes('class="tipo-costo estimado"'));
});
