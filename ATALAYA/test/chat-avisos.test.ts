// Los avisos de la salida controlada aparecen en el chat estilo WhatsApp de quien los recibe: el
// cliente en la conversación de su reclamo, la persona del equipo en la suya (con la ficha de la
// visita) y la constructora en la suya. Solo lo que cuenta como enviado, una sola vez; lo
// bloqueado, pausado o en cola manual no se publica.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Chats } from "../src/dominio/chat.ts";
import { conversacionDelAviso, publicarAviso } from "../src/dominio/chat-avisos.ts";
import { avisosDeRespuesta, type MensajeSaliente } from "../src/dominio/documentos.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import type { ProveedorSalida } from "../src/dominio/mensajeria.ts";
import { SalidaControlada, type AlEnviar } from "../src/dominio/salida.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import type { Almacen } from "../src/dominio/tipos.ts";
import { avisosAlChat, entornoChat } from "../src/transporte/chat-do.ts";
import { paginaChatCelular } from "../src/paginas/chat.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

const AL_CLIENTE: MensajeSaliente = {
  para: "cliente",
  canal: "sms",
  destino: "+56 9 8765 4321",
  asunto: "Reclamo 1001",
  texto: "Visita de inspección confirmada el lunes de 10:00 a 12:00.",
  adjuntos: [],
  reclamo_id: "REC-1001",
  aviso: "visita_confirmada",
  visita_id: "VIS-1",
};
const AL_SUBCONTRATISTA: MensajeSaliente = {
  para: "subcontratista",
  canal: "correo",
  destino: "rodrigo@aromos.example",
  asunto: "Orden VIS-1",
  texto: "Va adjunta la orden de trabajo VIS-1.",
  adjuntos: [{ nombre: "VIS-1.ics", tipo: "text/calendar", contenido: "BEGIN:VCALENDAR" }],
  reclamo_id: "REC-1001",
  tecnico_id: "rodrigo",
  visita_id: "VIS-1",
};

function entorno(almacen: Almacen) {
  return entornoChat(
    almacen,
    "Inmobiliaria Demo",
    () => Promise.resolve({ reclamos: [], visitas: [] }),
    () => Promise.resolve(),
  );
}

/** Una salida del demo (o en el modo que se pida) que publica en el chat. */
async function salidaConChat(modo: "demo" | "observacion" = "demo") {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  if (modo !== "demo")
    await gobernanza.cambiarModo("jefatura", { modo, motivo: "Semana 1" }, AHORA);
  const salida = new SalidaControlada(
    almacen,
    gobernanza,
    null,
    avisosAlChat(() => entorno(almacen)),
  );
  return { almacen, gobernanza, salida, chats: new Chats(almacen) };
}

test("a quién va cada aviso: cliente, subcontratista, técnico propio, jefatura y constructora", () => {
  const e = entorno(almacenEnMemoria());
  const de = (m: Partial<MensajeSaliente>) =>
    conversacionDelAviso({ ...AL_CLIENTE, ...m }, e.persona);
  assert.equal(de({}), "cliente:REC-1001");
  assert.equal(de({ para: "subcontratista", tecnico_id: "rodrigo" }), "subcontratista:rodrigo");
  assert.equal(de({ para: "subcontratista", tecnico_id: "jorge" }), "tecnico:jorge");
  assert.equal(de({ para: "jefatura", tecnico_id: "carolina" }), "tecnico:carolina");
  assert.equal(de({ para: "constructora" }), "constructora:general");
  // Sin chat en el demo: quedan solo en la bandeja.
  for (const para of ["ejecutivo", "vecino", "administracion", "guardia"] as const)
    assert.equal(de({ para }), null, para);
  assert.equal(de({ para: "subcontratista", tecnico_id: "nadie" }), null);
  assert.equal(de({ para: "cliente", reclamo_id: "" }), null);
});

test("en el demo, el aviso al cliente llega a su chat después de la bienvenida", async () => {
  const { salida, chats } = await salidaConChat();
  const enviado = await salida.enviarCon(AL_CLIENTE, { caso: "REC-1001" }, AHORA);
  assert.equal(enviado.estado, "enviado_demo");
  const c = await chats.conversacion("cliente:REC-1001");
  assert.ok(c);
  assert.equal(c.mensajes[0]?.de, "asistente");
  const aviso = c.mensajes.at(-1);
  assert.equal(aviso?.de, "postventa");
  assert.deepEqual(aviso.aviso, { id: enviado.id, asunto: "Reclamo 1001", canal: "sms" });
  assert.match(aviso.texto, /Visita de inspección confirmada/);
  // Al cliente no le llega la ficha del técnico.
  assert.equal(
    c.mensajes.some((m) => m.documento),
    false,
  );
  assert.match((await chats.lista())[0]?.ultimo ?? "", /^Reclamo 1001: Visita/);
});

test("al subcontratista le llega el aviso con la ficha de la visita, sin repetirla", async () => {
  const { almacen, salida, chats } = await salidaConChat();
  const enviado = await salida.enviarCon(AL_SUBCONTRATISTA, { caso: "REC-1001" }, AHORA);
  const c = await chats.conversacion("subcontratista:rodrigo");
  assert.ok(c);
  const nuevos = c.mensajes.filter((m) => m.de === "postventa");
  assert.equal(nuevos.length, 2);
  assert.equal(nuevos[0]?.aviso?.asunto, "Orden VIS-1");
  assert.equal(nuevos[1]?.documento?.visita_id, "VIS-1");
  assert.equal(nuevos[1].documento.imprimible, "/orden/VIS-1");

  // Publicar otra vez el mismo aviso (mismo id de la bandeja) no lo duplica ni repite la ficha.
  const otra = await publicarAviso(entorno(almacen), enviado, AHORA);
  assert.deepEqual(otra, { ok: true, valor: [] });
  assert.equal((await chats.conversacion("subcontratista:rodrigo"))?.mensajes.length, 3);
});

test("lo bloqueado o pausado no se publica en ningún chat", async () => {
  const obs = await salidaConChat("observacion");
  const r = await obs.salida.enviarCon(AL_CLIENTE, { caso: "REC-1001" }, AHORA);
  assert.equal(r.estado, "bloqueado_observacion");
  assert.deepEqual(await obs.chats.lista(), []);

  const pausa = await salidaConChat();
  await pausa.gobernanza.pausar(
    "jefatura",
    { alcance: "caso", id: "REC-1001", motivo: "Revisión" },
    AHORA,
  );
  const p = await pausa.salida.enviarCon(AL_CLIENTE, { caso: "REC-1001" }, AHORA);
  assert.equal(p.estado, "detenido_pausa");
  assert.deepEqual(await pausa.chats.lista(), []);
});

test("si publicar en el chat falla, la salida igual queda en la bandeja", async () => {
  const almacen = almacenEnMemoria();
  const falla: AlEnviar = () => Promise.reject(new Error("chat caído"));
  const salida = new SalidaControlada(almacen, new Gobernanza(almacen), null, falla);
  const r = await salida.enviarCon(AL_CLIENTE, { caso: "REC-1001" }, AHORA);
  assert.equal(r.estado, "enviado_demo");
  assert.equal((await salida.lista()).length, 1);
});

test("con proveedor, se publica una vez cuando sale, también después de un reintento", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  await gobernanza.cambiarModo(
    "jefatura",
    { modo: "piloto", edificios: ["Edificio A"], motivo: "Piloto" },
    AHORA,
  );
  await gobernanza.marcarTelefonia("jefatura", { verificada: true, motivo: "OK" }, AHORA);
  const respuestas = [
    { ok: false as const, error: "429", reintentable: true },
    { ok: true as const, id_proveedor: "SM1" },
  ];
  const proveedor: ProveedorSalida = {
    nombre: "twilio",
    canales: ["sms"],
    plantillaWhatsApp: () => null,
    enviar: () => Promise.resolve(respuestas.shift() ?? { ok: true, id_proveedor: "SM2" }),
  };
  const publicados: string[] = [];
  const salida = new SalidaControlada(almacen, gobernanza, proveedor, (m) => {
    publicados.push(m.id);
    return Promise.resolve();
  });
  const primero = await salida.enviarCon(AL_CLIENTE, { proyecto: "Edificio A" }, AHORA);
  assert.equal(primero.estado, "pendiente");
  assert.deepEqual(publicados, []);
  const despues = new Date(AHORA.getTime() + 3 * 60_000);
  const [salio] = await salida.procesarPendientes(despues);
  assert.equal(salio?.estado, "enviado");
  await salida.procesarPendientes(new Date(despues.getTime() + 60 * 60_000));
  assert.deepEqual(publicados, [primero.id]);
});

test("la visita agendada del demo llega al chat del cliente y la orden al del subcontratista", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  await agenda.registrarReclamo(
    {
      nombre_cliente: "Pedro",
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "depto 1204",
      categoria: "humedad",
      descripcion: "Mancha de humedad en el muro del baño",
      urgencia: "media",
      telefono_contacto: "987654321",
      datos_confirmados: true,
    },
    AHORA,
  );
  const r = await agenda.agendar("1001", "ana", desdeLocal(2026, 12, 21, 9).toISOString(), AHORA);
  const opciones = {
    inmobiliaria: "Inmobiliaria Demo",
    dominio: "postventa.example",
    destino: (id: string) => CATALOGO.equipo.find((t) => t.id === id)?.correo ?? "",
  };
  const respuesta = { ok: true, visita_id: r.visita.id };
  const avisos = avisosDeRespuesta(
    respuesta,
    await agenda.estado(AHORA),
    CATALOGO,
    opciones,
    AHORA,
  );
  const e = entornoChat(
    almacen,
    "Inmobiliaria Demo",
    () => agenda.estado(AHORA),
    () => Promise.resolve(),
  );
  const salida = new SalidaControlada(
    almacen,
    new Gobernanza(almacen),
    null,
    avisosAlChat(() => e),
  );
  for (const m of avisos) await salida.enviarCon(m, { caso: m.reclamo_id }, AHORA);

  const chats = new Chats(almacen);
  const cliente = await chats.conversacion("cliente:REC-1001");
  assert.match(cliente?.mensajes.at(-1)?.texto ?? "", /visita de inspección confirmada/);
  const ana = await chats.conversacion("subcontratista:ana");
  assert.ok(ana?.mensajes.at(-2)?.aviso?.asunto.startsWith(`Orden ${r.visita.id}`));
  assert.equal(ana?.mensajes.at(-1)?.documento?.visita_id, r.visita.id);
});

test("la página del chat muestra el asunto y el canal del aviso, con JS válido", () => {
  const html = paginaChatCelular("Inmobiliaria Demo", {
    conversacion: "cliente:REC-1001",
    dueno: "REC-1001",
    detalle: "Reclamo REC-1001",
    llamar: null,
  });
  assert.match(html, /Aviso automático/);
  assert.match(html, /\.burbuja \.asunto/);
  for (const s of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(s), "");
});
