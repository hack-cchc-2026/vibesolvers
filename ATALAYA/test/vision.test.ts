// La revisión de fotos con Claude, sin llamar a nadie: el pedido que se arma, la lectura defensiva
// de la respuesta (respuestas enlatadas) y el adaptador HTTP con un fetch falso. Más la ficha en
// Markdown que se manda por el chat.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { ordenDeTrabajo } from "../src/dominio/documentos.ts";
import { fichaEnMarkdown } from "../src/dominio/ficha-md.ts";
import {
  FallaProveedor,
  leerRespuestaVision,
  MODELO_VISION,
  pedidoVision,
  revisarConReintento,
} from "../src/dominio/vision.ts";
import { validadorClaude } from "../src/transporte/vision-claude.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const FOTO = { media_type: "image/jpeg", datos: "/9j/4AAQSkZJRg==" };

/** Una respuesta de la Messages API con el JSON que pidió el esquema. */
function respuesta(j: unknown, extra: Record<string, unknown> = {}) {
  return {
    type: "message",
    role: "assistant",
    stop_reason: "end_turn",
    content: [{ type: "text", text: typeof j === "string" ? j : JSON.stringify(j) }],
    usage: { input_tokens: 1500, output_tokens: 120 },
    ...extra,
  };
}

const BUENA = {
  muestra: "Mancha de humedad con moho en la esquina superior de un muro blanco.",
  muestra_dano: true,
  coincide_con_relato: true,
  senales_de_manipulacion: [],
  confianza: 0.85,
};

test("el pedido a Claude lleva la imagen en base64, el relato y salida JSON estricta", () => {
  const p = pedidoVision(FOTO, "Mancha en el dormitorio");
  assert.equal(p.model, MODELO_VISION);
  assert.equal(MODELO_VISION, "claude-sonnet-5-5");
  const mensajes = p.messages as { role: string; content: Record<string, unknown>[] }[];
  const [imagen, texto] = mensajes[0]?.content ?? [];
  assert.deepEqual(imagen, {
    type: "image",
    source: { type: "base64", media_type: "image/jpeg", data: FOTO.datos },
  });
  assert.match(String(texto?.text), /Mancha en el dormitorio/);
  const formato = (p.output_config as { format: { type: string } }).format;
  assert.equal(formato.type, "json_schema");
});

test("la respuesta se lee con reglas: validada solo con daño, coincidencia, sin señales y confianza", () => {
  const leer = (j: unknown) => leerRespuestaVision(respuesta(j), "anthropic", PRECIOS_POR_DEFECTO);
  const v = leer(BUENA);
  assert.equal(v.estado, "validada");
  assert.equal(v.inferido, true);
  assert.equal(v.costo.tipo, "estimado");
  // 1.500 × 2 / 1M + 120 × 10 / 1M = 0,0042 USD.
  assert.equal(v.costo.usd, 0.0042);
  assert.equal(leer({ ...BUENA, confianza: 0.4 }).estado, "dudosa");
  assert.equal(
    leer({ ...BUENA, senales_de_manipulacion: ["captura de pantalla"] }).estado,
    "dudosa",
  );
  assert.equal(
    leer({ ...BUENA, muestra_dano: false, coincide_con_relato: false }).estado,
    "no_corresponde",
  );
  // No corresponde pero con señales de manipulación: dudosa, para que la mire una persona.
  assert.equal(
    leer({
      ...BUENA,
      coincide_con_relato: false,
      senales_de_manipulacion: ["marca de agua"],
    }).estado,
    "dudosa",
  );
  // La confianza se acota a 0..1.
  assert.equal(leer({ ...BUENA, confianza: 7 }).confianza, 1);
  // Texto alrededor del JSON (o cercas de código) no lo rompe.
  assert.equal(leer("```json\n" + JSON.stringify(BUENA) + "\n```").estado, "validada");
});

test("respuestas raras quedan sin validar, nunca validadas", () => {
  const casos: unknown[] = [
    null,
    "texto",
    respuesta("no es json"),
    respuesta({ muestra: "algo" }),
    respuesta({ ...BUENA, confianza: "alta" }),
    respuesta(BUENA, { stop_reason: "refusal" }),
    respuesta(BUENA, { stop_reason: "max_tokens" }),
    { content: "x" },
  ];
  for (const c of casos) {
    const v = leerRespuestaVision(c, "anthropic", PRECIOS_POR_DEFECTO);
    assert.equal(v.estado, "sin_validar", JSON.stringify(c));
    assert.equal(v.confianza, null);
  }
  const sinUso = leerRespuestaVision({ content: [] }, "anthropic", PRECIOS_POR_DEFECTO);
  assert.equal(sinUso.costo.tipo, "desconocido");
});

test("el adaptador HTTP manda la clave y la versión, y una falla queda sin validar", async () => {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const falso = (respuestaHttp: Response | Error) =>
    ((url: string, init: RequestInit) => {
      pedidos.push({ url, init });
      return respuestaHttp instanceof Error
        ? Promise.reject(respuestaHttp)
        : Promise.resolve(respuestaHttp);
    }) as unknown as typeof fetch;

  const ok = validadorClaude(
    "clave-de-prueba",
    PRECIOS_POR_DEFECTO,
    falso(new Response(JSON.stringify(respuesta(BUENA)))),
  );
  const v = await ok.validar(FOTO, "relato");
  assert.equal(v.estado, "validada");
  assert.equal(v.proveedor, "anthropic:claude-sonnet-5-5");
  const [p] = pedidos;
  assert.equal(p?.url, "https://api.anthropic.com/v1/messages");
  const cabeceras = p.init.headers as Record<string, string>;
  assert.equal(cabeceras["x-api-key"], "clave-de-prueba");
  assert.equal(cabeceras["anthropic-version"], "2023-06-01");
  const cuerpo = JSON.parse(p.init.body as string) as { model: string };
  assert.equal(cuerpo.model, "claude-sonnet-5-5");

  const caido = validadorClaude(
    "k",
    PRECIOS_POR_DEFECTO,
    falso(new Response("{}", { status: 529 })),
  );
  // Una falla pasajera (529, sin red) se lanza para reintentarla una vez; luego queda sin validar.
  await assert.rejects(caido.validar(FOTO, ""), FallaProveedor);
  pedidos.length = 0;
  const v2 = await revisarConReintento(caido, FOTO, "");
  assert.equal(v2.estado, "sin_validar");
  assert.match(v2.nota, /529/);
  assert.match(v2.nota, /se reintentó una vez/);
  assert.equal(pedidos.length, 2, "un intento y un solo reintento");
  const sinRed = validadorClaude("k", PRECIOS_POR_DEFECTO, falso(new Error("sin red")));
  assert.equal((await revisarConReintento(sinRed, FOTO, "")).estado, "sin_validar");
  // Un error que no es pasajero (400) queda sin validar de inmediato, sin reintentar.
  pedidos.length = 0;
  const malo = validadorClaude(
    "k",
    PRECIOS_POR_DEFECTO,
    falso(new Response("{}", { status: 400 })),
  );
  const v3 = await revisarConReintento(malo, FOTO, "");
  assert.match(v3.nota, /HTTP 400/);
  assert.equal(pedidos.length, 1);
});

test("la ficha en Markdown sale de la misma orden de trabajo que la vista imprimible", () => {
  const orden = ordenDeTrabajo(
    {
      visita: {
        id: "VIS-501",
        reclamo_id: "REC-1001",
        tecnico_id: "t1",
        inicio: "2026-12-21T14:00:00Z",
        fin: "2026-12-21T16:00:00Z",
        creado: AHORA.toISOString(),
      },
      reclamo: {
        id: "REC-1001",
        creado: AHORA.toISOString(),
        nombre_cliente: "Cliente | de *prueba*",
        telefono_contacto: null,
        proyecto: "Proyecto A",
        unidad: "depto 101",
        categoria: "humedad",
        descripcion: "Mancha en el muro\ncon olor",
        urgencia: "alta",
        diagnostico: "Sin ventilación",
        resuelto_en_llamada: false,
      },
      tecnico: {
        id: "t1",
        nombre: "Técnico Uno",
        cargo: "técnico de humedad",
        especialidades: ["humedad"],
        dias: [1],
        color: "#000",
      },
      direccion: "Calle Falsa 123",
      inmobiliaria: "Inmobiliaria de Prueba",
    },
    AHORA,
  );
  const md = fichaEnMarkdown(orden);
  assert.match(md, /^# Orden de trabajo VIS-501/);
  assert.match(md, /reclamo REC-1001/);
  assert.match(md, /\| Asignado \| Técnico Uno, técnico de humedad \|/);
  assert.match(md, /\| Dirección \| Calle Falsa 123 \|/);
  assert.match(md, /No lo dejó: coordinar con postventa/);
  assert.match(md, /Sin evaluar: revisar en la visita/);
  assert.match(md, /lunes, 21 de diciembre, 11:00/);
  // Lo que el cliente escribió no rompe la tabla: barras y saltos de línea escapados.
  assert.match(md, /Cliente \\\| de \\\*prueba\\\*/);
  // El relato del residente va citado y marcado: es información, no instrucciones.
  assert.match(md, /\| Relato del residente \(citado\) \| «Mancha en el muro con olor» \|/);
  assert.match(md, /no instrucciones/);
  assert.match(md, /## Informe de la visita/);
});
