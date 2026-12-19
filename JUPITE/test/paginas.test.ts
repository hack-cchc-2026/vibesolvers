// Los scripts del navegador van como texto dentro de plantillas (src/paginas/*-script.ts):
// ningún paso de build los revisa, así que aquí se comprueba que el HTML que sale es JS válido.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EQUIPO } from "../src/datos/demo.ts";
import { FINALES } from "../src/dominio/consultas.ts";
import { paginaAgenda } from "../src/paginas/agenda.ts";
import { escapar } from "../src/paginas/comun.ts";
import { paginaDemo } from "../src/paginas/inicio.ts";
import { paginaLlamada } from "../src/paginas/llamada.ts";
import { paginaTecnico } from "../src/paginas/tecnico.ts";

const PAGINAS = {
  inicio: paginaDemo("Inmobiliaria <Prueba>", "agent_x"),
  agenda: paginaAgenda("Inmobiliaria <Prueba>", "localhost:8787"),
  llamada: paginaLlamada("Inmobiliaria <Prueba>", "agent_x"),
  tecnico: paginaTecnico("Inmobiliaria <Prueba>", "Javi", "localhost:8787", "agent_t"),
};

/** Los <script> en línea de una página, con su tipo. */
function scripts(html: string): { modulo: boolean; codigo: string }[] {
  return [...html.matchAll(/<script( type="module")?>([\s\S]*?)<\/script>/g)].map((m) => ({
    modulo: Boolean(m[1]),
    codigo: m[2] ?? "",
  }));
}

function revisarSintaxis(codigo: string, modulo: boolean): string {
  const r = spawnSync(
    process.execPath,
    [`--input-type=${modulo ? "module" : "commonjs"}`, "--check", "-"],
    { input: codigo, encoding: "utf8" },
  );
  return r.status === 0 ? "" : r.stderr;
}

test("los scripts del navegador de /agenda, /llamada y /tecnico son JS válido", () => {
  for (const nombre of ["agenda", "llamada", "tecnico"] as const) {
    const encontrados = scripts(PAGINAS[nombre]);
    assert.equal(encontrados.length, 1, nombre);
    for (const { modulo, codigo } of encontrados) {
      assert.equal(revisarSintaxis(codigo, modulo), "", nombre);
      // La plantilla del servidor no deja nada sin reemplazar.
      assert.ok(!codigo.includes("${"), `${nombre}: quedó un \${ sin reemplazar`);
    }
  }
});

test("la agenda del navegador conoce los mismos estados finales que el dominio", () => {
  const [script] = scripts(PAGINAS.agenda);
  const m = /const FINALES = (\[[^\]]*\]);/.exec(script?.codigo ?? "");
  assert.ok(m?.[1], "falta FINALES en el script de /agenda");
  assert.deepEqual(JSON.parse(m[1]), FINALES);
});

test("el nombre de la inmobiliaria se escapa y el equipo aparece en /agenda y /tecnico", () => {
  assert.equal(
    escapar(`<a href="x">'&'</a>`),
    "&#60;a href=&#34;x&#34;&#62;&#39;&#38;&#39;&#60;/a&#62;",
  );
  for (const html of Object.values(PAGINAS)) {
    assert.ok(!html.includes("Inmobiliaria <Prueba>"));
    assert.ok(html.includes("Inmobiliaria &#60;Prueba&#62;"));
  }
  for (const t of EQUIPO) {
    assert.ok(PAGINAS.agenda.includes(`data-persona="${t.id}"`), t.id);
    assert.ok(PAGINAS.tecnico.includes(`href="/tecnico?id=${t.id}"`), t.id);
  }
});
