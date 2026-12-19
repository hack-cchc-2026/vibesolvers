import { test } from "node:test";
import assert from "node:assert/strict";
import { PROYECTOS } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { buscarProyecto } from "../src/dominio/proyectos.ts";
import { cuandoHablado, desdeLocal, partesLocales, resolverDia } from "../src/dominio/tiempo.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { CATALOGO_BASE as CATALOGO, almacenEnMemoria } from "./apoyo.ts";

const EQUIPO = CATALOGO.equipo;

// Viernes 18 de diciembre de 2026, 15:00 en Chile (verano, UTC-3).
const AHORA = new Date("2026-12-18T18:00:00Z");

const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio hace tres semanas",
  urgencia: "media",
  datos_confirmados: true,
};

test("hora de Chile: desdeLocal y partesLocales son inversas, también en invierno", () => {
  const verano = desdeLocal(2026, 12, 21, 9);
  assert.equal(verano.toISOString(), "2026-12-21T12:00:00.000Z");
  const invierno = desdeLocal(2026, 6, 15, 9);
  assert.equal(invierno.toISOString(), "2026-06-15T13:00:00.000Z");
  assert.equal(partesLocales(invierno).hora, 9);
});

test("cuandoHablado dice hoy/mañana y la hora como se habla", () => {
  assert.equal(
    cuandoHablado(desdeLocal(2026, 12, 19, 11), AHORA),
    "mañana sábado 19 de diciembre a las 11 de la mañana",
  );
  assert.equal(
    cuandoHablado(desdeLocal(2026, 12, 22, 16), AHORA),
    "el martes 22 de diciembre a las 4 de la tarde",
  );
});

test("flujo completo: registrar, buscar y agendar deja la visita en el calendario", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO, AHORA);
  assert.equal(r.ok, true);
  assert.equal(r.reclamo_id, "REC-1001");

  // El agente puede decir el número hablado: «mil uno».
  const d = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: "1001" },
    AHORA,
  );
  const opciones = d.opciones as { tecnico_id: string; inicio: string }[];
  assert.ok(opciones.length >= 2);
  // Humedad: solo Jorge tiene la especialidad.
  assert.ok(opciones.every((o) => o.tecnico_id === "jorge"));
  // Urgencia media: nada hoy.
  assert.ok(opciones.every((o) => partesLocales(new Date(o.inicio)).dia !== 18));

  const elegida = opciones[0];
  assert.ok(elegida);
  const a = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    { reclamo_id: "REC-1001", ...elegida, confirmado_por_cliente: true },
    AHORA,
  );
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
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  await agenda.registrarReclamo({ ...RECLAMO, nombre_cliente: "Ana", unidad: "depto 305" }, AHORA);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", AHORA);
  const elegida = opciones[0];
  assert.ok(elegida);
  await agenda.agendar("REC-1001", elegida.tecnico_id, elegida.inicio, AHORA);

  const r = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    { reclamo_id: "REC-1002", ...elegida, confirmado_por_cliente: true },
    AHORA,
  );
  assert.equal(r.ok, false);
  assert.match(aTexto(r.error), /ya no está disponible/);

  const otra = await agenda.disponibilidad("REC-1002", "", AHORA);
  assert.ok(
    !otra.opciones.some((o) => o.inicio === elegida.inicio && o.tecnico_id === elegida.tecnico_id),
  );
});

test("reagendar reemplaza la visita anterior del mismo reclamo", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", AHORA);
  const [primera, segunda] = opciones;
  assert.ok(primera && segunda);
  await agenda.agendar("REC-1001", primera.tecnico_id, primera.inicio, AHORA);
  const r = await agenda.agendar("REC-1001", segunda.tecnico_id, segunda.inicio, AHORA);
  assert.equal(r.reagendada, true);
  assert.deepEqual(
    (await agenda.estado(AHORA)).visitas.map((v) => v.inicio),
    [segunda.inicio],
  );
});

test("urgencia alta ofrece horas de hoy si quedan, y la preferencia de tarde se respeta", async () => {
  const manana9 = new Date("2026-12-18T11:00:00Z"); // viernes 8:00 en Chile
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo({ ...RECLAMO, categoria: "filtracion", urgencia: "alta" }, manana9);
  const { opciones } = await agenda.disponibilidad("REC-1001", "", manana9);
  assert.equal(partesLocales(new Date(opciones[0]?.inicio ?? "")).dia, 18);
  const tarde = await agenda.disponibilidad("REC-1001", "tarde", manana9);
  assert.ok(tarde.opciones.every((o) => partesLocales(new Date(o.inicio)).hora >= 14));
});

test("la agenda parte vacía; las horas ocupadas de antes son opcionales", async () => {
  const estados = async (agenda: Agenda) =>
    (await agenda.estado(AHORA)).calendario.flatMap((d) =>
      d.bloques.flatMap((b) => b.tecnicos.map((t) => t.estado)),
    );
  const vacia = await estados(new Agenda(almacenEnMemoria(), CATALOGO));
  assert.ok(!vacia.includes("ocupado"));
  assert.ok(!vacia.includes("visita"));
  const conOcupados = await estados(
    new Agenda(almacenEnMemoria(), CATALOGO, { ocupadosDeAntes: true }),
  );
  assert.ok(conOcupados.includes("ocupado"));
});

test("errores de datos vuelven como ok:false para que el agente los maneje", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const sinUnidad = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, unidad: "" },
    AHORA,
  );
  assert.equal(sinUnidad.ok, false);
  const noExiste = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: "REC-9999" },
    AHORA,
  );
  assert.equal(noExiste.ok, false);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const horaRara = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    {
      reclamo_id: "REC-1001",
      tecnico_id: "jorge",
      inicio: "2026-12-21T13:30:00.000Z",
      confirmado_por_cliente: true,
    },
    AHORA,
  );
  assert.equal(horaRara.ok, false);
  assert.equal(EQUIPO.length, 3);
});

test("resolverDia entiende días de la semana, hoy/mañana y fechas", () => {
  // AHORA es viernes 18 de diciembre.
  assert.equal(resolverDia("el miércoles", AHORA), 5);
  assert.equal(resolverDia("Miercoles", AHORA), 5);
  assert.equal(resolverDia("viernes", AHORA), 7); // el próximo, no hoy
  assert.equal(resolverDia("mañana", AHORA), 1);
  assert.equal(resolverDia("mañana en la mañana", AHORA), 1);
  assert.equal(resolverDia("en la mañana", AHORA), null);
  assert.equal(resolverDia("pasado mañana", AHORA), 2);
  assert.equal(resolverDia("hoy", AHORA), 0);
  assert.equal(resolverDia("el 23", AHORA), 5);
  assert.equal(resolverDia("23 de diciembre", AHORA), 5);
  assert.equal(resolverDia("4 de enero", AHORA), 17);
  assert.equal(resolverDia("2026-12-28", AHORA), 10);
  assert.equal(resolverDia("cuando sea", AHORA), null);
});

test("con día pedido busca ese día aunque haya horas antes (el caso del miércoles)", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const r = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: "1001", fecha_preferida: "el miércoles" },
    AHORA,
  );
  const opciones = r.opciones as { inicio: string }[];
  assert.ok(opciones.length >= 2);
  assert.ok(opciones.every((o) => partesLocales(new Date(o.inicio)).dia === 23));
  assert.deepEqual(r.dia_pedido, { cuando: "el miércoles 23 de diciembre", hay_horas: true });
});

test("si el día pedido está lleno ofrece los días más cercanos y el contacto de un técnico", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  // Llenamos el miércoles 23 de Jorge, el único de humedad, con otros reclamos.
  for (const [i, hora] of [9, 11, 14, 16].entries()) {
    const otro = await agenda.registrarReclamo({ ...RECLAMO, unidad: `depto ${301 + i}` }, AHORA);
    await agenda.agendar(otro.id, "jorge", desdeLocal(2026, 12, 23, hora).toISOString(), AHORA);
  }
  const r = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: "1001", fecha_preferida: "miércoles" },
    AHORA,
  );
  const pedido = r.dia_pedido as { hay_horas: boolean; motivo: string };
  assert.equal(pedido.hay_horas, false);
  assert.match(pedido.motivo, /todo tomado/);
  const dias = new Set(
    (r.opciones as { inicio: string }[]).map((o) => partesLocales(new Date(o.inicio)).dia),
  );
  assert.deepEqual([...dias].sort(), [22, 24]); // martes y jueves
  assert.match(aTexto(r.para_decir), /registrada una solicitud para que un técnico lo contacte/);
  assert.doesNotMatch(aTexto(r.para_decir), /72|dentro de|a más tardar/);
  assert.match(aTexto(r.para_decir), /solicitar_contacto_tecnico/);

  // El domingo nadie trabaja.
  const domingo = await agenda.disponibilidad("1001", "", AHORA, { fecha: "domingo" });
  assert.equal(domingo.dia_pedido?.hay_horas, false);
  assert.match(domingo.dia_pedido.motivo ?? "", /domingos/);
  assert.ok(domingo.opciones.length > 0);
});

test("el contacto de un técnico pide teléfono y vence en 72 horas solo para el seguimiento interno", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo({ ...RECLAMO, categoria: "electrico" }, AHORA);
  const sinFono = await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: "1001" },
    AHORA,
  );
  assert.equal(sinFono.ok, false);
  assert.match(aTexto(sinFono.error), /teléfono/);
  const r = await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: "1001", telefono: "+56 9 8765 4321", motivo: "No le sirve ningún horario" },
    AHORA,
  );
  assert.equal(r.ok, true);
  assert.equal(r.tecnico, "Felipe Rojas");
  assert.equal(r.seguimiento_interno_hasta, "2026-12-21T18:00:00.000Z");
  const [guardado] = (await agenda.estado(AHORA)).contactos;
  assert.equal(guardado?.plazo, "2026-12-21T18:00:00.000Z");
  // Al cliente: registrada y asignada, sin plazo prometido.
  assert.match(aTexto(r.para_decir), /Quedó registrada la solicitud de contacto/);
  assert.match(aTexto(r.para_decir), /asignada a Felipe Rojas/);
  assert.doesNotMatch(aTexto(r.para_decir), /72|a más tardar|lunes 21|dentro de/);
  // Pedirlo de nuevo reemplaza el anterior.
  await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: "1001", telefono: "987654321" },
    AHORA,
  );
  assert.equal((await agenda.estado(AHORA)).contactos.length, 1);
});

test("registrar y agendar exigen que la persona confirme los datos", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const sinConfirmar = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, datos_confirmados: false },
    AHORA,
  );
  assert.equal(sinConfirmar.ok, false);
  assert.match(aTexto(sinConfirmar.error), /dígito por dígito/);
  assert.equal((await agenda.estado(AHORA)).reclamos.length, 0);

  await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO, AHORA);
  const { opciones } = await agenda.disponibilidad("1001", "", AHORA);
  const r = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    { reclamo_id: "1001", ...opciones[0] },
    AHORA,
  );
  assert.equal(r.ok, false);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
});

test("el proyecto se corrige aunque venga mal transcrito, y la unidad debe tener número", async () => {
  assert.equal(buscarProyecto("mirado ñuñoa", PROYECTOS), "Edificio Mirador Ñuñoa");
  assert.equal(
    buscarProyecto("el condominio los roble", PROYECTOS),
    "Condominio Los Robles, Chicureo",
  );
  assert.equal(buscarProyecto("parque providencia", PROYECTOS), "Edificio Parque Providencia");
  assert.equal(buscarProyecto("Torre Las Condes", PROYECTOS), null);

  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const mal = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, proyecto: "Torre Las Condes" },
    AHORA,
  );
  assert.equal(mal.ok, false);
  assert.match(aTexto(mal.error), /Edificio Mirador Ñuñoa/);
  const sinNumero = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, unidad: "el depto de arriba" },
    AHORA,
  );
  assert.equal(sinNumero.ok, false);
  const bien = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO, proyecto: "mirado nunoa" },
    AHORA,
  );
  assert.equal(bien.proyecto, "Edificio Mirador Ñuñoa");
});

test("un reclamo resuelto en la llamada guarda el diagnóstico y no se agenda", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    {
      ...RECLAMO,
      categoria: "gasfiteria",
      diagnostico: "Llave del lavamanos goteaba; estaba suelta, la apretó y paró",
      resuelto_en_llamada: true,
    },
    AHORA,
  );
  assert.equal(r.resuelto_en_llamada, true);
  assert.match(aTexto(r.para_decir), /no hace falta visita/);
  const [guardado] = (await agenda.estado(AHORA)).reclamos;
  assert.equal(
    guardado?.diagnostico,
    "Llave del lavamanos goteaba; estaba suelta, la apretó y paró",
  );
  const d = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: "1001" },
    AHORA,
  );
  assert.equal(d.ok, false);
});
