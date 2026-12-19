// Robustez de las tools: todo error le dice al agente qué hacer, y una falla inesperada del
// Worker nunca llega como un 500 sin explicación.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { ejecutarTool, FALLA_TECNICA, sinExcepciones } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

test("cada error de datos trae para_decir con qué preguntar", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const casos: [string, Record<string, unknown>][] = [
    ["/tools/registrar-reclamo", { datos_confirmados: false }],
    ["/tools/registrar-reclamo", { datos_confirmados: true }],
    [
      "/tools/registrar-reclamo",
      {
        nombre_cliente: "Ana",
        proyecto: "Torre Inventada",
        unidad: "depto 5",
        descripcion: "x",
        datos_confirmados: true,
      },
    ],
    ["/tools/buscar-disponibilidad", { reclamo_id: "REC-9" }],
    ["/tools/agendar-visita", { reclamo_id: "REC-9", confirmado_por_cliente: true }],
    ["/tools/solicitar-contacto", { reclamo_id: "REC-9" }],
    ["/tools/no-existe", {}],
  ];
  for (const [ruta, body] of casos) {
    const r = await ejecutarTool(ruta, agenda, body, AHORA);
    assert.equal(r.ok, false, ruta);
    assert.equal(typeof r.para_decir, "string", `${ruta} sin para_decir`);
    assert.ok(aTexto(r.para_decir).length > 10, ruta);
  }
});

test("una falla inesperada (el storage se cae) responde FALLA_TECNICA y se avisa al log", async () => {
  const roto = {
    get: () => Promise.reject(new Error("storage caído")),
    put: () => Promise.reject(new Error("storage caído")),
  };
  const agenda = new Agenda(roto, CATALOGO);
  const fallas: unknown[] = [];
  const r = await sinExcepciones(
    () => ejecutarTool("/tools/buscar-disponibilidad", agenda, { reclamo_id: "1001" }, AHORA),
    (e) => fallas.push(e),
  );
  assert.deepEqual(r, FALLA_TECNICA);
  assert.equal(fallas.length, 1);
  assert.match(aTexto(r.para_decir), /No inventes/);
  assert.match(aTexto(r.para_decir), /derivar_a_persona/);
});

test("si la tool responde bien, sinExcepciones no toca la respuesta", async () => {
  const r = await sinExcepciones(
    () => Promise.resolve({ ok: true, para_decir: "listo" }),
    () => assert.fail("no debía fallar"),
  );
  assert.deepEqual(r, { ok: true, para_decir: "listo" });
});
