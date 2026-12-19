// Incidentes: la filtración del 1204 con contacto preventivo aprobado al 1104 por conexión física
// comprobada, el segundo reporte que se vincula sin duplicar, una sola solicitud a la constructora,
// el mapa ausente, la torre distinta, y la ruta de gas sin pasar por la cola de aprobaciones.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { DATOS_EDIFICIOS } from "../src/datos/edificio.ts";
import { EJEMPLOS_CSV } from "../src/datos/importacion.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { leerPrecios } from "../src/dominio/costos.ts";
import { ErrorDePermiso, Gobernanza } from "../src/dominio/gobernanza.ts";
import { Importaciones } from "../src/dominio/importacion.ts";
import { Incidentes, type Incidente } from "../src/dominio/incidentes.ts";
import { SalidaControlada } from "../src/dominio/salida.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { paginaConstructora } from "../src/paginas/constructora.ts";
import { paginaIncidentes } from "../src/paginas/incidentes.ts";
import { Coordinador } from "../src/transporte/coordinador.ts";
import { Incidencias, NOMBRE_ESCENARIO } from "../src/transporte/incidencias.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

function montar() {
  const almacen = almacenEnMemoria();
  const agenda = () =>
    new Agenda(almacen, CATALOGO, { autorizar: (r, t) => coord.autorizar(r.id, t) });
  const trazador = () => new Trazador(almacen, leerPrecios(undefined));
  const coord: Coordinador = new Coordinador({
    almacen,
    catalogo: CATALOGO,
    agenda,
    consultas: () => new Consultas(almacen, CATALOGO),
    trazador,
    agente: "agente-prueba",
    terminar: () => Promise.resolve({ ok: false }),
    incidente: (r, f, a) => inc.alRegistrar(r, f, a),
  });
  const registrar = async (body: Record<string, unknown>) =>
    coord.despuesDeRegistrar(
      await ejecutarTool("/tools/registrar-reclamo", agenda(), body, AHORA),
      body,
      AHORA,
    );
  const inc: Incidencias = new Incidencias({
    almacen,
    catalogo: CATALOGO,
    agenda,
    trazador,
    coordinador: () => coord,
    registrar,
    empresa: "Inmobiliaria Demo",
  });
  const simular = (escenario: string) =>
    inc.accion("ejecutivo", { accion: "simular", escenario }, AHORA);
  const lista = async () => (await inc.incidentes()).lista();
  const bandeja = () => new SalidaControlada(almacen, new Gobernanza(almacen)).lista();
  return { almacen, coord, inc, simular, lista, bandeja, registrar };
}

function uno(lista: Incidente[]): Incidente {
  assert.equal(lista.length, 1, JSON.stringify(lista.map((x) => x.id)));
  const [x] = lista;
  assert.ok(x);
  return x;
}

test("filtración en el 1204: incidente, contacto propuesto solo al 1104 (el 1004 rechazó) y nada sale sin aprobar", async () => {
  const m = montar();
  const r = await m.simular("filtracion_1204");
  const resp = r.respuesta as Record<string, unknown>;
  assert.match(String(resp.para_decir), /folio/);
  assert.doesNotMatch(String(resp.para_decir), /72|plazo de|cubre|compens/i);
  const i = uno(await m.lista());
  assert.equal(i.tipo, "filtracion");
  assert.equal(i.torre, "A");
  assert.equal(i.conexion_id, "MN-A-04-SAN");
  assert.deepEqual(
    i.contactos.map((c) => c.unidad),
    ["1104"],
  );
  const [c] = i.contactos;
  assert.ok(c);
  assert.equal(c.estado, "propuesto");
  // El mensaje no identifica a quien reportó ni su unidad.
  assert.doesNotMatch(c.mensaje, /1204|Marta/);
  assert.match(c.mensaje, /asistente virtual de postventa/);
  assert.match(c.evidencia, /misma instalación validada/);
  assert.equal((await m.bandeja()).filter((b) => b.para === "vecino").length, 0);
  // Una sola solicitud a la constructora, ligada al incidente.
  const sol = await m.coord.solicitudes().lista();
  assert.equal(sol.length, 1);
  const [s] = sol;
  assert.ok(s);
  assert.equal(s.incidente_id, i.id);
  assert.equal(i.solicitud_id, s.id);
});

test("cambio de aprobación y destinatario incorrecto: no se envía", async () => {
  const m = montar();
  await m.simular("filtracion_1204");
  const c = uno(await m.lista()).contactos[0];
  assert.ok(c);
  // Sin permiso: el agente no aprueba.
  await assert.rejects(
    m.inc.accion("agente", { accion: "aprobar_contacto", id: c.id, version: c.version }, AHORA),
    ErrorDePermiso,
  );
  // Alguien edita el mensaje: la versión revisada ya no vale.
  await m.inc.accion(
    "ejecutivo",
    { accion: "editar_contacto", id: c.id, mensaje: `${c.mensaje} Gracias.`, motivo: "tono" },
    AHORA,
  );
  await assert.rejects(
    m.inc.accion("ejecutivo", { accion: "aprobar_contacto", id: c.id, version: c.version }, AHORA),
    /cambiaron desde que lo revisaste/,
  );
  // Destinatario no verificado: aunque la versión sea la vigente, no se aprueba.
  await m.inc.accion(
    "ejecutivo",
    { accion: "editar_contacto", id: c.id, destino: "+56 9 0000 0000", motivo: "otro número" },
    AHORA,
  );
  const editado = uno(await m.lista()).contactos[0];
  assert.ok(editado);
  await assert.rejects(
    m.inc.accion(
      "ejecutivo",
      { accion: "aprobar_contacto", id: c.id, version: editado.version },
      AHORA,
    ),
    /no está verificado/,
  );
  assert.equal((await m.bandeja()).filter((b) => b.para === "vecino").length, 0);
});

test("contacto aprobado: sale con la aprobación, y las respuestas se registran sin abrir reclamos de más", async () => {
  const m = montar();
  await m.simular("filtracion_1204");
  const c = uno(await m.lista()).contactos[0];
  assert.ok(c);
  await m.inc.accion(
    "ejecutivo",
    { accion: "aprobar_contacto", id: c.id, version: c.version },
    AHORA,
  );
  const salida = (await m.bandeja()).filter((b) => b.para === "vecino");
  assert.equal(salida.length, 1);
  const [aviso] = salida;
  assert.ok(aviso);
  assert.equal(aviso.destino, "+56 9 5550 1104");
  assert.equal(aviso.estado, "enviado_demo");
  assert.match(String(aviso.aprobacion), new RegExp(`${c.id}@${c.version}`));
  // No contesta: reintento hasta el máximo (2) y después desconocido con seguimiento.
  await m.inc.accion(
    "agente",
    { accion: "responder_contacto", id: c.id, respuesta: "sin_respuesta" },
    AHORA,
  );
  assert.equal(uno(await m.lista()).contactos[0]?.intentos, 2);
  await m.inc.accion(
    "agente",
    { accion: "responder_contacto", id: c.id, respuesta: "sin_respuesta" },
    AHORA,
  );
  const fin = uno(await m.lista()).contactos[0];
  assert.equal(fin?.estado, "desconocido");
  const tareas = await new Tareas(m.almacen).lista();
  assert.ok(tareas.some((t) => t.clave === `contacto:${c.id}` && t.estado === "pendiente"));
  assert.equal(uno(await m.lista()).reclamos.length, 1);
});

test("confirma daño: reclamo vinculado al mismo incidente y a la misma solicitud", async () => {
  const m = montar();
  await m.simular("filtracion_1204");
  const c = uno(await m.lista()).contactos[0];
  assert.ok(c);
  await m.inc.accion(
    "ejecutivo",
    { accion: "aprobar_contacto", id: c.id, version: c.version },
    AHORA,
  );
  await m.inc.accion(
    "agente",
    { accion: "responder_contacto", id: c.id, respuesta: "confirma_dano" },
    AHORA,
  );
  const i = uno(await m.lista());
  assert.equal(i.reclamos.length, 2);
  assert.ok(i.contactos[0]?.reclamo_vinculado);
  const sol = await m.coord.solicitudes().lista();
  assert.equal(sol.length, 1);
  assert.deepEqual(sol[0]?.contenido.unidades_afectadas, ["1204", "1104"]);
});

test("sin daño: queda registrado, sin reclamo", async () => {
  const m = montar();
  await m.simular("filtracion_1204");
  const c = uno(await m.lista()).contactos[0];
  assert.ok(c);
  await m.inc.accion(
    "ejecutivo",
    { accion: "aprobar_contacto", id: c.id, version: c.version },
    AHORA,
  );
  await m.inc.accion(
    "agente",
    { accion: "responder_contacto", id: c.id, respuesta: "sin_dano" },
    AHORA,
  );
  const i = uno(await m.lista());
  assert.equal(i.contactos[0]?.estado, "respondido");
  assert.equal(i.reclamos.length, 1);
});

test("el 1104 llama por su cuenta: se vincula sin duplicar y sale una única solicitud", async () => {
  const m = montar();
  await m.simular("filtracion_1204");
  const r = await m.simular("reporte_1104");
  assert.match(String((r.respuesta as Record<string, unknown>).para_decir), /asociado a un aviso/);
  const i = uno(await m.lista());
  assert.equal(i.reclamos.length, 2);
  // El contacto propuesto al 1104 ya no hace falta.
  assert.equal(i.contactos[0]?.estado, "descartado");
  const sol = await m.coord.solicitudes().lista();
  assert.equal(sol.length, 1);
  assert.equal(sol[0]?.reclamos.length, 2);
  // El técnico separa el reclamo si no está relacionado.
  const segundo = i.reclamos[1];
  const separado = await m.inc.accion(
    "tecnico",
    {
      accion: "separar",
      id: i.id,
      reclamo_id: segundo,
      motivo: "Origen distinto: es la ducha del 1104",
    },
    AHORA,
  );
  assert.deepEqual((separado.incidente as Incidente).reclamos, [i.reclamos[0]]);
});

test("duplicación concurrente: dos reportes a la vez abren un solo incidente", async () => {
  const almacen = almacenEnMemoria();
  const inc = new Incidentes(almacen, DATOS_EDIFICIOS);
  const op = { empresa: "Inmobiliaria Demo", pisosAbajo: 2 };
  const [a, b] = await Promise.all([
    inc.filtracion(
      { reclamo_id: "REC-1", proyecto: "Edificio Mirador Ñuñoa", unidad: "1204" },
      op,
      AHORA,
    ),
    inc.filtracion(
      { reclamo_id: "REC-2", proyecto: "Edificio Mirador Ñuñoa", unidad: "1104" },
      op,
      AHORA,
    ),
  ]);
  assert.equal(a.nuevo !== b.nuevo, true);
  const i = uno(await inc.lista());
  assert.deepEqual(i.reclamos, ["REC-1", "REC-2"]);
});

test("torre distinta: el 1205 (torre B) abre otro incidente y no se mezcla con la columna 04", async () => {
  const almacen = almacenEnMemoria();
  const inc = new Incidentes(almacen, DATOS_EDIFICIOS);
  const op = { empresa: "Inmobiliaria Demo", pisosAbajo: 2 };
  await inc.filtracion(
    { reclamo_id: "REC-1", proyecto: "Edificio Mirador Ñuñoa", unidad: "1204" },
    op,
    AHORA,
  );
  const b = await inc.filtracion(
    { reclamo_id: "REC-2", proyecto: "Edificio Mirador Ñuñoa", unidad: "1205" },
    op,
    AHORA,
  );
  assert.equal(b.nuevo, true);
  assert.equal(b.incidente.torre, "B");
  assert.deepEqual(
    b.incidente.contactos.map((c) => c.unidad),
    ["1105"],
  );
  assert.equal((await inc.lista()).length, 2);
});

test("mapa ausente: no se contacta a nadie y se pide validación a administración", async () => {
  const m = montar();
  await m.simular("filtracion_parque");
  const i = uno(await m.lista());
  assert.equal(i.conexion_id, null);
  assert.deepEqual(i.contactos, []);
  assert.match(i.evidencia[0] ?? "", /número de departamento por sí solo no basta/);
  const admin = (await m.bandeja()).filter((b) => b.para === "administracion");
  assert.equal(admin.length, 1);
  assert.match(admin[0]?.texto ?? "", /qué unidades comparten/);
  assert.ok((await new Tareas(m.almacen).lista()).some((t) => t.clave === `mapa:${i.id}`));
});

test("gas con protocolo: alertas urgentes a guardia y administración, fuera de la cola de aprobaciones", async () => {
  const m = montar();
  const r = await m.simular("gas_mirador");
  const resp = r.respuesta as Record<string, unknown>;
  assert.equal(resp.emergencia, true);
  assert.match(String(resp.para_decir), /Salga de la vivienda/);
  assert.match(String(resp.para_decir), /se avisó a la conserjería/);
  const i = uno(await m.lista());
  assert.equal(i.tipo, "gas");
  // La cola de aprobaciones (contactos propuestos) queda vacía: la alerta no espera a nadie.
  assert.equal(i.contactos.length, 0);
  assert.deepEqual(
    i.alertas.map((a) => [a.rol, a.salida]),
    [
      ["guardia", "enviado_demo"],
      ["administracion", "enviado_demo"],
    ],
  );
  const urgentes = (await m.bandeja()).filter((b) => b.urgente);
  assert.equal(urgentes.length, 2);
  assert.ok(urgentes.every((b) => b.aprobacion === null));
  // No se envía solicitud a la constructora por una emergencia.
  assert.equal((await m.coord.solicitudes().lista()).length, 0);
});

test("gas con la guardia sin responder: al vencer el acuse se alerta al respaldo", async () => {
  const m = montar();
  await m.simular("gas_mirador");
  await m.inc.correrTareas(new Date(AHORA.getTime() + 6 * 60_000));
  const i = uno(await m.lista());
  assert.deepEqual(
    i.alertas.map((a) => a.rol),
    ["guardia", "administracion", "respaldo"],
  );
  assert.equal(i.alertas[2]?.salida, "enviado_demo");
});

test("gas con acuse a tiempo: no hace falta el respaldo", async () => {
  const m = montar();
  await m.simular("gas_mirador");
  const alerta = uno(await m.lista()).alertas[0];
  assert.ok(alerta);
  await m.inc.accion("administracion", { accion: "acusar", id: alerta.id }, AHORA);
  await m.inc.correrTareas(new Date(AHORA.getTime() + 6 * 60_000));
  assert.equal(uno(await m.lista()).alertas.length, 2);
});

test("gas sin protocolo: se bloquea, se escala a una persona y no se afirma ningún aviso", async () => {
  const m = montar();
  const r = await m.simular("gas_parque");
  const resp = r.respuesta as Record<string, unknown>;
  assert.match(String(resp.para_decir), /no inventes instrucciones/);
  assert.match(String(resp.para_decir), /No digas que se avisó/);
  const i = uno(await m.lista());
  assert.equal(i.estado, "bloqueado_sin_protocolo");
  assert.deepEqual(
    i.alertas.map((a) => a.rol),
    ["escalamiento"],
  );
  assert.equal((await m.bandeja()).filter((b) => b.para === "guardia").length, 0);
});

test("gas con pausa global: la alerta queda retenida y el agente no dice que se avisó", async () => {
  const m = montar();
  await new Gobernanza(m.almacen).pausar(
    "jefatura",
    { alcance: "global", motivo: "prueba de pausa" },
    AHORA,
  );
  const r = await m.registrar({
    nombre_cliente: "Carlos",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 706",
    categoria: "gasfiteria",
    partida: "gas_calefaccion",
    riesgos: "olor_a_gas",
    descripcion: "Huele a gas en la cocina",
    urgencia: "alta",
    datos_confirmados: true,
  });
  assert.match(JSON.stringify(r.para_decir), /no digas que se avisó/);
  const i = (await m.lista()).at(-1);
  assert.ok(i?.alertas.every((a) => a.salida === "detenido_pausa"));
});

test("en observación se usan solo los datos importados y las salidas quedan bloqueadas", async () => {
  const m = montar();
  const g = new Gobernanza(m.almacen);
  await g.cambiarModo("jefatura", { modo: "observacion", motivo: "lunes" }, AHORA);
  // Sin importar nada: no hay mapa, no se contacta a nadie.
  const sinDatos = {
    nombre_cliente: "Marta",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 1204",
    categoria: "gasfiteria",
    partida: "gasfiteria",
    riesgos: "filtracion_activa",
    descripcion: "Gotea agua bajo el lavamanos",
    urgencia: "alta",
    datos_confirmados: true,
  };
  await m.registrar(sinDatos);
  assert.deepEqual(uno(await m.lista()).contactos, []);
  // Con unidades, contactos y conexiones importados: la propuesta vuelve, y no sale nada.
  const imp = new Importaciones(m.almacen);
  for (const tipo of ["unidades", "contactos", "conexiones", "responsables"] as const)
    await imp.importar("jefatura", { tipo, csv: EJEMPLOS_CSV[tipo] }, AHORA);
  await m.registrar({
    ...sinDatos,
    nombre_cliente: "Rosa",
    unidad: "depto 1304",
    conversation_id: "otra",
  });
  const i = (await m.lista()).find((x) => x.conexion_id === "MN-A-04-SAN");
  assert.ok(i);
  assert.deepEqual(
    i.contactos.map((c) => c.unidad),
    ["1104"],
  );
  const c = i.contactos[0];
  assert.ok(c);
  await m.inc.accion(
    "ejecutivo",
    { accion: "aprobar_contacto", id: c.id, version: c.version },
    AHORA,
  );
  const aviso = (await m.bandeja()).find((b) => b.para === "vecino");
  assert.equal(aviso?.estado, "bloqueado_observacion");
  assert.equal((await m.lista()).find((x) => x.id === i.id)?.contactos[0]?.estado, "aprobado");
});

test("/incidentes y /constructora ponen primero lo que espera a una persona, con JS válido", async () => {
  const m = montar();
  await m.registrar({
    nombre: "<script>alert(1)</script>",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "1204",
    torre: "A",
    categoria: "gasfiteria",
    partida: "agua_potable_desagues",
    riesgos: "agua_activa",
    descripcion: "Cae agua <img src=x onerror=alert(1)> bajo el lavamanos",
    urgencia: "alta",
  });
  await m.simular("filtracion_1204");
  const datos = {
    gobernanza: await new Gobernanza(m.almacen).estado(),
    incidentes: await m.lista(),
    solicitudes: await m.coord.solicitudes().lista(),
    tareas: await m.coord.tareas().lista(),
    bandeja: await m.bandeja(),
  };
  const incidentes = paginaIncidentes("Inmobiliaria Demo", datos, NOMBRE_ESCENARIO);
  const constructora = paginaConstructora("Inmobiliaria Demo", datos);
  for (const html of [incidentes, constructora]) {
    for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
    assert.ok(!html.includes("<script>alert(1)"));
    assert.ok(!html.includes("<img src=x"));
  }
  // Primero los pendientes, después los casos y al final el registro de prueba, solo en demo.
  const orden = ["Aprobar", "Historial", "Registrar un caso de prueba"].map((t) =>
    incidentes.indexOf(t),
  );
  assert.ok(
    orden.every((x, i) => x > (orden[i - 1] ?? -1)),
    JSON.stringify(orden),
  );
  const piloto = paginaIncidentes(
    "Inmobiliaria Demo",
    { ...datos, gobernanza: { ...datos.gobernanza, modo: "piloto" } },
    NOMBRE_ESCENARIO,
  );
  assert.ok(!piloto.includes("Registrar un caso de prueba"));
  assert.ok(constructora.includes("Aceptar y coordinar"));
});
