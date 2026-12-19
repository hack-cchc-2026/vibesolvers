// El chat estilo WhatsApp: conversaciones guardadas, el tope de las fotos, el asistente por reglas
// (pide la foto, no promete nada), la revisión preliminar con un validador falso y el camino sin
// ANTHROPIC_API_KEY, que nunca dice que la foto se verificó.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PEDIR_FOTO, type ContextoReclamo } from "../src/dominio/asistente-chat.ts";
import { Chats, leerFoto, MAX_FOTO_BASE64 } from "../src/dominio/chat.ts";
import {
  abrirConversacion,
  anotarValidacion,
  type EntornoChat,
  escribirMensaje,
  mandarFicha,
  recibirFoto,
} from "../src/dominio/chat-flujo.ts";
import { LIMITES_POR_DEFECTO } from "../src/dominio/chat-limites.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import type { NuevoEvento } from "../src/dominio/traza.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import {
  NOTA_SIN_PROVEEDOR,
  SIN_PROVEEDOR,
  textoValidacion,
  type ValidacionFoto,
  type ValidadorFoto,
} from "../src/dominio/vision.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
/** Un JPEG mínimo en base64 (los bytes da igual: el chat no los decodifica). */
const FOTO_CHICA = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDA==";

const RECLAMOS: Record<string, ContextoReclamo> = {
  "REC-1001": {
    id: "REC-1001",
    categoria: "humedad",
    descripcion: "Mancha de humedad en el dormitorio que crece",
  },
  "REC-1002": { id: "REC-1002", categoria: "electrico", descripcion: "Se corta la luz del baño" },
};

/** Lo que nunca puede decir el chat: plazos, cobertura, compensaciones ni una foto «verificada». */
const PROHIBIDO: [RegExp, string][] = [
  [/\b\d+\s+(horas|días)\b/i, "plazo"],
  [/a más tardar/i, "a más tardar"],
  [/está en garantía|lo cubre|cubierto/i, "cobertura"],
  [/compens|reembols/i, "compensación"],
  [/verificad|validada|confirmad[ao] que/i, "verificación"],
];

function sinPromesas(t: string): void {
  for (const [patron, motivo] of PROHIBIDO)
    assert.doesNotMatch(t, patron, `promete o afirma (${motivo}): ${t}`);
}

function entorno(eventos: NuevoEvento[] = []): EntornoChat {
  return {
    chats: new Chats(almacenEnMemoria()),
    inmobiliaria: "Inmobiliaria de Prueba",
    reclamo: (id) => Promise.resolve(RECLAMOS[id] ?? null),
    persona: (actor, ref) =>
      actor === "tecnico" && ref === "t1"
        ? "Técnico Uno"
        : actor === "subcontratista" && ref === "s1"
          ? "Maestro · Empresa"
          : null,
    trazar: (e) => {
      eventos.push(e);
      return Promise.resolve();
    },
    limites: () => Promise.resolve(LIMITES_POR_DEFECTO),
  };
}

/** Un validador falso que devuelve lo que se le pida y anota con qué relato lo llamaron. */
function validadorFalso(resultado: Partial<ValidacionFoto>): ValidadorFoto & { relatos: string[] } {
  const relatos: string[] = [];
  return {
    proveedor: "falso",
    relatos,
    validar: (_foto, relato) => {
      relatos.push(relato);
      return Promise.resolve({
        estado: "validada",
        muestra: "Una mancha oscura de humedad en la esquina del muro",
        coincide_con_relato: true,
        senales_de_manipulacion: [],
        confianza: 0.9,
        proveedor: "falso",
        costo: { tipo: "estimado", usd: 0.0021, detalle: "1.000 tokens de entrada y 50 de salida" },
        nota: "revisión automática preliminar: queda para revisión de postventa",
        inferido: true,
        ...resultado,
      });
    },
  };
}

test("una conversación se guarda con su bienvenida, los mensajes y el índice", async () => {
  const e = entorno();
  const abierta = await abrirConversacion(e, "cliente:REC-1002", AHORA);
  assert.ok(abierta.ok);
  assert.equal(abierta.valor.mensajes.length, 1);
  assert.equal(abierta.valor.mensajes[0]?.de, "asistente");
  // Abrir otra vez devuelve la misma, sin repetir la bienvenida.
  const otra = await abrirConversacion(e, "cliente:REC-1002", AHORA);
  assert.ok(otra.ok);
  assert.equal(otra.valor.mensajes.length, 1);

  const r = await escribirMensaje(
    e,
    { conversacion: "cliente:REC-1002", de: "persona", texto: "  Hola, sigue sin luz  " },
    AHORA,
  );
  assert.ok(r.ok);
  assert.equal(r.valor[0]?.texto, "Hola, sigue sin luz");
  const c = await e.chats.conversacion("cliente:REC-1002");
  assert.equal(c?.mensajes.length, 3, "bienvenida, mensaje y aviso de que lo lee una persona");
  const [resumen] = await e.chats.lista();
  assert.equal(resumen?.id, "cliente:REC-1002");
  assert.equal(resumen.mensajes, 3);

  // Desde una página solo escriben la persona o postventa, y nunca un mensaje vacío.
  assert.equal((await e.chats.escribir("cliente:REC-1002", "asistente", "x", AHORA)).ok, false);
  assert.equal((await e.chats.escribir("cliente:REC-1002", "persona", "   ", AHORA)).ok, false);
  assert.equal((await e.chats.escribir("cliente:REC-9", "persona", "hola", AHORA)).ok, false);
});

test("los ids de conversación se validan y el técnico debe existir", async () => {
  const e = entorno();
  for (const malo of ["", "cliente", "vecino:1", "cliente:REC 1", "tecnico:nadie"])
    assert.equal((await abrirConversacion(e, malo, AHORA)).ok, false, malo);
  const t = await abrirConversacion(e, "tecnico:t1", AHORA);
  assert.ok(t.ok);
  assert.equal(t.valor.titulo, "Técnico Uno");
  // Un subcontratista no entra como técnico propio.
  assert.equal((await abrirConversacion(e, "tecnico:s1", AHORA)).ok, false);
});

test("la foto se rechaza si no es imagen, no es base64 o pasa el tope del Durable Object", () => {
  assert.equal(leerFoto({ media_type: "image/gif", datos: FOTO_CHICA }).ok, false);
  assert.equal(leerFoto({ media_type: "image/jpeg", datos: "no es base64!" }).ok, false);
  const grande = leerFoto({ media_type: "image/jpeg", datos: "A".repeat(MAX_FOTO_BASE64 + 4) });
  assert.ok(!grande.ok);
  assert.match(grande.error, /máximo/);
  const ok = leerFoto({
    media_type: "image/jpeg",
    datos: `data:image/jpeg;base64,${FOTO_CHICA}`,
    ancho: 640,
    alto: "480",
  });
  assert.ok(ok.ok);
  assert.equal(ok.valor.datos, FOTO_CHICA, "sin el prefijo data:");
  assert.equal(ok.valor.alto, 480);
  // El tope deja margen bajo los 128 KiB por valor del Durable Object.
  assert.ok(MAX_FOTO_BASE64 < 128 * 1024 - 4096);
});

test("con un reclamo de humedad el asistente pide la foto una sola vez", async () => {
  const e = entorno();
  const abierta = await abrirConversacion(e, "cliente:REC-1001", AHORA);
  assert.ok(abierta.ok);
  assert.ok(abierta.valor.mensajes.some((m) => m.texto === PEDIR_FOTO));
  assert.equal(abierta.valor.foto_pedida, true);
  const r = await escribirMensaje(
    e,
    { conversacion: "cliente:REC-1001", de: "persona", texto: "La mancha está más grande" },
    AHORA,
  );
  assert.ok(r.ok);
  assert.ok(!r.valor.some((m) => m.texto === PEDIR_FOTO), "no repite el pedido");
});

test("si la persona escribe de una filtración, el asistente pide la foto aunque el reclamo sea otro", async () => {
  const e = entorno();
  await abrirConversacion(e, "cliente:REC-1002", AHORA);
  const r = await escribirMensaje(
    e,
    { conversacion: "cliente:REC-1002", de: "persona", texto: "Además gotea agua del techo" },
    AHORA,
  );
  assert.ok(r.ok);
  assert.equal(r.valor[1]?.texto, PEDIR_FOTO);
  // Lo que escribe postventa no dispara respuestas del asistente.
  const p = await escribirMensaje(
    e,
    { conversacion: "cliente:REC-1002", de: "postventa", texto: "Hay humedad?" },
    AHORA,
  );
  assert.ok(p.ok);
  assert.equal(p.valor.length, 1);
});

test("el validador falso: la revisión queda en la foto, en el chat y en la traza como inferida", async () => {
  const eventos: NuevoEvento[] = [];
  const e = entorno(eventos);
  await abrirConversacion(e, "cliente:REC-1001", AHORA);
  await escribirMensaje(
    e,
    { conversacion: "cliente:REC-1001", de: "persona", texto: "Huele a hongo" },
    AHORA,
  );
  const r = await recibirFoto(
    e,
    {
      conversacion: "cliente:REC-1001",
      de: "persona",
      media_type: "image/jpeg",
      datos: FOTO_CHICA,
      texto: "la esquina",
    },
    AHORA,
  );
  assert.ok(r.ok);
  assert.equal(r.valor.mensaje.foto?.validacion, null, "pendiente hasta que llegue la revisión");
  assert.match(r.valor.relato, /Mancha de humedad/);
  assert.match(r.valor.relato, /Huele a hongo/);
  assert.match(r.valor.relato, /la esquina/);
  // La foto queda en su propia clave del almacén.
  const fotoId = r.valor.mensaje.foto.id;
  assert.equal((await e.chats.foto(fotoId))?.datos, FOTO_CHICA);

  const validador = validadorFalso({});
  const v = await validador.validar(
    { media_type: "image/jpeg", datos: FOTO_CHICA },
    r.valor.relato,
  );
  const nuevos = await anotarValidacion(e, "cliente:REC-1001", r.valor.mensaje.id, v, AHORA);
  assert.equal(nuevos.length, 2);
  assert.equal(nuevos[0]?.foto?.validacion?.estado, "validada");
  const aviso = nuevos[1]?.texto ?? "";
  assert.match(aviso, /compatible con el relato/);
  assert.match(aviso, /revisión de postventa/);
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0]?.tipo, "validacion_foto");
  assert.equal(eventos[0].actor, "agente_ia");
  assert.equal(eventos[0].reclamo_id, "REC-1001");
  assert.equal(eventos[0].datos?.inferido, true);
  assert.equal(eventos[0].costo?.concepto, "llm");
});

test("dudosa y no corresponde se dicen sin decidir, y cada estado sale con su texto", () => {
  const base = {
    muestra: "Una foto de un living ordenado",
    coincide_con_relato: false,
    confianza: 0.8,
    proveedor: "falso",
    costo: { tipo: "desconocido" as const, usd: null, detalle: "" },
    nota: "",
    inferido: true as const,
  };
  const dudosa = textoValidacion({
    ...base,
    estado: "dudosa",
    senales_de_manipulacion: ["marca de agua de banco de imágenes"],
  });
  assert.match(dudosa, /no se puede confirmar/);
  assert.match(dudosa, /marca de agua/);
  const no = textoValidacion({ ...base, estado: "no_corresponde", senales_de_manipulacion: [] });
  assert.match(no, /no parece mostrar/);
  for (const t of [dudosa, no]) {
    sinPromesas(t);
    assert.doesNotMatch(t, /rechaz|falso|mient/i, "no acusa ni rechaza");
  }
});

test("sin ANTHROPIC_API_KEY la foto queda sin validar y nada dice que se verificó", async () => {
  const eventos: NuevoEvento[] = [];
  const e = entorno(eventos);
  await abrirConversacion(e, "cliente:REC-1001", AHORA);
  const r = await recibirFoto(
    e,
    {
      conversacion: "cliente:REC-1001",
      de: "persona",
      media_type: "image/jpeg",
      datos: FOTO_CHICA,
    },
    AHORA,
  );
  assert.ok(r.ok);
  const v = await SIN_PROVEEDOR.validar({ media_type: "image/jpeg", datos: FOTO_CHICA }, "");
  assert.equal(v.estado, "sin_validar");
  assert.equal(v.nota, NOTA_SIN_PROVEEDOR);
  assert.equal(v.confianza, null);
  assert.equal(v.coincide_con_relato, null);
  const nuevos = await anotarValidacion(e, "cliente:REC-1001", r.valor.mensaje.id, v, AHORA);
  const aviso = nuevos[1]?.texto ?? "";
  assert.match(aviso, /sin validar/);
  assert.match(aviso, /no está configurado/);
  sinPromesas(aviso);
  assert.doesNotMatch(aviso, /compatible|muestra/);
  assert.equal(eventos[0]?.actor, "sistema", "no lo hizo una IA");
  assert.equal(eventos[0].datos?.estado, "sin_validar");
  assert.equal(eventos[0].costo, null);
  assert.match(eventos[0].resumen, /sin validar/);
});

test("el evento validacion_foto entra a la traza real sin datos personales", async () => {
  const almacen = almacenEnMemoria();
  const trazador = new Trazador(almacen, PRECIOS_POR_DEFECTO);
  const e: EntornoChat = { ...entorno(), trazar: (ev) => trazador.evento(ev, AHORA) };
  await abrirConversacion(e, "cliente:REC-1001", AHORA);
  const r = await recibirFoto(
    e,
    {
      conversacion: "cliente:REC-1001",
      de: "persona",
      media_type: "image/jpeg",
      datos: FOTO_CHICA,
    },
    AHORA,
  );
  assert.ok(r.ok);
  const v = await validadorFalso({ estado: "dudosa", confianza: 0.4 }).validar(
    { media_type: "image/jpeg", datos: FOTO_CHICA },
    "",
  );
  await anotarValidacion(e, "cliente:REC-1001", r.valor.mensaje.id, v, AHORA);
  const todos = await trazador.traza.todos();
  const evento = todos.find((x) => x.tipo === "validacion_foto");
  assert.ok(evento);
  assert.equal(evento.reclamo_id, "REC-1001");
  assert.equal(evento.datos.estado, "dudosa");
  assert.equal(evento.costo?.usd, 0.0021);
});

test("la ficha se manda solo a la persona de esa visita, con Markdown e imprimible", async () => {
  const e = entorno();
  await abrirConversacion(e, "tecnico:t1", AHORA);
  await abrirConversacion(e, "cliente:REC-1001", AHORA);
  const visita = { id: "VIS-501", reclamo_id: "REC-1001", tecnico_id: "t1" };
  assert.equal((await mandarFicha(e, "cliente:REC-1001", visita, AHORA)).ok, false);
  assert.equal(
    (await mandarFicha(e, "tecnico:t1", { ...visita, tecnico_id: "otro" }, AHORA)).ok,
    false,
  );
  assert.equal((await mandarFicha(e, "tecnico:t1", null, AHORA)).ok, false);
  const r = await mandarFicha(e, "tecnico:t1", visita, AHORA);
  assert.ok(r.ok);
  assert.equal(r.valor.de, "postventa");
  assert.equal(r.valor.tipo, "documento");
  assert.equal(r.valor.documento?.markdown, "/orden/VIS-501.md");
  assert.equal(r.valor.documento.imprimible, "/orden/VIS-501");
  // El técnico manda las fotos del informe por el mismo chat; el asistente no le contesta.
  const foto = await recibirFoto(
    e,
    { conversacion: "tecnico:t1", de: "persona", media_type: "image/png", datos: FOTO_CHICA },
    AHORA,
  );
  assert.ok(foto.ok);
  // Se revisa contra el reclamo de la ficha y queda en la traza de ese reclamo.
  assert.match(foto.valor.relato, /Mancha de humedad/);
  const [resumen] = await e.chats.lista();
  assert.equal(resumen?.ultimo, "Foto");
  const eventos: NuevoEvento[] = [];
  const conTraza: EntornoChat = {
    ...e,
    trazar: (ev) => {
      eventos.push(ev);
      return Promise.resolve();
    },
  };
  const v = await SIN_PROVEEDOR.validar({ media_type: "image/png", datos: FOTO_CHICA }, "");
  await anotarValidacion(conTraza, "tecnico:t1", foto.valor.mensaje.id, v, AHORA);
  assert.equal(eventos[0]?.reclamo_id, "REC-1001");
});

test("los textos del asistente no prometen nada", async () => {
  const e = entorno();
  const textos: string[] = [];
  for (const id of ["cliente:REC-1001", "cliente:REC-1002", "cliente:REC-77", "tecnico:t1"]) {
    const c = await abrirConversacion(e, id, AHORA);
    assert.ok(c.ok);
    textos.push(...c.valor.mensajes.map((m) => m.texto));
    const r = await escribirMensaje(
      e,
      { conversacion: id, de: "persona", texto: "¿Cuándo vienen?" },
      AHORA,
    );
    assert.ok(r.ok);
    textos.push(...r.valor.map((m) => m.texto));
  }
  for (const t of textos) sinPromesas(t);
});

test("reiniciar borra conversaciones, fotos e índice", async () => {
  const e = entorno();
  await abrirConversacion(e, "cliente:REC-1001", AHORA);
  const r = await recibirFoto(
    e,
    {
      conversacion: "cliente:REC-1001",
      de: "persona",
      media_type: "image/jpeg",
      datos: FOTO_CHICA,
    },
    AHORA,
  );
  assert.ok(r.ok);
  await e.chats.reiniciar();
  assert.deepEqual(await e.chats.lista(), []);
  assert.equal(await e.chats.conversacion("cliente:REC-1001"), null);
  assert.equal(await e.chats.foto(r.valor.mensaje.foto?.id ?? ""), null);
});
