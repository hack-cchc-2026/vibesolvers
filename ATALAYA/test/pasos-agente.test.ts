// La flecha del agente: cada paso sale de un evento real de la traza, la página solo lo recorre.

import { test } from "node:test";
import assert from "node:assert/strict";
import { pasoDeEvento, pasosDesde } from "../src/dominio/pasos-agente.ts";
import type { Evento } from "../src/dominio/traza.ts";
import { eventosDeTool } from "../src/dominio/trazar.ts";
import { paginaManual } from "../src/paginas/manual.ts";
import { paginaPanel } from "../src/paginas/panel.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

function evento(id: string, tipo: Evento["tipo"], datos: Evento["datos"]): Evento {
  return {
    id,
    hora: "2026-12-19T12:00:00.000Z",
    reclamo_id: null,
    conversacion_id: null,
    actor: "agente_ia",
    tipo,
    resumen: "",
    regla: null,
    disparado_por: null,
    datos,
    costo: null,
  };
}

test("la consulta al manual queda en la traza con lo que buscó y la ficha que usó", () => {
  const [tool] = eventosDeTool(
    "/tools/consultar-manual",
    { pregunta: "vidrios mojados" },
    { ok: true, encontradas: 1, fichas: [{ id: "condensacion", titulo: "Condensación" }] },
  );
  assert.ok(tool);
  const paso = pasoDeEvento(evento("E1", tool.tipo, tool.datos as Evento["datos"]));
  assert.ok(paso);
  assert.equal(paso.menu, "/manual");
  assert.equal(paso.url, "/manual?q=vidrios%20mojados");
  assert.deepEqual(
    paso.objetivos.map((o) => o.agente),
    ["busqueda", "ficha:condensacion"],
  );
  assert.match(paso.objetivos[0]?.texto ?? "", /«vidrios mojados»/);
});

test("la llamada al subcontratista y la foto del chat apuntan a su botón y a su revisión", () => {
  const llamada = pasoDeEvento(
    evento("E2", "llamada_subcontratista", { tecnico_id: "T7", empresa: "Gasfitería Los Aromos" }),
  );
  assert.deepEqual(llamada?.objetivos, [
    { agente: "llamar:T7", texto: "Llama a Gasfitería Los Aromos", clic: true },
  ]);
  const foto = pasoDeEvento(
    evento("E3", "validacion_foto", { chat: "cliente:REC-1", foto_id: "F1", estado: "dudosa" }),
  );
  assert.ok(foto);
  assert.equal(foto.url, "/chat?c=cliente%3AREC-1");
  assert.deepEqual(
    foto.objetivos.map((o) => [o.agente, o.clic]),
    [
      ["foto:F1", true],
      ["revision:F1", false],
    ],
  );
  // Lo que no hizo el agente no mueve la flecha.
  assert.equal(pasoDeEvento(evento("E4", "costo", {})), null);
});

test("solo se recorre lo nuevo: sin evento visto (o tras reiniciar) no repite lo anterior", () => {
  const eventos = [
    evento("E1", "llamada_subcontratista", { tecnico_id: "T1" }),
    evento("E2", "costo", {}),
    evento("E3", "llamada_subcontratista", { tecnico_id: "T2" }),
  ];
  assert.deepEqual(pasosDesde(eventos, null), { ultimo: "E3", pasos: [] });
  assert.deepEqual(pasosDesde(eventos, "BORRADO"), { ultimo: "E3", pasos: [] });
  assert.deepEqual(
    pasosDesde(eventos, "E1").pasos.map((p) => p.id),
    ["E3"],
  );
  assert.deepEqual(pasosDesde(eventos, "E3").pasos, []);
});

test("la flecha va en las páginas de operación (con el manual) y no en supervisión", () => {
  const manual = paginaManual("Inmobiliaria", "");
  assert.match(manual, /<span>Operación<\/span>(?:(?!menu-grupo).)*Manual del propietario/s);
  assert.match(manual, /data-agente="busqueda"/);
  const scripts = scriptsEnLinea(manual);
  assert.equal(scripts.length, 1);
  assert.equal(errorDeSintaxis(scripts[0] ?? ""), "");
  assert.ok(!paginaPanel("Inmobiliaria").includes("agente-cursor"));
});
