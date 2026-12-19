// Las páginas del chat: su script en línea es JS válido (mismo criterio que paginas.test.ts), un
// nombre con «</script>» no rompe la página y el botón de llamar del cliente abre /llamada.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { paginaChatBandeja, paginaChatCelular } from "../src/paginas/chat.ts";
import { contactosDelChat } from "../src/transporte/chat-do.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const CONTACTOS = contactosDelChat(
  {
    reclamos: [
      {
        id: "REC-1001",
        creado: "2026-12-18T18:00:00Z",
        nombre_cliente: "</script><script>alert(1)</script>",
        telefono_contacto: null,
        proyecto: "P",
        unidad: "1",
        categoria: "humedad",
        descripcion: "d",
        urgencia: "alta",
        diagnostico: null,
        resuelto_en_llamada: false,
      },
    ],
    visitas: [],
  },
  [],
);

const PAGINAS = {
  bandeja: paginaChatBandeja("Inmobiliaria <Prueba>", CONTACTOS, null),
  bandejaAbierta: paginaChatBandeja("Inmobiliaria <Prueba>", CONTACTOS, "tecnico:jorge"),
  cliente: paginaChatCelular("Inmobiliaria <Prueba>", {
    conversacion: "cliente:REC-1001",
    dueno: "REC-1001",
    detalle: "Reclamo REC-1001",
    llamar: "/llamada?prueba",
  }),
  tecnico: paginaChatCelular("Inmobiliaria <Prueba>", {
    conversacion: "tecnico:jorge",
    dueno: "Jorge",
    detalle: "fichas",
    llamar: null,
  }),
};

test("los scripts de /chat y de las vistas de celular son JS válido", () => {
  for (const [nombre, html] of Object.entries(PAGINAS)) {
    const scripts = scriptsEnLinea(html);
    // La bandeja es de operación: suma la flecha del agente.
    assert.equal(scripts.length, nombre.startsWith("bandeja") ? 2 : 1, nombre);
    for (const codigo of scripts) {
      assert.equal(errorDeSintaxis(codigo), "", nombre);
      assert.ok(!codigo.includes("${"), `${nombre}: quedó un \${ sin reemplazar`);
    }
  }
});

test("un nombre con </script> no cierra el script y el nombre de la inmobiliaria se escapa", () => {
  for (const [nombre, html] of Object.entries(PAGINAS)) {
    assert.ok(!html.includes("Inmobiliaria <Prueba>"));
    assert.ok(html.includes("Inmobiliaria &#60;Prueba&#62;"));
    // Solo el <script> propio de la página (y en la bandeja, la flecha del agente).
    assert.equal(html.split("<script>").length, nombre.startsWith("bandeja") ? 3 : 2);
  }
});

test("la bandeja lista al equipo y a los clientes, y el cliente puede llamar", () => {
  for (const t of CATALOGO.equipo) {
    const c = CONTACTOS.find((x) => x.id.endsWith(`:${t.id}`));
    assert.ok(c, t.id);
    assert.equal(c.actor, t.empresa ? "subcontratista" : "tecnico");
    assert.equal(c.enlace, `/chat/tecnico?id=${t.id}`);
  }
  assert.ok(CONTACTOS.some((c) => c.id === "cliente:REC-1001"));
  assert.ok(CONTACTOS.some((c) => c.id === "constructora:general"));
  assert.ok(PAGINAS.cliente.includes('href="/llamada?prueba"'));
  assert.ok(!PAGINAS.tecnico.includes('href="/llamada'));
  assert.ok(PAGINAS.bandeja.includes('aria-current="page">Chat</a>'));
});
