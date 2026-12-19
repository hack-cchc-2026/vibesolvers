import { test } from "node:test";
import assert from "node:assert/strict";
import { Agenda, EQUIPO, type Almacen } from "../src/agenda.ts";
import { ejecutarTool } from "../src/tools.ts";
import { cuandoHablado, desdeLocal, partesLocales } from "../src/tiempo.ts";

function almacenEnMemoria(): Almacen {
  const m = new Map<string, unknown>();
  return {
    get: async <T>(k: string) => structuredClone(m.get(k)) as T | undefined,
    put: async <T>(k: string, v: T) => void m.set(k, structuredClone(v)),
  };
}

// Viernes 18 de diciembre de 2026, 15:00 en Chile (verano, UTC-3).
const AHORA = new Date("2026-12-18T18:00:00Z");

const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio hace tres semanas",
  urgencia: "media",
};

test("hora de Chile: desdeLocal y partesLocales son inversas, también en invierno", () => {
  const verano = desdeLocal(2026, 12, 21, 9);
  assert.equal(verano.toISOString(), "2026-12-21T12:00:00.000Z");
  const invierno = desdeLocal(2026, 6, 15, 9);
  assert.equal(invierno.toISOString(), "2026-06-15T13:00:00.000Z");
  assert.equal(partesLocales(invierno).hora, 9);
});

test("cuandoHablado dice hoy/mañana y la hora como se habla", () => {
  assert.equal(cuandoHablado(desdeLocal(2026, 12, 19, 11), AHORA), "mañana sábado 19 de diciembre a las 11 de la mañana");
  assert.equal(cuandoHablado(desdeLocal(2026, 12, 22, 16), AHORA), "el martes 22 de diciembre a las 4 de la tarde");
});

test("flujo completo: registrar, buscar y agendar deja la visita en el calendario", async () => {
  const agenda = new Agenda(almacenEnMemoria());
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO, AHORA);
  assert.equal(r.ok, true);
  assert.equal(r.reclamo_id, "REC-1001");

  // El agente puede decir el número hablado: «mil uno».
  const d = await ejecutarTool("/tools/buscar-disponibilidad", agenda, { reclamo_id: "1001" }, AHORA);
  const opciones = d.opciones as { tecnico_id: string; inicio: string }[];
  assert.ok(opciones.length >= 2);
  // Humedad: solo Jorge tiene la especialidad.
  assert.ok(opciones.every((o) => o.tecnico_id === "jorge"));
  // Urgencia media: nada hoy.
  assert.ok(opciones.every((o) => partesLocales(new Date(o.inicio)).dia !== 18));

  const elegida = opciones[0];
  assert.ok(elegida);
  const a = await ejecutarTool("/tools/agendar-visita", agenda, { reclamo_id: "REC-1001", ...elegida }, AHORA);
  assert.equal(a.ok, true);
  assert.equal(a.reagendada, false);

  const estado = await agenda.estado(AHORA);
  assert.equal(estado.visitas.length, 1);
  const celda = estado.calendario
    .flatMap((dia) => dia.bloques)
    .find((b) => b.inicio === elegida.inicio)
    ?.tecnicos.find((t) => t.tecnico_id === "jorge");
  assert.equal(celda?.estado, "visita");
});

test("dos reclamos no pueden tomar la misma hora del mismo técnico", async () => {
  const agenda = new Agenda(almacenEnMemoria());
  await agenda.registrarReclamo(RECLAMO, AHORA);
  await agenda.registrarReclamo({ ...RECLAMO, nombre_cliente: "Ana", unidad: "depto 305" }, AHORA);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", AHORA);
  const elegida = opciones[0];
  assert.ok(elegida);
  await agenda.agendar("REC-1001", elegida.tecnico_id, elegida.inicio, AHORA);

  const r = await ejecutarTool("/tools/agendar-visita", agenda, { reclamo_id: "REC-1002", ...elegida }, AHORA);
  assert.equal(r.ok, false);
  assert.match(String(r.error), /ya no está disponible/);

  const otra = await agenda.disponibilidad("REC-1002", "", AHORA);
  assert.ok(!otra.opciones.some((o) => o.inicio === elegida.inicio && o.tecnico_id === elegida.tecnico_id));
});

test("reagendar reemplaza la visita anterior del mismo reclamo", async () => {
  const agenda = new Agenda(almacenEnMemoria());
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", AHORA);
  const [primera, segunda] = opciones;
  assert.ok(primera && segunda);
  await agenda.agendar("REC-1001", primera.tecnico_id, primera.inicio, AHORA);
  const r = await agenda.agendar("REC-1001", segunda.tecnico_id, segunda.inicio, AHORA);
  assert.equal(r.reagendada, true);
  assert.deepEqual((await agenda.estado(AHORA)).visitas.map((v) => v.inicio), [segunda.inicio]);
});

test("urgencia alta ofrece horas de hoy si quedan, y la preferencia de tarde se respeta", async () => {
  const manana9 = new Date("2026-12-18T11:00:00Z"); // viernes 8:00 en Chile
  const agenda = new Agenda(almacenEnMemoria());
  await agenda.registrarReclamo({ ...RECLAMO, categoria: "filtracion", urgencia: "alta" }, manana9);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", manana9);
  assert.equal(partesLocales(new Date(opciones[0]?.inicio ?? "")).dia, 18);
  const tarde = await agenda.disponibilidad("REC-1001", "tarde", manana9);
  assert.ok(tarde.opciones.every((o) => partesLocales(new Date(o.inicio)).hora >= 14));
});

test("la agenda parte vacía; las horas ocupadas de antes son opcionales", async () => {
  const estados = async (agenda: Agenda) =>
    (await agenda.estado(AHORA)).calendario.flatMap((d) => d.bloques.flatMap((b) => b.tecnicos.map((t) => t.estado)));
  const vacia = await estados(new Agenda(almacenEnMemoria()));
  assert.ok(!vacia.includes("ocupado"));
  assert.ok(!vacia.includes("visita"));
  const conOcupados = await estados(new Agenda(almacenEnMemoria(), { ocupadosDeAntes: true }));
  assert.ok(conOcupados.includes("ocupado"));
});

test("errores de datos vuelven como ok:false para que el agente los maneje", async () => {
  const agenda = new Agenda(almacenEnMemoria());
  const sinUnidad = await ejecutarTool("/tools/registrar-reclamo", agenda, { ...RECLAMO, unidad: "" }, AHORA);
  assert.equal(sinUnidad.ok, false);
  const noExiste = await ejecutarTool("/tools/buscar-disponibilidad", agenda, { reclamo_id: "REC-9999" }, AHORA);
  assert.equal(noExiste.ok, false);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const horaRara = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    { reclamo_id: "REC-1001", tecnico_id: "jorge", inicio: "2026-12-21T13:30:00.000Z" },
    AHORA,
  );
  assert.equal(horaRara.ok, false);
  assert.equal(EQUIPO.length, 3);
});
