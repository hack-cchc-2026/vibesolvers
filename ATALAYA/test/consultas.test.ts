import { test } from "node:test";
import assert from "node:assert/strict";
import { Agenda } from "../src/dominio/agenda.ts";
import {
  Consultas,
  detalleParaTecnico,
  preguntaParaTecnico,
  problemaEnCorto,
  TODOS,
} from "../src/dominio/consultas.ts";
import {
  iniciarConfirmacion,
  registrarRespuestaTecnico,
  terminarConfirmacion,
} from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { CATALOGO_BASE as CATALOGO, almacenEnMemoria } from "./apoyo.ts";

const EQUIPO = CATALOGO.equipo;

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const mas = (s: number) => new Date(AHORA.getTime() + s * 1000);

const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el muro del baño que crece",
  urgencia: "media",
  datos_confirmados: true,
};

async function preparar() {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const [opcion, segunda] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion && segunda);
  const body = {
    reclamo_id: "1001",
    tecnico_id: opcion.tecnico_id,
    inicio: opcion.inicio,
    confirmado_por_cliente: true,
  };
  // Otra hora con el mismo técnico (la misma visita repetida retoma la llamada en curso).
  const otraHora = { ...body, tecnico_id: segunda.tecnico_id, inicio: segunda.inicio };
  return { agenda, consultas, body, otraHora };
}

test("sin /tecnico abierto, el técnico contesta solo y acepta", async () => {
  const { agenda, consultas, body } = await preparar();
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal(r.consulta.simulada, true);
  assert.match(
    r.consulta.pregunta,
    /^Hola Jorge, te habla Javi, de postventa\. Estoy en línea con Pedro, de Edificio Mirador Ñuñoa, depto 1204/,
  );
  assert.match(
    r.consulta.pregunta,
    /¿Puedes ir mañana sábado 19 de diciembre a las 9 de la mañana\?$/,
  );
  assert.equal((await consultas.consulta(r.consulta.id, mas(2)))?.estado, "sonando");
  assert.equal((await consultas.consulta(r.consulta.id, mas(6)))?.estado, "en_curso");
  const final = await consultas.consulta(r.consulta.id, mas(11));
  assert.equal(final?.estado, "aceptada");
  assert.ok(final.respuesta);
  // La visita se agenda recién con la respuesta del técnico.
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
  const fin = await terminarConfirmacion(agenda, final, body, mas(11));
  assert.equal(fin.ok, true);
  assert.match(aTexto(fin.para_decir), /Jorge confirmó por teléfono/);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 1);
});

test("con /tecnico abierto suena de verdad: contestar y «sí, puedo» agenda", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, mas(1), "Javi");
  assert.ok(r.ok);
  assert.equal(r.consulta.simulada, false);
  assert.equal((await consultas.consulta(r.consulta.id, mas(12)))?.estado, "sonando"); // no contesta solo
  await consultas.responder(r.consulta.id, "contestar", mas(13));
  const c = await consultas.responder(r.consulta.id, "puedo", mas(20));
  assert.equal(c?.estado, "aceptada");
  assert.ok(c);
  assert.equal((await terminarConfirmacion(agenda, c, body, mas(20))).ok, true);
});

test("si no contesta en 20 segundos no se agenda y el agente ofrece otra cosa", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("todos", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  const c = await consultas.consulta(r.consulta.id, mas(21));
  assert.equal(c?.estado, "sin_respuesta");
  assert.ok(c);
  const fin = await terminarConfirmacion(agenda, c, body, mas(21));
  assert.equal(fin.ok, false);
  assert.match(aTexto(fin.para_decir), /Jorge no contestó/);
  assert.match(aTexto(fin.para_decir), /solicitar_contacto_tecnico/);
  assert.doesNotMatch(aTexto(fin.para_decir), /72|horas/);
  assert.equal((await agenda.estado(AHORA)).visitas.length, 0);
  // Contestar después de vencido no revive la llamada.
  assert.equal(
    (await consultas.responder(r.consulta.id, "contestar", mas(22)))?.estado,
    "sin_respuesta",
  );
});

test("«no puedo» bloquea esa hora para ese técnico", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "contestar", mas(3));
  const c = await consultas.responder(
    r.consulta.id,
    "no_puedo",
    mas(8),
    "tiene otra visita; en la tarde sí podría",
  );
  assert.equal(c?.estado, "no_puede");
  assert.ok(c);
  const fin = await terminarConfirmacion(agenda, c, body, mas(8));
  assert.match(aTexto(fin.para_decir), /a esa hora no puede/);
  assert.match(aTexto(fin.para_decir), /Jorge dijo: «tiene otra visita; en la tarde sí podría»/);
  const { opciones } = await agenda.disponibilidad("1001", "", mas(9));
  assert.ok(!opciones.some((o) => o.inicio === body.inicio && o.tecnico_id === body.tecnico_id));
  const otra = await iniciarConfirmacion(agenda, consultas, body, mas(9), "Javi");
  assert.equal(otra.ok, false);
});

test("no llama al técnico si la persona no confirmó la hora", async () => {
  const { agenda, consultas, body } = await preparar();
  const r = await iniciarConfirmacion(
    agenda,
    consultas,
    { ...body, confirmado_por_cliente: false },
    AHORA,
    "Javi",
  );
  assert.equal(r.ok, false);
  assert.equal((await consultas.lista(AHORA)).length, 0);
});

test("rechazar la llamada mientras suena", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal((await consultas.responder(r.consulta.id, "rechazar", mas(4)))?.estado, "rechazada");
  // «puedo» sin haber contestado no hace nada.
  assert.equal((await consultas.responder(r.consulta.id, "puedo", mas(5)))?.estado, "rechazada");
});

test("la conversación de voz con el técnico se guarda frase por frase, solo después de contestar", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea("jorge", AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  assert.equal(await consultas.mensaje(r.consulta.id, "ai", "Hola Jorge", mas(1)), false); // todavía suena
  await consultas.responder(r.consulta.id, "contestar", mas(2));
  assert.equal(await consultas.mensaje(r.consulta.id, "ai", "Hola Jorge, ¿puedes?", mas(3)), true);
  assert.equal(await consultas.mensaje(r.consulta.id, "tecnico", "Sí, dale, voy", mas(6)), true);
  const c = await consultas.responder(r.consulta.id, "puedo", mas(7), "Sí, dale, voy");
  assert.deepEqual(
    c?.dialogo.map((d) => d.fuente),
    ["ai", "tecnico"],
  );
  assert.equal(c.respuesta, "Sí, dale, voy");
});

test("la llamada al técnico lleva la ficha de la visita: dirección, problema, lo revisado y teléfono", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  await agenda.registrarReclamo(
    {
      ...RECLAMO,
      telefono_contacto: "+56 9 8765 4321",
      diagnostico: "La mancha está seca; no hay filtración visible en la llave",
    },
    AHORA,
  );
  const [opcion] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion);
  const r = await iniciarConfirmacion(
    agenda,
    consultas,
    {
      reclamo_id: "1001",
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
    "Javi",
  );
  assert.ok(r.ok);
  const d = r.consulta.detalle;
  assert.match(d, /mañana sábado 19 de diciembre a las 9 de la mañana/);
  assert.match(d, /Dirección: Av\. Irarrázaval 3450, Ñuñoa/);
  assert.match(d, /Mancha de humedad en el muro del baño/);
  assert.match(d, /urgencia media/);
  assert.match(d, /revisó con el cliente en la llamada: La mancha está seca/);
  assert.match(d, /\+56 9 8765 4321/);
});

test("el problema en la pregunta al técnico no queda cortado a la mitad de una oración", () => {
  const goteo =
    "Goteo en el techo de la casa desde hace un mes, constante, cae agua ahora mismo. El papel mural se está despegando y huele a humedad en todo el living.";
  assert.equal(
    problemaEnCorto(goteo, 110),
    "Goteo en el techo de la casa desde hace un mes, constante, cae agua ahora mismo",
  );
  const larga =
    "Mancha de humedad en el dormitorio principal que empezó hace tres semanas, crece todos los días y ya huele a hongo en toda la pieza";
  assert.equal(
    problemaEnCorto(larga, 110),
    "Mancha de humedad en el dormitorio principal que empezó hace tres semanas",
  );
  assert.equal(problemaEnCorto("La llave del baño gotea.", 110), "La llave del baño gotea");
});

test("la pregunta al técnico lo saluda por su nombre y dice cuándo; la ficha avisa lo que falta", () => {
  const [carolina] = EQUIPO;
  assert.ok(carolina);
  const reclamo = {
    id: "REC-1001",
    creado: AHORA.toISOString(),
    nombre_cliente: "Ana",
    telefono_contacto: null,
    proyecto: "Edificio Parque Providencia",
    unidad: "depto 302",
    categoria: "terminaciones" as const,
    descripcion: "Una puerta que no cierra bien.",
    urgencia: "baja" as const,
    diagnostico: null,
    resuelto_en_llamada: false,
  };
  const inicio = new Date("2026-12-21T12:00:00Z"); // lunes 9:00 en Chile
  assert.equal(
    preguntaParaTecnico("Javi", carolina, reclamo, inicio, AHORA),
    "Hola Carolina, te habla Javi, de postventa. Estoy en línea con Ana, de Edificio Parque Providencia, " +
      "depto 302: una puerta que no cierra bien. ¿Puedes ir el lunes 21 de diciembre a las 9 de la mañana?",
  );
  const sinDireccion = detalleParaTecnico(carolina, reclamo, undefined, inicio, AHORA);
  assert.match(sinDireccion, /Teléfono: no lo dejó; se ve en la agenda\./);
  assert.match(sinDireccion, /^Lugar: Edificio Parque Providencia, depto 302\.$/m);
  assert.match(sinDireccion, /en la llamada: nada todavía\./);
  assert.match(sinDireccion, /^Reclamo REC-1001\.$/m);
  const conDireccion = detalleParaTecnico(carolina, reclamo, "Calle 1", inicio, AHORA);
  assert.match(
    conDireccion,
    /^Lugar: Edificio Parque Providencia, depto 302\. Dirección: Calle 1\.$/m,
  );
});

test("si contesta pero no responde en 35 segundos, queda sin respuesta; colgar también", async () => {
  const { agenda, consultas, body } = await preparar();
  await consultas.enLinea(TODOS, AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "contestar", mas(5));
  // /tecnico sigue abierto y avisa cada segundo (si se apaga, la llamada se corta antes).
  await consultas.enLinea(TODOS, mas(38));
  assert.equal((await consultas.consulta(r.consulta.id, mas(39)))?.estado, "en_curso");
  const vencida = await consultas.consulta(r.consulta.id, mas(40));
  assert.equal(vencida?.estado, "sin_respuesta");
  assert.equal(vencida.respuesta, "(no respondió)");
  assert.equal(vencida.resuelta, mas(40).toISOString());
  // Una vez terminada, ya no cambia.
  assert.equal(
    (await consultas.responder(r.consulta.id, "puedo", mas(41)))?.estado,
    "sin_respuesta",
  );

  await consultas.enLinea(TODOS, mas(50));
  const otra = await iniciarConfirmacion(agenda, consultas, body, mas(50), "Javi");
  assert.ok(otra.ok);
  await consultas.responder(otra.consulta.id, "contestar", mas(52));
  const colgada = await consultas.responder(otra.consulta.id, "colgar", mas(55));
  assert.equal(colgada?.estado, "sin_respuesta");
  assert.equal(colgada.respuesta, "(cortó sin responder)");
});

test("/tecnico cuenta como abierto 8 segundos después de su último aviso, por técnico o para todos", async () => {
  const consultas = new Consultas(almacenEnMemoria(), CATALOGO);
  assert.equal(await consultas.tieneTelefono("jorge", AHORA), false);
  await consultas.enLinea("jorge", AHORA);
  assert.equal(await consultas.tieneTelefono("jorge", mas(7)), true);
  assert.equal(await consultas.tieneTelefono("felipe", mas(7)), false);
  assert.equal(await consultas.tieneTelefono("jorge", mas(8)), false);
  await consultas.enLinea(TODOS, mas(10));
  assert.equal(await consultas.tieneTelefono("felipe", mas(11)), true);
});

test("una llamada nueva al mismo técnico corta la anterior que seguía sonando", async () => {
  const { agenda, consultas, body, otraHora } = await preparar();
  await consultas.enLinea(TODOS, AHORA);
  const primera = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  const segunda = await iniciarConfirmacion(agenda, consultas, otraHora, mas(3), "Javi");
  assert.ok(primera.ok && segunda.ok);
  assert.notEqual(primera.consulta.id, segunda.consulta.id);
  const lista = await consultas.lista(mas(4));
  assert.deepEqual(
    lista.map((c) => [c.id, c.estado]),
    [
      [primera.consulta.id, "sin_respuesta"],
      [segunda.consulta.id, "sonando"],
    ],
  );
  // Una frase antes de contestar no se guarda.
  assert.equal(await consultas.mensaje(segunda.consulta.id, "ai", "Hola", mas(4)), false);
});

test("responder_consulta registra lo que dijo el técnico y le dice al agente que siga hablando", async () => {
  const { agenda, consultas, body, otraHora } = await preparar();
  await consultas.enLinea(TODOS, AHORA);
  const r = await iniciarConfirmacion(agenda, consultas, body, AHORA, "Javi");
  assert.ok(r.ok);
  await consultas.responder(r.consulta.id, "contestar", mas(2));
  const largo = "x".repeat(300);
  const si = await registrarRespuestaTecnico(
    consultas,
    { consulta_id: r.consulta.id, puede: "true", comentario: largo },
    mas(5),
  );
  assert.equal(si.ok, true);
  assert.equal(si.estado, "aceptada");
  assert.match(aTexto(si.para_decir), /^Quedó registrado que va\./);
  const guardada = await consultas.consulta(r.consulta.id, mas(6));
  assert.equal(guardada?.respuesta, "x".repeat(200));

  await consultas.enLinea(TODOS, mas(10));
  const otra = await iniciarConfirmacion(agenda, consultas, otraHora, mas(10), "Javi");
  assert.ok(otra.ok);
  await consultas.responder(otra.consulta.id, "contestar", mas(11));
  const no = await registrarRespuestaTecnico(consultas, { consulta_id: otra.consulta.id }, mas(12));
  assert.equal(no.estado, "no_puede");
  assert.match(aTexto(no.para_decir), /^Quedó registrado que no puede\./);
  assert.equal(
    (await consultas.consulta(otra.consulta.id, mas(13)))?.respuesta,
    "No, a esa hora no puedo.",
  );

  const sin = await registrarRespuestaTecnico(consultas, { consulta_id: "TEL-99" }, mas(14));
  assert.equal(sin.ok, false);
  assert.match(aTexto(sin.error), /^No existe esa llamada\./);
  assert.match(aTexto(sin.para_decir), /Despídete/);
});
