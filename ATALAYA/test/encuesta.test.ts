import { test } from "node:test";
import assert from "node:assert/strict";
import { Encuestas, eventoEncuesta, leerNota, registrarEncuesta } from "../src/dominio/encuesta.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { Traza } from "../src/dominio/traza.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const DONDE = { conversacion: "llamada-1", reclamo: "REC-1001" };

test("leerNota: solo enteros del 1 al 7, como número o texto", () => {
  assert.equal(leerNota(5), 5);
  assert.equal(leerNota("7"), 7);
  assert.equal(leerNota(" 1 "), 1);
  assert.equal(leerNota(6.0), 6);
  for (const malo of [0, 8, 4.5, "4,5", "siete", "", null, undefined, -1, Number.NaN])
    assert.equal(leerNota(malo), null, String(malo));
});

test("registrar_encuesta guarda la nota con su reclamo y responde qué decir", async () => {
  const encuestas = new Encuestas(almacenEnMemoria());
  const r = await registrarEncuesta(encuestas, { nota: 6, comentario: "rápido" }, AHORA, DONDE);
  assert.equal(r.ok, true);
  assert.equal(r.registrada, true);
  assert.equal(r.nota, 6);
  assert.equal(r.repetida, false);
  assert.match(aTexto(r.para_decir), /despídete/);
  const [e] = await encuestas.lista();
  assert.equal(e?.reclamo_id, "REC-1001");
  assert.equal(e.conversacion_id, "llamada-1");
  assert.equal(e.canal, "voz");
  assert.equal(e.comentario, "rápido");
});

test("registrar_encuesta es idempotente: repetirla corrige la nota sin duplicar", async () => {
  const encuestas = new Encuestas(almacenEnMemoria());
  await registrarEncuesta(encuestas, { nota: 3, comentario: "lento" }, AHORA, DONDE);
  const r = await registrarEncuesta(encuestas, { nota: "5" }, AHORA, DONDE);
  assert.equal(r.repetida, true);
  const lista = await encuestas.lista();
  assert.equal(lista.length, 1);
  assert.equal(lista[0]?.nota, 5);
  assert.equal(lista[0].id, "ENC-1");
  // Sin comentario nuevo se queda el anterior.
  assert.equal(lista[0].comentario, "lento");
  // Otra conversación es otra encuesta.
  await registrarEncuesta(encuestas, { nota: 7 }, AHORA, {
    conversacion: "llamada-2",
    reclamo: null,
  });
  assert.equal((await encuestas.lista()).length, 2);
});

test("nota fuera de rango: repreguntar una vez; no quiso: no insistir; sin conversación: no falla", async () => {
  const encuestas = new Encuestas(almacenEnMemoria());
  const mala = await registrarEncuesta(encuestas, { nota: 9 }, AHORA, DONDE);
  assert.equal(mala.ok, false);
  assert.match(aTexto(mala.para_decir), /una sola vez/);
  const noQuiso = await registrarEncuesta(encuestas, { no_quiso: true }, AHORA, DONDE);
  assert.equal(noQuiso.ok, true);
  assert.equal(noQuiso.registrada, false);
  assert.match(aTexto(noQuiso.para_decir), /sin volver a preguntar/);
  const sinId = await registrarEncuesta(encuestas, { nota: 5 }, AHORA, {
    conversacion: null,
    reclamo: null,
  });
  assert.equal(sinId.ok, false);
  assert.match(aTexto(sinId.para_decir), /Despídete/);
  assert.deepEqual(await encuestas.lista(), []);
});

test("la página guarda por el mismo camino; reiniciar borra todo", async () => {
  const encuestas = new Encuestas(almacenEnMemoria());
  const r = await encuestas.guardar(
    { conversacion_id: "llamada-1", reclamo_id: null, nota: 4, canal: "pagina" },
    AHORA,
  );
  assert.equal(r?.encuesta.canal, "pagina");
  assert.equal(
    await encuestas.guardar(
      { conversacion_id: "llamada-1", reclamo_id: null, nota: 0, canal: "pagina" },
      AHORA,
    ),
    null,
  );
  assert.equal((await encuestas.de("llamada-1"))?.nota, 4);
  await encuestas.reiniciar();
  assert.equal(await encuestas.de("llamada-1"), null);
});

test("el evento de la traza lo pone el cliente, con la nota y sin el comentario", async () => {
  const encuestas = new Encuestas(almacenEnMemoria());
  const r = await encuestas.guardar(
    {
      conversacion_id: "c",
      reclamo_id: "REC-1",
      nota: 2,
      comentario: "me llamo Pedro",
      canal: "voz",
    },
    AHORA,
  );
  assert.ok(r);
  const e = eventoEncuesta(r.encuesta);
  assert.equal(e.actor, "cliente");
  assert.equal(e.tipo, "encuesta");
  assert.equal(e.reclamo_id, "REC-1");
  assert.deepEqual(e.datos, { nota: 2, canal: "voz", con_comentario: true });
  assert.ok(!JSON.stringify(e).includes("Pedro"));
  const traza = new Traza(almacenEnMemoria());
  const guardado = await traza.registrar(e, AHORA);
  assert.equal(guardado.tipo, "encuesta");
});

test("la traza dice el reclamo de una conversación, también por el alias de ElevenLabs", async () => {
  const traza = new Traza(almacenEnMemoria());
  await traza.vincular("llamada-1", "REC-1001");
  await traza.alias("conv_eleven", "llamada-1");
  assert.equal(await traza.reclamoDeConversacion("llamada-1"), "REC-1001");
  assert.equal(await traza.reclamoDeConversacion(await traza.propia("conv_eleven")), "REC-1001");
  assert.equal(await traza.reclamoDeConversacion("otra"), null);
});
