import { test } from "node:test";
import assert from "node:assert/strict";
import { LlamadaEnVivo, limpiarNotas } from "../src/dominio/llamada.ts";
import { leerRespuesta, promptNotas } from "../src/dominio/notas-ia.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const T0 = new Date("2026-12-18T18:00:00Z");
const despues = (s: number) => new Date(T0.getTime() + s * 1000);

test("la llamada pasa de sonando a en curso a terminada y guarda los mensajes", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ tipo: "inicio", llamada_id: "a" }, T0);
  assert.equal((await vivo.actual())?.estado, "sonando");

  await vivo.evento({ tipo: "conectada", llamada_id: "a" }, despues(3));
  const r = await vivo.evento(
    { tipo: "mensaje", llamada_id: "a", fuente: "user", texto: "  Tengo humedad  " },
    despues(5),
  );
  assert.equal(r.ok && r.extraer, true);
  const enCurso = await vivo.actual();
  assert.equal(enCurso?.estado, "en_curso");
  assert.equal(enCurso.inicio, despues(3).toISOString());
  assert.deepEqual(
    enCurso.mensajes.map((m) => [m.fuente, m.texto]),
    [["user", "Tengo humedad"]],
  );

  await vivo.evento({ tipo: "fin", llamada_id: "a" }, despues(60));
  assert.equal((await vivo.actual())?.estado, "terminada");
  const tarde = await vivo.evento(
    { tipo: "mensaje", llamada_id: "a", fuente: "ai", texto: "hola" },
    despues(61),
  );
  assert.equal(tarde.ok, false);
});

test("varias llamadas a la vez: cada una con sus mensajes y sus notas", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ tipo: "inicio", llamada_id: "a" }, T0);
  await vivo.evento({ tipo: "inicio", llamada_id: "b" }, despues(10));
  const ra = await vivo.evento({ tipo: "mensaje", llamada_id: "a", texto: "humedad" }, despues(11));
  assert.equal(ra.ok, true);
  await vivo.evento(
    { tipo: "mensaje", llamada_id: "b", fuente: "user", texto: "filtración" },
    despues(12),
  );
  assert.equal(await vivo.guardarNotas("a", 1, { cliente: "Pedro" }, despues(13)), true);
  assert.equal(await vivo.guardarNotas("b", 1, { cliente: "Ana" }, despues(14)), true);
  const todas = await vivo.todas();
  const a = todas.at(0);
  const b = todas.at(1);
  assert.deepEqual(
    a?.mensajes.map((m) => m.texto),
    ["humedad"],
  );
  assert.deepEqual(
    b?.mensajes.map((m) => m.texto),
    ["filtración"],
  );
  assert.equal(a.notas.cliente, "Pedro");
  assert.equal(b.notas.cliente, "Ana");
  // Un «inicio» repetido (reintento del celular) no duplica ni borra la llamada.
  await vivo.evento({ tipo: "inicio", llamada_id: "a" }, despues(15));
  assert.equal((await vivo.todas()).length, 2);
  assert.equal((await vivo.deId("a"))?.mensajes.length, 1);
  // Terminar una no toca la otra; la actual es la más reciente que sigue viva.
  await vivo.evento({ tipo: "fin", llamada_id: "b" }, despues(20));
  assert.equal((await vivo.actual())?.id, "a");
  assert.equal((await vivo.deId("a"))?.estado, "en_curso");
  const ajena = await vivo.evento({ tipo: "mensaje", llamada_id: "z", texto: "x" }, despues(21));
  assert.equal(ajena.ok, false);
});

test("las terminadas se ven unos minutos y después se podan; reiniciar borra todas", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ tipo: "inicio", llamada_id: "vieja" }, T0);
  await vivo.evento({ tipo: "fin", llamada_id: "vieja" }, despues(30));
  await vivo.evento({ tipo: "inicio", llamada_id: "nueva" }, despues(60));
  assert.deepEqual(
    (await vivo.todas()).map((l) => l.id),
    ["vieja", "nueva"],
  );
  // Once minutos después de terminar, la vieja ya no está.
  await vivo.evento({ tipo: "conectada", llamada_id: "nueva" }, despues(30 + 11 * 60));
  assert.deepEqual(
    (await vivo.todas()).map((l) => l.id),
    ["nueva"],
  );
  await vivo.reiniciar();
  assert.deepEqual(await vivo.todas(), []);
  assert.equal(await vivo.actual(), null);
});

test("la llamada guardada con el formato de una sola se sigue leyendo", async () => {
  const almacen = almacenEnMemoria();
  await almacen.put("llamada", {
    id: "previa",
    estado: "en_curso",
    inicio: T0.toISOString(),
    fin: null,
    prueba: false,
    mensajes: [],
    notas: {},
    notasBasadasEn: 0,
  });
  const vivo = new LlamadaEnVivo(almacen);
  assert.equal((await vivo.actual())?.id, "previa");
  await vivo.evento({ tipo: "inicio", llamada_id: "otra" }, despues(5));
  assert.deepEqual(
    (await vivo.todas()).map((l) => l.id),
    ["previa", "otra"],
  );
});

test("las notas más nuevas ganan y un campo vacío no borra lo que ya se sabía", async () => {
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  await vivo.evento({ tipo: "inicio", llamada_id: "a" }, T0);
  assert.equal(await vivo.guardarNotas("a", 2, { cliente: "Pedro", problema: "humedad" }), true);
  // Llega tarde una extracción que había leído menos mensajes: se descarta.
  assert.equal(await vivo.guardarNotas("a", 1, { cliente: "Otro" }), false);
  assert.equal(await vivo.guardarNotas("a", 4, { unidad: "Depto 1204" }), true);
  assert.deepEqual((await vivo.actual())?.notas, {
    cliente: "Pedro",
    problema: "humedad",
    unidad: "Depto 1204",
  });
  assert.equal(await vivo.guardarNotas("otra", 9, { cliente: "X" }), false);
});

test("limpiarNotas deja solo campos conocidos, sin vacíos, y normaliza la urgencia", () => {
  assert.deepEqual(
    limpiarNotas({
      cliente: " Pedro ",
      proyecto: "",
      unidad: "desconocido",
      urgencia: "Alta, filtra agua",
      extra: "x",
    }),
    {
      cliente: "Pedro",
      urgencia: "alta",
    },
  );
  assert.deepEqual(limpiarNotas("no es objeto"), {});
  assert.deepEqual(limpiarNotas({ cliente: "Cliente", animo: "molesto" }), { animo: "molesto" });
});

test("leerRespuesta acepta el objeto de Workers AI o texto con JSON adentro", () => {
  assert.deepEqual(leerRespuesta({ response: { cliente: "Ana", animo: "molesta" } }), {
    cliente: "Ana",
    animo: "molesta",
  });
  assert.deepEqual(
    leerRespuesta({ response: 'Aquí va: {"cliente":"Ana","unidad":"casa 15"} listo' }),
    { cliente: "Ana", unidad: "casa 15" },
  );
  assert.deepEqual(leerRespuesta({ response: "sin json" }), {});
});

test("el prompt rotula quién habla y manda solo los últimos 40 mensajes", () => {
  const mensajes = Array.from({ length: 50 }, (_, i) => ({
    fuente: i % 2 ? ("user" as const) : ("ai" as const),
    texto: `m${i}`,
    t: "",
  }));
  const [, usuario] = promptNotas(mensajes);
  assert.ok(usuario?.content.startsWith("Agente: m10"));
  assert.ok(usuario?.content.endsWith("Cliente: m49"));
});
