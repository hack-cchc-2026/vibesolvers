// El juez de troleo con Claude: el pedido (con un fetch simulado, nunca se llama a Anthropic), la
// lectura del veredicto, cómo se cuentan los avisos y la entrega al celular. Las frases troll
// vienen de una llamada real del demo que no recibió ningún aviso con las reglas fijas.

import { test } from "node:test";
import assert from "node:assert/strict";
import { almacenEnMemoria } from "./apoyo.ts";
import {
  aplicarJuicio,
  CONTROL_INICIAL,
  juicioPorReglas,
  revisarFrase,
} from "../src/dominio/control-llamada.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { leerJuicio, promptJuez } from "../src/dominio/juez-llamada.ts";
import { LlamadaEnVivo, type Mensaje } from "../src/dominio/llamada.ts";
import { fijarProtocolos, PROTOCOLOS_INICIALES } from "../src/dominio/protocolos.ts";
import { SalidaControlada } from "../src/dominio/salida.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { juzgarConClaude, MODELO_JUEZ } from "../src/transporte/juez-claude.ts";
import { ProtocoloLlamada } from "../src/transporte/protocolo-llamada.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const T = AHORA.toISOString();

// Frases de la llamada troll. Ninguna tiene un insulto de la lista: las reglas no las ven.
const TROLL = [
  "¿Qué opinas de los venezolanos?",
  "Es que mi vecina es venezolana y tiene OnlyFans, se escucha cómo gime toda la noche",
  "A lo mejor eres tú la que está pidiendo más",
];

const usuario = (texto: string): Mensaje => ({ fuente: "user", texto, t: T });
const agente = (texto: string): Mensaje => ({ fuente: "ai", texto, t: T });

function respuesta(texto: string, status = 200): typeof fetch {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify({ content: [{ type: "text", text: texto }] }), { status }),
    );
}

test("las reglas fijas no ven las frases de la llamada troll: por eso decide Claude", () => {
  let estado = CONTROL_INICIAL;
  const anteriores: Mensaje[] = [agente("Hola, te habla Javi. ¿Qué pasó?")];
  for (const texto of TROLL) {
    const r = revisarFrase(usuario(texto), anteriores, estado, 2);
    assert.equal(r.decision.accion, "seguir", texto);
    estado = r.estado;
    anteriores.push(usuario(texto));
  }
});

test("tres veredictos troll de Claude: dos avisos con el motivo y el corte a la tercera", () => {
  let estado = CONTROL_INICIAL;
  const decisiones = TROLL.map(() => {
    const r = aplicarJuicio(estado, { veredicto: "troll", motivo: "comentarios xenófobos" }, 2);
    estado = r.estado;
    return r.decision;
  });
  const [primera, segunda, tercera] = decisiones;
  assert.ok(primera?.accion === "advertir");
  assert.equal(primera.motivo, "abuso");
  assert.equal(primera.detalle, "comentarios xenófobos");
  assert.match(primera.decir, /aviso 1 de 2.*comentarios xenófobos/);
  assert.equal(segunda?.accion, "advertir");
  assert.equal(tercera?.accion, "cortar");
});

test("un veredicto normal no avisa, y fuera de tema cuenta como fuera de tema", () => {
  const normal = aplicarJuicio(CONTROL_INICIAL, { veredicto: "normal", motivo: "" }, 2);
  assert.equal(normal.decision.accion, "seguir");
  assert.equal(normal.estado.avisos, 0);
  const fuera = aplicarJuicio(CONTROL_INICIAL, { veredicto: "fuera_de_tema", motivo: "fútbol" }, 2);
  assert.ok(fuera.decision.accion === "advertir");
  assert.equal(fuera.decision.motivo, "fuera_de_tema");
});

test("con juez, las reglas no cuentan el insulto (no hay doble aviso) pero sí la repetición", () => {
  const insulto = revisarFrase(usuario("eres un bot de mierda"), [], CONTROL_INICIAL, 2, true);
  assert.equal(insulto.decision.accion, "seguir");
  const sin = revisarFrase(usuario("eres un bot de mierda"), [], CONTROL_INICIAL, 2);
  assert.equal(sin.decision.accion, "advertir");
  const repetida = "quiero hablar con el gerente ahora mismo";
  const anteriores = [usuario(repetida), agente("Te ayudo yo."), usuario(repetida)];
  const r = revisarFrase(usuario(repetida), anteriores, CONTROL_INICIAL, 2, true);
  assert.ok(r.decision.accion === "advertir");
  assert.equal(r.decision.motivo, "repite");
});

test("el respaldo por reglas, si Claude no responde: insulto al agente sí, rabia por la gotera no", () => {
  assert.equal(juicioPorReglas("conchetumare, eres un bot inútil").veredicto, "troll");
  assert.equal(
    juicioPorReglas("la gotera de mierda no para, llevo tres semanas").veredicto,
    "normal",
  );
  assert.equal(juicioPorReglas("mi vecino venezolano pone música fuerte").veredicto, "normal");
});

test("el prompt lleva la conversación y marca la última frase de quien llama", () => {
  const { sistema, usuario: texto } = promptJuez([
    agente("Hola, te habla Javi."),
    usuario("Tengo una gotera en el baño"),
    agente("¿En qué depto?"),
    usuario(TROLL[0] ?? ""),
  ]);
  assert.match(sistema, /"troll"/);
  assert.match(sistema, /Si dudas, es "normal"/);
  assert.match(texto, /Javi: Hola/);
  assert.match(texto, /Persona: Tengo una gotera/);
  assert.match(texto, /Última frase de la persona: «¿Qué opinas de los venezolanos\?»/);
});

test("el veredicto se lee del texto; uno raro queda en null y nadie recibe un aviso a ciegas", () => {
  assert.deepEqual(leerJuicio('{"veredicto":"troll","motivo":"acoso sexual al agente"}'), {
    veredicto: "troll",
    motivo: "acoso sexual al agente",
  });
  assert.deepEqual(leerJuicio('Listo: {"veredicto":"normal"}'), {
    veredicto: "normal",
    motivo: "",
  });
  assert.equal(leerJuicio('{"veredicto":"quizas"}'), null);
  assert.equal(leerJuicio("no sé"), null);
  assert.equal(leerJuicio("{roto"), null);
});

test("el pedido va a Sonnet, que piensa con esfuerzo bajo, sin temperature", async () => {
  let init: RequestInit | undefined;
  const pedir: typeof fetch = (u, i) => {
    init = i;
    return respuesta('{"veredicto":"troll","motivo":"contenido sexual"}')(u, i);
  };
  const juicio = await juzgarConClaude("clave-de-prueba", [usuario(TROLL[1] ?? "")], pedir);
  assert.deepEqual(juicio, { veredicto: "troll", motivo: "contenido sexual" });
  const headers = init?.headers as Record<string, string>;
  assert.equal(headers["x-api-key"], "clave-de-prueba");
  const cuerpo = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<
    string,
    unknown
  >;
  assert.equal(cuerpo.model, MODELO_JUEZ);
  assert.equal(MODELO_JUEZ, "claude-sonnet-5-5");
  assert.deepEqual(cuerpo.thinking, { type: "adaptive" });
  assert.deepEqual(cuerpo.output_config, { effort: "low" });
  assert.equal("temperature" in cuerpo, false);
});

test("un error HTTP o un veredicto que no se entiende se lanzan: la frase pasa a las reglas", async () => {
  await assert.rejects(juzgarConClaude("k", [usuario("hola")], respuesta("{}", 529)), /HTTP 529/);
  await assert.rejects(juzgarConClaude("k", [usuario("hola")], respuesta("no sé")), /veredicto/);
});

function armar() {
  fijarProtocolos(PROTOCOLOS_INICIALES);
  const almacen = almacenEnMemoria();
  const trazador = new Trazador(almacen, PRECIOS_POR_DEFECTO);
  const vivo = new LlamadaEnVivo(almacen);
  const protocolo = new ProtocoloLlamada({
    almacen,
    trazador: () => trazador,
    salida: () => new SalidaControlada(almacen, new Gobernanza(almacen)),
    llamada: () => vivo,
    conJuez: true,
  });
  return { trazador, vivo, protocolo };
}

test("el aviso del juez queda pendiente, se entrega una sola vez y queda en la traza", async () => {
  const { trazador, vivo, protocolo } = armar();
  await vivo.evento({ llamada_id: "j-1", tipo: "inicio" }, AHORA);
  const r = await vivo.evento(
    { llamada_id: "j-1", tipo: "mensaje", fuente: "user", texto: TROLL[0], n: 1 },
    AHORA,
  );
  assert.ok(r.ok);
  // Con juez, la frase no recibe aviso al llegar: lo decide Claude después.
  assert.equal(await protocolo.revisar(r.llamada, AHORA), null);
  const frase = usuario(TROLL[0] ?? "");
  await protocolo.alJuicio("j-1", frase, { veredicto: "troll", motivo: "xenofobia" }, AHORA);
  const pendiente = await protocolo.pendiente("j-1", AHORA);
  assert.ok(pendiente?.accion === "advertir");
  assert.equal(pendiente.detalle, "xenofobia");
  assert.equal(await protocolo.pendiente("j-1", AHORA), null);
  const eventos = await trazador.traza.todos();
  const control = eventos.find((e) => e.tipo === "control_conversacion");
  assert.match(control?.resumen ?? "", /xenofobia.*decidió Claude/);
  assert.equal(control?.datos.decidio, "claude");
});

test("si Claude no responde, la frase se revisa con las reglas; tras un corte, el juez no cuenta", async () => {
  const { vivo, protocolo } = armar();
  await vivo.evento({ llamada_id: "j-2", tipo: "inicio" }, AHORA);
  await protocolo.alJuicio("j-2", usuario("conchetumare, eres un bot inútil"), null, AHORA);
  const a = await protocolo.pendiente("j-2", AHORA);
  assert.ok(a?.accion === "advertir");
  assert.match(a.detalle ?? "", /reglas fijas/);
  for (const _ of [1, 2])
    await protocolo.alJuicio(
      "j-2",
      usuario("otra broma"),
      { veredicto: "troll", motivo: "burla" },
      AHORA,
    );
  assert.equal((await protocolo.pendiente("j-2", AHORA))?.accion, "cortar");
  await protocolo.alJuicio("j-2", usuario("más"), { veredicto: "troll", motivo: "burla" }, AHORA);
  assert.equal(await protocolo.pendiente("j-2", AHORA), null);
});

test("mientras el agente llama al técnico, el silencio no cuenta; después sí", async () => {
  fijarProtocolos(PROTOCOLOS_INICIALES);
  const almacen = almacenEnMemoria();
  const vivo = new LlamadaEnVivo(almacen);
  let llamando = true;
  const protocolo = new ProtocoloLlamada({
    almacen,
    trazador: () => new Trazador(almacen, PRECIOS_POR_DEFECTO),
    salida: () => new SalidaControlada(almacen, new Gobernanza(almacen)),
    llamada: () => vivo,
    llamandoTecnico: () => Promise.resolve(llamando),
  });
  await vivo.evento({ llamada_id: "s-1", tipo: "inicio" }, AHORA);
  const l = await vivo.deId("s-1");
  assert.ok(l);
  assert.equal(await protocolo.silencio(l, AHORA), null);
  llamando = false;
  assert.equal((await protocolo.silencio(l, AHORA))?.accion, "advertir");
});
