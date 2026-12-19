// Los scripts del navegador van como texto dentro de plantillas (src/paginas/*-script.ts):
// ningún paso de build los revisa, así que aquí se comprueba que el HTML que sale es JS válido.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EQUIPO } from "../src/datos/demo.ts";
import { FINALES } from "../src/dominio/consultas.ts";
import { paginaAgenda } from "../src/paginas/agenda.ts";
import { paginaCierre } from "../src/paginas/cierre.ts";
import { duracion, paginaPanel } from "../src/paginas/panel.ts";
import { HISTORIAL } from "../src/datos/historial.ts";
import { armarPanel } from "../src/dominio/panel.ts";
import { CONFIG_RETENCIONES } from "../src/datos/retenciones.ts";
import { armarRetenciones } from "../src/dominio/retenciones.ts";
import { escapar } from "../src/paginas/comun.ts";
import { paginaDemo } from "../src/paginas/inicio.ts";
import { paginaLlamada } from "../src/paginas/llamada.ts";
import { paginaTecnico } from "../src/paginas/tecnico.ts";

const PAGINAS = {
  panel: paginaPanel("Inmobiliaria <Prueba>", {
    panel: armarPanel(HISTORIAL),
    cierres: [],
    retenciones: armarRetenciones(HISTORIAL, CONFIG_RETENCIONES, new Date("2026-12-18T18:00:00Z")),
  }),
  inicio: paginaDemo("Inmobiliaria <Prueba>", "agent_x"),
  agenda: paginaAgenda("Inmobiliaria <Prueba>", "localhost:8787"),
  llamada: paginaLlamada("Inmobiliaria <Prueba>", "agent_x"),
  tecnico: paginaTecnico("Inmobiliaria <Prueba>", "Javi", "localhost:8787", "agent_t"),
  cierre: paginaCierre(
    "Inmobiliaria <Prueba>",
    {
      equipo: EQUIPO,
      partidas: [{ id: "pintura", nombre: "Pintura <y> empaste" }],
      filas: [
        {
          reclamo: {
            id: "REC-1001",
            creado: "2026-12-18T18:00:00Z",
            nombre_cliente: "<script>alert(1)</script>",
            telefono_contacto: null,
            proyecto: "P",
            unidad: "1",
            categoria: "humedad",
            descripcion: "d",
            urgencia: "alta",
            diagnostico: null,
            resuelto_en_llamada: false,
            cierre: null,
          },
          visita: {
            id: "VIS-501",
            reclamo_id: "REC-1001",
            tecnico_id: "jorge",
            inicio: "2026-12-21T14:00:00Z",
            fin: "2026-12-21T16:00:00Z",
            creado: "2026-12-18T18:00:00Z",
          },
          historial: [],
          pendiente: true,
        },
      ],
    },
    null,
  ),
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

test("los scripts del navegador de /agenda, /llamada, /tecnico y /cierre son JS válido", () => {
  for (const nombre of ["agenda", "llamada", "tecnico", "cierre"] as const) {
    const encontrados = scripts(PAGINAS[nombre]);
    // /agenda, /llamada y /tecnico traen además el script de conexión (reconectar, cola de envíos);
    // /llamada suma el módulo de los puntos que reaccionan a la voz.
    const esperados = { agenda: 2, llamada: 3, tecnico: 2, cierre: 1 }[nombre];
    assert.equal(encontrados.length, esperados, nombre);
    for (const { modulo, codigo } of encontrados) {
      assert.equal(revisarSintaxis(codigo, modulo), "", nombre);
      // La plantilla del servidor no deja nada sin reemplazar.
      assert.ok(!codigo.includes("${"), `${nombre}: quedó un \${ sin reemplazar`);
    }
  }
});

test("la agenda del navegador conoce los mismos estados finales que el dominio", () => {
  const script = scripts(PAGINAS.agenda).at(-1);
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

test("/cierre escapa lo que llega del reclamo y propone al técnico de la visita", () => {
  assert.ok(!PAGINAS.cierre.includes("<script>alert(1)"));
  assert.ok(PAGINAS.cierre.includes("Pintura &#60;y&#62; empaste"));
  // Jorge es del equipo de la constructora; las personas de un subcontratista cierran como tal.
  assert.ok(PAGINAS.cierre.includes('<option value="tecnico|Jorge Pérez" selected>'));
  const sub = EQUIPO.find((t) => t.empresa);
  assert.ok(sub);
  assert.ok(
    PAGINAS.cierre.includes(
      `value="subcontratista|${escapar(`${sub.nombre} (${sub.empresa ?? ""})`)}"`,
    ),
  );
  assert.ok(PAGINAS.cierre.includes("<details open>"));
  // Sin partida del agente, no se preselecciona ninguna (no sería una corrección real).
  assert.ok(PAGINAS.cierre.includes('<option value="" selected>— sin identificar —</option>'));
});

test("/panel se lee sin scripts y muestra la decisión de retención del historial", () => {
  assert.equal(scripts(PAGINAS.panel).length, 0);
  assert.ok(
    PAGINAS.panel.includes(
      "Gasfitería Los Aromos: 8 fallas de grifería y artefactos sanitarios en 3 proyectos",
    ),
  );
  assert.ok(PAGINAS.panel.includes("Revisar antes de liquidar la retención"));
  assert.ok(PAGINAS.panel.includes('href="/cierre"'));
  assert.ok(PAGINAS.inicio.includes('href="/panel"'));
});

test("/panel muestra arriba «Retenciones y decisiones» con montos en pesos", () => {
  const p = PAGINAS.panel;
  const i = p.indexOf("Retenciones y decisiones");
  assert.ok(i > 0 && i < p.indexOf("Decisiones sugeridas"), "va antes de las alertas");
  assert.ok(p.includes("lo que dijo la IA no basta"));
  assert.match(
    p,
    /Retener \$1\.295\.000 de la liquidación de Gasfitería Los Aromos: 16 reclamos de su partida, 8 confirmados como falla en \/cierre/,
  );
  assert.match(p, /cobrarle \$940\.000 de diferencia/);
  assert.ok(p.includes("liberada (08-2021)"));
  assert.ok(p.includes(">03-2027<"));
});

test("duracion dice los minutos como se hablan", () => {
  assert.equal(duracion(null), "—");
  assert.equal(duracion(0), "al instante");
  assert.equal(duracion(45), "45 min");
  assert.equal(duracion(300), "5 h");
  assert.equal(duracion(3600), "2,5 días");
});

test("/llamada trae los botones 1–7 de la encuesta y /panel su resumen", () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7])
    assert.ok(PAGINAS.llamada.includes(`data-nota="${String(n)}"`), String(n));
  assert.ok(PAGINAS.llamada.includes("/api/encuesta"));
  assert.ok(PAGINAS.panel.includes("Encuesta al final de la llamada"));
  assert.ok(PAGINAS.panel.includes("Resueltos en la llamada: <b>"));
});
