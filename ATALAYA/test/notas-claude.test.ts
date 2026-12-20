// La ficha en vivo con Claude, con un fetch simulado: nunca se llama a Anthropic.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Mensaje } from "../src/dominio/llamada.ts";
import { MODELO_NOTAS_CLAUDE, notasConClaude } from "../src/transporte/notas-claude.ts";

const MENSAJES: Mensaje[] = [
  { fuente: "ai", texto: "Hola, te habla Javi. ¿Qué pasó?", t: "2026-12-18T15:00:00.000Z" },
  {
    fuente: "user",
    texto: "Soy Pedro, del 1204 del Mirador Ñuñoa. Hay una mancha de humedad que crece.",
    t: "2026-12-18T15:00:10.000Z",
  },
];

function respuesta(cuerpo: unknown, status = 200): typeof fetch {
  return () => Promise.resolve(new Response(JSON.stringify(cuerpo), { status }));
}

test("el pedido a Claude lleva la clave, el modelo rápido, el prompt de la ficha y la conversación", async () => {
  let url = "";
  let init: RequestInit | undefined;
  const pedir: typeof fetch = (u, i) => {
    url = u instanceof Request ? u.url : u.toString();
    init = i;
    return Promise.resolve(new Response(JSON.stringify({ content: [] }), { status: 200 }));
  };
  await notasConClaude("clave-de-prueba", MENSAJES, pedir);
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  const headers = init?.headers as Record<string, string>;
  assert.equal(headers["x-api-key"], "clave-de-prueba");
  assert.equal(headers["anthropic-version"], "2023-06-01");
  const cuerpo = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
    model: string;
    system: string;
    messages: { role: string; content: string }[];
  };
  assert.equal(cuerpo.model, MODELO_NOTAS_CLAUDE);
  assert.match(cuerpo.system, /devuelve SOLO un objeto JSON/);
  assert.equal(cuerpo.messages.length, 1);
  assert.match(cuerpo.messages[0]?.content ?? "", /Cliente: Soy Pedro, del 1204/);
});

test("la respuesta de Claude se lee con JSON dentro del texto y campos limpios", async () => {
  const texto =
    'Aquí va: {"cliente":"Pedro","proyecto":"Edificio Mirador Ñuñoa","unidad":"Depto 1204","problema":"mancha de humedad que crece","urgencia":"Media","animo":""}';
  const notas = await notasConClaude(
    "k",
    MENSAJES,
    respuesta({ content: [{ type: "text", text: texto }] }),
  );
  assert.deepEqual(notas, {
    cliente: "Pedro",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "Depto 1204",
    problema: "mancha de humedad que crece",
    urgencia: "media",
  });
});

test("un error HTTP de Claude se lanza, para que la ficha siga con lo confirmado", async () => {
  await assert.rejects(
    notasConClaude("k", MENSAJES, respuesta({ error: "caído" }, 529)),
    /HTTP 529/,
  );
});

test("una respuesta sin texto deja la ficha vacía, sin inventar campos", async () => {
  assert.deepEqual(await notasConClaude("k", MENSAJES, respuesta({ content: [] })), {});
  assert.deepEqual(await notasConClaude("k", MENSAJES, respuesta({ otra: 1 })), {});
});
