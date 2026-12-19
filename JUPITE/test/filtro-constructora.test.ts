// El filtro antes de la constructora (tres decisiones) y la bandeja de la constructora:
// aceptar, pedir antecedentes o declinar, con la agenda condicionada a la aceptación.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, EQUIPO, RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import {
  contenidoDeSolicitud,
  motivoSinAutorizacion,
  Solicitudes,
} from "../src/dominio/constructora.ts";
import { horaTrasAceptar } from "../src/dominio/coordinacion.ts";
import { filtrar } from "../src/dominio/filtro.ts";
import { ErrorDePermiso } from "../src/dominio/gobernanza.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

async function registrado(datos: Record<string, unknown>) {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...datos, datos_confirmados: true },
    AHORA,
  );
  assert.equal(r.ok, true, JSON.stringify(r));
  return { almacen, agenda, reclamo: await agenda.reclamo(r.reclamo_id) };
}

function tecnico(id: string) {
  const t = EQUIPO.find((x) => x.id === id);
  assert.ok(t);
  return t;
}

test("el reclamo del guion va a la constructora: indicio físico, destinatario y antecedentes", async () => {
  const { reclamo } = await registrado(RECLAMO_PRUEBA);
  const f = filtrar(reclamo, RECLAMO_PRUEBA, EQUIPO);
  assert.equal(f.riesgo.inmediato, false);
  // «No gotea» (en el diagnóstico) no cuenta como agua activa.
  assert.equal(f.riesgo.tipo, null);
  assert.ok(!f.presencia.motivo.includes("agua activa"), f.presencia.motivo);
  assert.equal(f.presencia.requiere, true);
  assert.equal(f.ruta, "constructora");
  assert.equal(f.antecedentes.destinatario?.empresa, "Gasfitería Los Aromos");
  assert.match(f.antecedentes.cobertura, /^Preliminar: .*pendiente de revisión/);
  // Cada hecho dice si es declarado, comprobado o inferido.
  assert.deepEqual([...new Set(f.hechos.map((h) => h.tipo))].sort(), [
    "comprobado",
    "declarado",
    "inferido",
  ]);
});

test("riesgo sin cobertura clara: el gas va a emergencia aunque la garantía esté vencida", async () => {
  const { reclamo } = await registrado({
    nombre_cliente: "Rosa",
    proyecto: "Condominio Los Robles, Chicureo",
    unidad: "12",
    categoria: "gasfiteria",
    partida: "gas_calefaccion",
    riesgos: "olor_a_gas",
    descripcion: "Huele a gas en la cocina",
    urgencia: "alta",
  });
  assert.equal(reclamo.decision?.vigente, false);
  const f = filtrar(reclamo, { riesgos: "olor_a_gas" }, EQUIPO);
  assert.equal(f.ruta, "emergencia");
  assert.equal(f.riesgo.tipo, "gas");
  assert.deepEqual(f.preguntas, []);
});

test("la falta de datos por sí sola no califica: se pregunta lo que cambia la decisión", async () => {
  const { reclamo } = await registrado({
    nombre_cliente: "Ana",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "1501",
    categoria: "gasfiteria",
    partida: "griferia_sanitarios",
    descripcion: "La llave del lavamanos hace un ruido raro",
    urgencia: "baja",
  });
  const f = filtrar(reclamo, {}, EQUIPO);
  assert.equal(f.ruta, "pedir_datos");
  assert.equal(f.presencia.requiere, false);
  assert.ok(f.preguntas.length >= 2);
});

test("un caso del equipo propio va a su agenda automática, sin solicitud a la constructora", async () => {
  const { reclamo } = await registrado({
    nombre_cliente: "Luis",
    proyecto: "Edificio Parque Providencia",
    unidad: "304",
    categoria: "terminaciones",
    partida: "muebles",
    descripcion: "El cajón del closet se suelta de la guía",
    urgencia: "baja",
  });
  const f = filtrar(reclamo, {}, EQUIPO);
  assert.equal(f.ruta, "equipo_propio");
  assert.equal(f.antecedentes.destinatario?.empresa, null);
  const propio = EQUIPO.find((t) => t.id === f.antecedentes.destinatario?.tecnico_id);
  assert.ok(propio && !propio.empresa);
  assert.equal(motivoSinAutorizacion(null, propio), null);
});

test("la solicitud es justificada, sin datos personales, y la constructora decide", async () => {
  const { almacen, reclamo } = await registrado(RECLAMO_PRUEBA);
  const f = filtrar(reclamo, RECLAMO_PRUEBA, EQUIPO);
  const solicitudes = new Solicitudes(almacen);
  const contenido = contenidoDeSolicitud(reclamo, f, "derivacion_constructora@v1");
  const rodrigo = tecnico("rodrigo");
  const { solicitud, nueva } = await solicitudes.crear(
    { clave: reclamo.id, reclamo, tecnico: rodrigo, contenido },
    AHORA,
  );
  assert.equal(nueva, true);
  assert.ok(!JSON.stringify(solicitud.contenido).includes(RECLAMO_PRUEBA.nombre_cliente));
  for (const campo of [
    "sintoma",
    "ubicacion",
    "evolucion",
    "riesgo",
    "pruebas",
    "cobertura_preliminar",
    "especialidad",
    "pregunta_terreno",
    "regla",
  ] as const)
    assert.ok(solicitud.contenido[campo].length > 3, campo);
  assert.deepEqual(solicitud.contenido.unidades_afectadas, ["1204"]);

  // Mientras decide, no se puede agendar con su técnico (intento de agendar directo).
  assert.match(motivoSinAutorizacion(solicitud, rodrigo) ?? "", /todavía no acepta/);
  // Un reintento no crea otra solicitud.
  const otra = await solicitudes.crear(
    { clave: reclamo.id, reclamo, tecnico: rodrigo, contenido },
    AHORA,
  );
  assert.equal(otra.nueva, false);

  // Solo la constructora responde, y declinar o pedir datos exige motivo.
  await assert.rejects(
    solicitudes.responder("ejecutivo", { id: solicitud.id, respuesta: "aceptar" }, AHORA),
    ErrorDePermiso,
  );
  await assert.rejects(
    solicitudes.responder("constructora", { id: solicitud.id, respuesta: "declinar" }, AHORA),
    /motivo/,
  );

  const pedida = await solicitudes.responder(
    "constructora",
    { id: solicitud.id, respuesta: "pedir_antecedentes", motivo: "¿Hay fotos del muro?" },
    AHORA,
  );
  assert.equal(pedida.estado, "antecedentes_pedidos");
  assert.equal(pedida.responsable_postventa, "ejecutivo");
  assert.notEqual(motivoSinAutorizacion(pedida, rodrigo), null);
  const completada = await solicitudes.completarAntecedentes(
    "ejecutivo",
    { id: solicitud.id, antecedente: "Residente confirma mancha de 40 cm" },
    AHORA,
  );
  assert.equal(completada.estado, "enviada");
  assert.equal(completada.id, solicitud.id, "se actualiza la misma solicitud");

  const aceptada = await solicitudes.responder(
    "constructora",
    { id: solicitud.id, respuesta: "aceptar" },
    AHORA,
  );
  assert.equal(motivoSinAutorizacion(aceptada, rodrigo), null);
});

test("intento de agendar un caso declinado: queda con responsable y sin visita", async () => {
  const { almacen, reclamo } = await registrado(RECLAMO_PRUEBA);
  const solicitudes = new Solicitudes(almacen);
  const contenido = contenidoDeSolicitud(reclamo, filtrar(reclamo, RECLAMO_PRUEBA, EQUIPO), "r@v1");
  const { solicitud } = await solicitudes.crear(
    { clave: reclamo.id, reclamo, tecnico: tecnico("rodrigo"), contenido },
    AHORA,
  );
  const declinada = await solicitudes.responder(
    "constructora",
    { id: solicitud.id, respuesta: "declinar", motivo: "No corresponde a la partida" },
    AHORA,
  );
  assert.equal(declinada.responsable_postventa, "ejecutivo");
  assert.match(motivoSinAutorizacion(declinada, tecnico("rodrigo")) ?? "", /declinó/);
  await assert.rejects(
    solicitudes.responder("constructora", { id: solicitud.id, respuesta: "aceptar" }, AHORA),
    /ya está declinada/,
  );
});

test("si la constructora no responde, alerta interna una sola vez (sin cerrar el reclamo)", async () => {
  const { almacen, reclamo } = await registrado(RECLAMO_PRUEBA);
  const solicitudes = new Solicitudes(almacen);
  const contenido = contenidoDeSolicitud(reclamo, filtrar(reclamo, RECLAMO_PRUEBA, EQUIPO), "r@v1");
  await solicitudes.crear(
    { clave: reclamo.id, reclamo, tecnico: tecnico("rodrigo"), contenido },
    AHORA,
  );
  const despues = new Date(AHORA.getTime() + 25 * 3600_000);
  assert.equal(
    (await solicitudes.sinRespuesta(new Date(AHORA.getTime() + 3600_000), 24)).length,
    0,
  );
  assert.equal((await solicitudes.sinRespuesta(despues, 24)).length, 1);
  assert.equal((await solicitudes.sinRespuesta(despues, 24)).length, 0);
  const s = (await solicitudes.lista())[0];
  assert.equal(s?.estado, "enviada");
  assert.equal(s.responsable_postventa, "ejecutivo");
});

test("manual contradictorio: reconoce mantención pero la falla sigue después de la orientación, va a revisión con una pregunta", async () => {
  const datos = {
    ...RECLAMO_PRUEBA,
    categoria: "humedad",
    partida: "pinturas_revestimientos",
    descripcion: "Mancha de humedad en el muro del dormitorio",
    diagnostico: "Reconoce que no ventilaba; ahora ventila a diario y la mancha sigue igual",
    mal_uso: "no_ventila",
  };
  const { reclamo } = await registrado(datos);
  const f = filtrar(reclamo, datos, EQUIPO);
  assert.equal(f.ruta, "revision");
  assert.match(f.motivo, /Contradicción/);
  assert.match(f.preguntas.at(-1) ?? "", /sigue aunque se aplicó lo que indica el manual/);
  // Sin la persistencia, el mismo reconocimiento queda en orientación, como antes.
  const solo = { ...datos, diagnostico: "Reconoce que no ventilaba" };
  const r2 = await registrado(solo);
  assert.equal(filtrar(r2.reclamo, solo, EQUIPO).ruta, "orientacion");
});

test("la constructora acepta pero su técnico no tiene horas: seguimiento del ejecutivo, sin visita ni promesa", async () => {
  const { almacen, agenda, reclamo } = await registrado(RECLAMO_PRUEBA);
  const f = filtrar(reclamo, RECLAMO_PRUEBA, EQUIPO);
  const solicitudes = new Solicitudes(almacen);
  const contenido = contenidoDeSolicitud(reclamo, f, "derivacion_constructora@v1");
  // La solicitud quedó para un técnico que no atiende esa especialidad: no aparece en la agenda.
  const { solicitud } = await solicitudes.crear(
    { clave: reclamo.id, reclamo, tecnico: tecnico("daniela"), contenido },
    AHORA,
  );
  await solicitudes.anotarPreferencia(
    reclamo.id,
    { fecha: "miércoles", preferencia: "manana", hora: 11 },
    AHORA,
  );
  await solicitudes.responder("constructora", { id: solicitud.id, respuesta: "aceptar" }, AHORA);
  const aceptada = await solicitudes.deReclamo(reclamo.id);
  assert.equal(aceptada?.estado, "aceptada");
  assert.ok(aceptada);
  const tras = await horaTrasAceptar(agenda, aceptada, AHORA);
  if (tras.ok) assert.fail("no debía haber hora con ese técnico");
  assert.match(tras.motivo, /no tiene horas disponibles: seguimiento del ejecutivo/);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
});
