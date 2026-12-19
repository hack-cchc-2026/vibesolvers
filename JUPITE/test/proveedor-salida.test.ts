// El proveedor de mensajería (Twilio) detrás de la salida controlada: solo en piloto, con el
// edificio habilitado, sin pausa y con la telefonía verificada sale de verdad; nada más llama al
// proveedor. Con un fetch simulado: nunca se llama a Twilio de verdad. También la firma del
// webhook entrante y lo que pasa con un SMS o WhatsApp que llega (al chat o como tarea).

import { test } from "node:test";
import assert from "node:assert/strict";
import { Chats } from "../src/dominio/chat.ts";
import type { EntornoChat } from "../src/dominio/chat-flujo.ts";
import { LIMITES_POR_DEFECTO } from "../src/dominio/chat-limites.ts";
import type { MensajeSaliente } from "../src/dominio/documentos.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { requisitoMensajeria, rutaDeEnvio } from "../src/dominio/mensajeria.ts";
import {
  leerEntrante,
  recibirEntrante,
  type EntornoEntrante,
} from "../src/dominio/mensajeria-entrante.ts";
import { evaluarRequisitos } from "../src/dominio/requisitos.ts";
import {
  anotarEntranteWhatsApp,
  cuentaComoEnviado,
  SalidaControlada,
} from "../src/dominio/salida.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import type { Almacen } from "../src/dominio/tipos.ts";
import { rutasMensajeria } from "../src/transporte/mensajeria-rutas.ts";
import { paginaGobernanza } from "../src/paginas/gobernanza.ts";
import { accionGobernanza, vistaGobernanza } from "../src/transporte/operacion.ts";
import {
  configTwilio,
  firmaTwilio,
  firmaTwilioValida,
  proveedorTwilio,
  type ConfigTwilio,
} from "../src/transporte/twilio.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const minutos = (n: number) => new Date(AHORA.getTime() + n * 60_000);
const PLANTILLA = `HX${"a".repeat(32)}`;
const SID = `AC${"1".repeat(32)}`;

const CONFIG: ConfigTwilio = {
  sid: SID,
  token: "token-de-prueba",
  smsFrom: "+15005550006",
  servicio: null,
  whatsappFrom: "+14155238886",
  plantillas: { visita_confirmada: PLANTILLA },
};

const SMS: MensajeSaliente = {
  para: "cliente",
  canal: "sms",
  destino: "+56 9 8765 4321",
  asunto: "Reclamo 1001",
  texto: "Visita confirmada el lunes de 10:00 a 12:00.",
  adjuntos: [],
  reclamo_id: "REC-1001",
  aviso: "visita_confirmada",
};
const WHATSAPP: MensajeSaliente = { ...SMS, canal: "whatsapp" };
const CTX = { caso: "REC-1001", proyecto: "Edificio A" };

interface Llamada {
  url: string;
  init: RequestInit;
  cuerpo: URLSearchParams;
}

/** Un fetch simulado: responde lo que se le pida en orden (por defecto, 201 con un SID). */
function fetchFalso(respuestas: (Response | Error)[] = []) {
  const llamadas: Llamada[] = [];
  const f = ((url: string, init: RequestInit = {}) => {
    llamadas.push({ url, init, cuerpo: new URLSearchParams(init.body as string) });
    const r =
      respuestas.shift() ??
      new Response(JSON.stringify({ sid: `SM${String(llamadas.length)}` }), { status: 201 });
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  }) as typeof fetch;
  return { f, llamadas };
}

function respuesta(status: number, datos: Record<string, unknown>): Response {
  return new Response(JSON.stringify(datos), { status });
}

/** Una salida con la gobernanza en piloto (Edificio A) y la telefonía verificada. */
async function enPiloto(config: ConfigTwilio = CONFIG, respuestas: (Response | Error)[] = []) {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  await gobernanza.cambiarModo(
    "jefatura",
    { modo: "piloto", edificios: ["Edificio A"], motivo: "Piloto" },
    AHORA,
  );
  await gobernanza.marcarTelefonia(
    "jefatura",
    { verificada: true, motivo: "Prueba interna OK" },
    AHORA,
  );
  const fetcher = fetchFalso(respuestas);
  const salida = new SalidaControlada(almacen, gobernanza, proveedorTwilio(config, fetcher.f));
  return { almacen, gobernanza, salida, llamadas: fetcher.llamadas };
}

test("la configuración: sin cuenta, token o remitente no hay proveedor", () => {
  assert.equal(configTwilio({}), null);
  assert.equal(configTwilio({ TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: "t" }), null);
  const c = configTwilio({
    TWILIO_ACCOUNT_SID: SID,
    TWILIO_AUTH_TOKEN: "t",
    TWILIO_MESSAGING_SERVICE_SID: "MG123",
    TWILIO_WHATSAPP_PLANTILLAS: `{"visita_confirmada":"${PLANTILLA}","malo":"no-es-un-sid"}`,
  });
  assert.ok(c);
  assert.deepEqual(c.plantillas, { visita_confirmada: PLANTILLA });
  assert.deepEqual(proveedorTwilio(c).canales, ["sms"]);
  // Un JSON roto en las plantillas no rompe nada: queda sin plantillas.
  const roto = configTwilio({
    TWILIO_ACCOUNT_SID: SID,
    TWILIO_AUTH_TOKEN: "t",
    TWILIO_WHATSAPP_FROM: "+14155238886",
    TWILIO_WHATSAPP_PLANTILLAS: "{no es json",
  });
  assert.deepEqual(roto?.plantillas, {});
  assert.deepEqual(proveedorTwilio(roto).canales, ["whatsapp"]);
});

test("en piloto y con todo autorizado, el SMS sale de verdad: cuerpo y autenticación correctos", async () => {
  const { salida, llamadas } = await enPiloto();
  const m = await salida.enviarCon(SMS, CTX, AHORA);
  assert.equal(m.estado, "enviado");
  assert.equal(m.via, "twilio");
  assert.equal(m.id_proveedor, "SM1");
  assert.equal(m.canal_usado, "sms");
  assert.ok(cuentaComoEnviado(m.estado));
  assert.equal(llamadas.length, 1);
  const [llamada] = llamadas;
  assert.ok(llamada);
  assert.equal(llamada.url, `https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`);
  assert.equal(llamada.init.method, "POST");
  const headers = llamada.init.headers as Record<string, string>;
  assert.equal(headers.authorization, `Basic ${btoa(`${SID}:token-de-prueba`)}`);
  assert.equal(headers["content-type"], "application/x-www-form-urlencoded");
  assert.equal(llamada.cuerpo.get("To"), "+56987654321");
  assert.equal(llamada.cuerpo.get("From"), "+15005550006");
  assert.equal(llamada.cuerpo.get("Body"), SMS.texto);
  assert.equal(llamada.cuerpo.get("ContentSid"), null);
  // Queda en la bandeja tal cual: lo que se ve en /gobernanza y /api/bandeja.
  const [enBandeja] = await salida.lista();
  assert.equal(enBandeja?.estado, "enviado");
  assert.equal(enBandeja.id_proveedor, "SM1");
});

test("con Messaging Service, el SMS va con MessagingServiceSid y sin From", async () => {
  const { salida, llamadas } = await enPiloto({ ...CONFIG, smsFrom: null, servicio: "MG999" });
  assert.equal((await salida.enviarCon(SMS, CTX, AHORA)).estado, "enviado");
  assert.equal(llamadas[0]?.cuerpo.get("MessagingServiceSid"), "MG999");
  assert.equal(llamadas[0].cuerpo.has("From"), false);
});

test("WhatsApp iniciado por la empresa usa la plantilla aprobada (ContentSid y ContentVariables)", async () => {
  const { salida, llamadas } = await enPiloto();
  const m = await salida.enviarCon(WHATSAPP, CTX, AHORA);
  assert.equal(m.estado, "enviado");
  assert.equal(m.canal_usado, "whatsapp");
  const c = llamadas[0]?.cuerpo;
  assert.equal(c?.get("To"), "whatsapp:+56987654321");
  assert.equal(c.get("From"), "whatsapp:+14155238886");
  assert.equal(c.get("ContentSid"), PLANTILLA);
  assert.deepEqual(JSON.parse(c.get("ContentVariables") ?? ""), { "1": WHATSAPP.texto });
  assert.equal(c.has("Body"), false);
});

test("dentro de la ventana de 24 h (la persona escribió) WhatsApp va con texto libre", async () => {
  const { almacen, salida, llamadas } = await enPiloto();
  await anotarEntranteWhatsApp(almacen, "+56987654321", minutos(-60));
  const m = await salida.enviarCon({ ...WHATSAPP, aviso: "sin_plantilla" }, CTX, AHORA);
  assert.equal(m.estado, "enviado");
  assert.equal(llamadas[0]?.cuerpo.get("Body"), WHATSAPP.texto);
  assert.equal(llamadas[0].cuerpo.has("ContentSid"), false);
  // Pasadas las 24 horas, la ventana se cierra y vuelve a necesitar plantilla (o SMS).
  const despues = await salida.enviarCon(
    { ...WHATSAPP, aviso: "sin_plantilla" },
    CTX,
    minutos(25 * 60),
  );
  assert.equal(despues.canal_usado, "sms");
});

test("WhatsApp sin plantilla para ese aviso cae a SMS; sin SMS, a la cola manual con el motivo", async () => {
  const { salida, llamadas } = await enPiloto();
  const m = await salida.enviarCon({ ...WHATSAPP, aviso: "contacto_preventivo" }, CTX, AHORA);
  assert.equal(m.estado, "enviado");
  assert.equal(m.canal_usado, "sms");
  assert.match(m.motivo, /Sin plantilla aprobada de WhatsApp para «contacto_preventivo»/);
  assert.equal(llamadas[0]?.cuerpo.get("To"), "+56987654321");
  assert.equal(llamadas[0].cuerpo.get("From"), "+15005550006");

  const soloWhatsApp = await enPiloto({ ...CONFIG, smsFrom: null });
  const manual = await soloWhatsApp.salida.enviarCon(
    { ...WHATSAPP, aviso: "contacto_preventivo" },
    CTX,
    AHORA,
  );
  assert.equal(manual.estado, "cola_manual");
  assert.match(manual.motivo, /sin SMS configurado/);
  assert.equal(soloWhatsApp.llamadas.length, 0);
  assert.equal(cuentaComoEnviado(manual.estado), false);
});

test("una falla reintentable queda pendiente y se reintenta hasta 2 veces; después, cola manual", async () => {
  const caido = () => respuesta(503, { code: 20500, message: "Service Unavailable" });
  const { salida, llamadas } = await enPiloto(CONFIG, [caido(), caido(), caido()]);
  const m = await salida.enviarCon(SMS, CTX, AHORA);
  assert.equal(m.estado, "pendiente");
  assert.equal(m.reintentos, 1);
  assert.equal(m.programado, minutos(2).toISOString());
  assert.match(m.motivo, /HTTP 503, código 20500: Service Unavailable.*Reintento 1 de 2/);
  assert.equal(cuentaComoEnviado(m.estado), false);
  // La alarma del Durable Object se programa con el próximo pendiente.
  assert.deepEqual(await salida.proximaPendiente(AHORA), minutos(2));
  // Antes de la hora no se reintenta.
  assert.equal((await salida.procesarPendientes(minutos(1))).length, 0);
  const [segundo] = await salida.procesarPendientes(minutos(3));
  assert.equal(segundo?.estado, "pendiente");
  assert.equal(segundo.reintentos, 2);
  const [tercero] = await salida.procesarPendientes(minutos(20));
  assert.equal(tercero?.estado, "cola_manual");
  assert.match(tercero.motivo, /después de 2 reintentos/);
  assert.equal(llamadas.length, 3);
  assert.equal(await salida.proximaPendiente(minutos(20)), null);
});

test("un reintento que funciona queda enviado; un error de red también se reintenta", async () => {
  const { salida, llamadas } = await enPiloto(CONFIG, [new TypeError("fetch failed")]);
  const m = await salida.enviarCon(SMS, CTX, AHORA);
  assert.equal(m.estado, "pendiente");
  assert.match(m.motivo, /sin respuesta/);
  const [listo] = await salida.procesarPendientes(minutos(3));
  assert.equal(listo?.estado, "enviado");
  assert.equal(listo.id_proveedor, "SM2");
  assert.equal(llamadas.length, 2);
});

test("una falla no reintentable va directo a la cola manual con el error del proveedor", async () => {
  const { salida, llamadas } = await enPiloto(CONFIG, [
    respuesta(400, { code: 21211, message: "Invalid 'To' Phone Number" }),
  ]);
  const m = await salida.enviarCon(SMS, CTX, AHORA);
  assert.equal(m.estado, "cola_manual");
  assert.match(m.motivo, /código 21211: Invalid 'To' Phone Number/);
  assert.equal(m.programado, null);
  assert.equal(m.via, "ninguna");
  assert.equal(llamadas.length, 1);
  assert.equal(await salida.proximaPendiente(AHORA), null);
});

test("demo, observación, pausa, fuera de piloto, sin telefonía o correo: nunca se llama al proveedor", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  const { f, llamadas } = fetchFalso();
  const salida = new SalidaControlada(almacen, gobernanza, proveedorTwilio(CONFIG, f));
  const estado = async (m: MensajeSaliente = SMS, ctx = CTX) =>
    (await salida.enviarCon(m, ctx, AHORA)).estado;

  assert.equal(await estado(), "enviado_demo");
  await gobernanza.cambiarModo("jefatura", { modo: "observacion", motivo: "Semana 1" }, AHORA);
  assert.equal(await estado(), "bloqueado_observacion");
  await gobernanza.cambiarModo(
    "jefatura",
    { modo: "piloto", edificios: ["Edificio A"], motivo: "Piloto" },
    AHORA,
  );
  // Sin telefonía verificada, aunque haya proveedor.
  assert.equal(await estado(), "cola_manual");
  await gobernanza.marcarTelefonia("jefatura", { verificada: true, motivo: "OK" }, AHORA);
  assert.equal(await estado(SMS, { caso: "REC-1001", proyecto: "Edificio B" }), "fuera_de_piloto");
  // El correo todavía no tiene proveedor.
  const correo = await salida.enviarCon(
    { ...SMS, canal: "correo", destino: "a@b.example" },
    CTX,
    AHORA,
  );
  assert.equal(correo.estado, "cola_manual");
  assert.match(correo.motivo, /Sin proveedor de correo/);
  // Pausa global: ni lo inmediato ni lo programado sale.
  await gobernanza.pausar("jefatura", { alcance: "global", motivo: "Revisión" }, AHORA);
  assert.equal(await estado(), "detenido_pausa");
  await salida.programar(SMS, CTX, minutos(5), AHORA);
  assert.equal((await salida.procesarPendientes(minutos(10))).length, 0);
  assert.equal(llamadas.length, 0);
  // Al reanudar, el pendiente se revalida y recién ahí sale.
  await gobernanza.reanudar("jefatura", { alcance: "global", motivo: "Listo" }, AHORA);
  const [salio] = await salida.procesarPendientes(minutos(11));
  assert.equal(salio?.estado, "enviado");
  assert.equal(llamadas.length, 1);
});

test("sin proveedor configurado, el piloto sigue a la cola manual como antes", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  await gobernanza.cambiarModo(
    "jefatura",
    { modo: "piloto", edificios: ["Edificio A"], motivo: "P" },
    AHORA,
  );
  await gobernanza.marcarTelefonia("jefatura", { verificada: true, motivo: "OK" }, AHORA);
  const m = await new SalidaControlada(almacen, gobernanza).enviarCon(SMS, CTX, AHORA);
  assert.equal(m.estado, "cola_manual");
  assert.match(m.motivo, /No hay adaptador de proveedor conectado/);
  assert.equal(rutaDeEnvio(SMS, null, false).ok, false);
});

test("la prueba con un destinatario interno y la telefonía verificada, desde /api/gobernanza", async () => {
  const almacen = almacenEnMemoria();
  const { f, llamadas } = fetchFalso();
  const proveedor = proveedorTwilio(CONFIG, f);
  const accion = (actor: string, body: Record<string, unknown>) =>
    accionGobernanza(almacen, actor, body, AHORA, proveedor);
  const prueba = {
    accion: "probar_proveedor",
    canal: "sms",
    destino: "9 8765 4321",
    motivo: "Prueba",
  };
  // En demo nada sale, ni siquiera la prueba.
  const enDemo = await accion("jefatura", prueba);
  assert.equal(enDemo.ok, false);
  await accion("jefatura", { accion: "cambiar_modo", modo: "observacion", motivo: "Semana 1" });
  assert.equal((await accion("ejecutivo", prueba)).ok, false);
  const r = await accion("jefatura", prueba);
  assert.equal(r.ok, true);
  assert.equal((r as { prueba?: { estado: string } }).prueba?.estado, "enviado");
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0]?.cuerpo.get("To"), "+56987654321");
  // Queda en el registro de cambios sin el teléfono completo.
  const g = await new Gobernanza(almacen).estado();
  const registro = g.cambios.at(-1);
  assert.equal(registro?.accion, "probar_proveedor");
  assert.doesNotMatch(registro.detalle, /8765/);
  assert.match(registro.detalle, /4321/);
  // Solo la jefatura, con motivo, marca la telefonía verificada.
  assert.equal(
    (await accion("ejecutivo", { accion: "verificar_telefonia", verificada: true, motivo: "x" }))
      .ok,
    false,
  );
  await accion("jefatura", { accion: "verificar_telefonia", verificada: true, motivo: "Llegó" });
  assert.equal((await new Gobernanza(almacen).estado()).telefonia_verificada, true);
});

test("/gobernanza muestra el proveedor, la prueba interna y el estado «enviado» con su id", async () => {
  const { almacen, salida } = await enPiloto();
  await salida.enviarCon(SMS, CTX, AHORA);
  await salida.enviarCon({ ...WHATSAPP, aviso: "contacto_preventivo" }, CTX, AHORA);
  const proveedor = proveedorTwilio(CONFIG, fetchFalso().f);
  const html = paginaGobernanza("Inmo", await vistaGobernanza(almacen, AHORA, proveedor));
  for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
  for (const texto of [
    "Mensajería (SMS y WhatsApp)",
    "configurado para sms y whatsapp",
    'data-accion="probar_proveedor"',
    'data-accion="verificar_telefonia"',
    '<span class="chip ok">enviado</span>',
    "<code>SM1</code>",
    "salió por sms",
  ])
    assert.ok(html.includes(texto), texto);
  // Sin proveedor: lo dice y no ofrece la prueba.
  const sin = paginaGobernanza("Inmo", await vistaGobernanza(almacen, AHORA));
  assert.ok(sin.includes("sin proveedor"));
  assert.ok(!sin.includes('data-accion="probar_proveedor"'));
});

test("el requisito del proveedor: cumplido solo con proveedor y telefonía verificada", () => {
  const twilio = { nombre: "twilio" as const, canales: ["sms", "whatsapp"] as const };
  assert.equal(requisitoMensajeria({ telefonia_verificada: true }, null).estado, "bloqueado");
  assert.equal(requisitoMensajeria({ telefonia_verificada: false }, twilio).estado, "pendiente");
  assert.equal(requisitoMensajeria({ telefonia_verificada: true }, twilio).estado, "cumplido");
  const gobernanza = { modo: "piloto" as const, telefonia_verificada: true, pausas: [] };
  const lista = evaluarRequisitos({ gobernanza, importado: {}, mensajeria: twilio });
  assert.equal(lista.find((r) => r.id === "proveedor_mensajeria")?.estado, "cumplido");
  // Sin pasar el proveedor (como antes), queda bloqueado.
  const sin = evaluarRequisitos({ gobernanza, importado: {} });
  assert.equal(sin.find((r) => r.id === "proveedor_mensajeria")?.estado, "bloqueado");
});

test("la firma de Twilio: el ejemplo de la documentación, y lo alterado no vale", async () => {
  const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
  const parametros: [string, string][] = [
    ["Digits", "1234"],
    ["To", "+18005551212"],
    ["From", "+12349013030"],
    ["Caller", "+12349013030"],
    ["CallSid", "CA1234567890ABCDE"],
  ];
  assert.equal(await firmaTwilio(url, parametros, "12345"), "0/KCTR6DLpKmkAf8muzZqo1nDgQ=");
  assert.ok(await firmaTwilioValida("0/KCTR6DLpKmkAf8muzZqo1nDgQ=", url, parametros, "12345"));
  const alterados: [string, string][] = parametros.map(([k, v]) =>
    k === "Digits" ? [k, "9999"] : [k, v],
  );
  assert.equal(
    await firmaTwilioValida("0/KCTR6DLpKmkAf8muzZqo1nDgQ=", url, alterados, "12345"),
    false,
  );
  assert.equal(
    await firmaTwilioValida("0/KCTR6DLpKmkAf8muzZqo1nDgQ=", url, parametros, "otro"),
    false,
  );
  assert.equal(await firmaTwilioValida(null, url, parametros, "12345"), false);
});

const URL_WEBHOOK = "https://postventa.example/webhooks/twilio";

async function pedido(parametros: Record<string, string>, firma: string | null): Promise<Request> {
  const cuerpo = new URLSearchParams(parametros);
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (firma !== null) headers["x-twilio-signature"] = firma;
  return Promise.resolve(
    new Request(URL_WEBHOOK, { method: "POST", headers, body: cuerpo.toString() }),
  );
}

test("el webhook /webhooks/twilio: firma válida → TwiML vacío; inválida o sin token → 403", async () => {
  const parametros = { From: "+56987654321", Body: "Hola", MessageSid: "SM100", NumMedia: "0" };
  const firma = await firmaTwilio(URL_WEBHOOK, Object.entries(parametros), "token-de-prueba");
  const recibidos: unknown[] = [];
  const agenda = {
    mensajeEntrante: (m: unknown) => {
      recibidos.push(m);
      return Promise.resolve({ resultado: "repetido" as const });
    },
  };
  const env = { TWILIO_AUTH_TOKEN: "token-de-prueba" };
  const ok = await rutasMensajeria(
    await pedido(parametros, firma),
    new URL(URL_WEBHOOK),
    env,
    agenda,
    () => undefined,
  );
  assert.equal(ok?.status, 200);
  assert.match(await ok.text(), /<Response\/>/);
  assert.equal(recibidos.length, 1);
  assert.deepEqual(recibidos[0], {
    de: "+56987654321",
    canal: "sms",
    texto: "Hola",
    id: "SM100",
    medios: 0,
  });

  const mala = await rutasMensajeria(
    await pedido(parametros, "firma-falsa"),
    new URL(URL_WEBHOOK),
    env,
    agenda,
    () => undefined,
  );
  assert.equal(mala?.status, 403);
  const sinFirma = await rutasMensajeria(
    await pedido(parametros, null),
    new URL(URL_WEBHOOK),
    env,
    agenda,
    () => undefined,
  );
  assert.equal(sinFirma?.status, 403);
  const sinToken = await rutasMensajeria(
    await pedido(parametros, firma),
    new URL(URL_WEBHOOK),
    {},
    agenda,
    () => undefined,
  );
  assert.equal(sinToken?.status, 403);
  assert.equal(recibidos.length, 1);
  // Otra ruta no es del webhook.
  assert.equal(
    await rutasMensajeria(
      await pedido(parametros, firma),
      new URL("https://postventa.example/otra"),
      env,
      agenda,
      () => undefined,
    ),
    null,
  );
});

/** El chat de verdad (Chats en el mismo almacén) con un reclamo cuyo teléfono es el del cliente. */
function entornoEntrante(almacen: Almacen): EntornoEntrante {
  const chat: EntornoChat = {
    chats: new Chats(almacen),
    inmobiliaria: "Inmobiliaria de Prueba",
    reclamo: (id) =>
      Promise.resolve(
        id === "REC-1001"
          ? { id, categoria: "humedad", descripcion: "Mancha de humedad en el dormitorio" }
          : null,
      ),
    persona: () => null,
    trazar: () => Promise.resolve(),
    limites: () => Promise.resolve(LIMITES_POR_DEFECTO),
  };
  return {
    almacen,
    chat,
    reclamos: () => Promise.resolve([{ id: "REC-1001", telefono_contacto: "+56 9 8765 4321" }]),
  };
}

test("un WhatsApp que calza con un reclamo entra al chat del cliente como mensaje de la persona", async () => {
  const almacen = almacenEnMemoria();
  const e = entornoEntrante(almacen);
  const params = new URLSearchParams({
    From: "whatsapp:+56987654321",
    Body: "Sigue goteando en el dormitorio",
    MessageSid: "SM200",
    NumMedia: "1",
  });
  const entrante = leerEntrante(params);
  assert.ok(entrante);
  assert.equal(entrante.canal, "whatsapp");
  const r = await recibirEntrante(e, entrante, AHORA);
  assert.deepEqual(r, {
    resultado: "chat",
    conversacion: "cliente:REC-1001",
    reclamo_id: "REC-1001",
  });
  const c = await e.chat.chats.conversacion("cliente:REC-1001");
  const dePersona = c?.mensajes.filter((m) => m.de === "persona") ?? [];
  assert.equal(dePersona.length, 1);
  assert.match(
    dePersona[0]?.texto ?? "",
    /^Sigue goteando en el dormitorio \(Mandó 1 archivo por WhatsApp/,
  );
  // Un reenvío del mismo mensaje (mismo MessageSid) no se registra dos veces.
  assert.deepEqual(await recibirEntrante(e, entrante, AHORA), { resultado: "repetido" });
  assert.equal(
    (await e.chat.chats.conversacion("cliente:REC-1001"))?.mensajes.filter(
      (m) => m.de === "persona",
    ).length,
    1,
  );
  // Abrió la ventana de 24 h de WhatsApp para ese teléfono, y no quedó ninguna tarea.
  const ventana = await almacen.get<Record<string, string>>("whatsapp_ventana");
  assert.equal(ventana?.["+56987654321"], AHORA.toISOString());
  assert.equal((await new Tareas(almacen).lista()).length, 0);
});

test("un mensaje sobre el tope del chat no se pierde: queda como tarea del ejecutivo", async () => {
  const almacen = almacenEnMemoria();
  const e = entornoEntrante(almacen);
  const largo = "a".repeat(LIMITES_POR_DEFECTO.largo_max + 10);
  const r = await recibirEntrante(
    e,
    { de: "+56987654321", canal: "sms", texto: largo, id: "SM300", medios: 0 },
    AHORA,
  );
  assert.equal(r.resultado, "tarea");
  const [tarea] = await new Tareas(almacen).lista();
  assert.equal(tarea?.tipo, "mensaje_entrante");
  assert.equal(tarea.datos.reclamo_id, "REC-1001");
});

test("un SMS que no calza con ningún reclamo queda como tarea del ejecutivo, sin crear reclamos", async () => {
  const almacen = almacenEnMemoria();
  const e = entornoEntrante(almacen);
  const sms = {
    de: "+56911112222",
    canal: "sms" as const,
    texto: "Hola, ¿me pueden llamar?",
    medios: 0,
  };
  const r = await recibirEntrante(e, { ...sms, id: "SM400" }, AHORA);
  assert.equal(r.resultado, "tarea");
  const tareas = await new Tareas(almacen).lista();
  assert.equal(tareas.length, 1);
  assert.equal(tareas[0]?.responsable, "ejecutivo");
  assert.equal(tareas[0].datos.telefono, "+56 9 1111 2222");
  assert.match(tareas[0].siguiente_paso, /no calza con ningún reclamo.*no se creó ningún reclamo/);
  assert.doesNotMatch(tareas[0].siguiente_paso, /1111 2222/);
  // Ninguna conversación ni reclamo nuevo.
  assert.equal((await e.chat.chats.lista()).length, 0);
  assert.equal((await e.reclamos()).length, 1);
  // Otro mensaje del mismo número no duplica la tarea pendiente.
  await recibirEntrante(e, { ...sms, id: "SM401" }, AHORA);
  assert.equal((await new Tareas(almacen).lista()).length, 1);
});
