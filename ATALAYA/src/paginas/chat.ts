// El chat estilo WhatsApp. /chat es la bandeja de postventa en el escritorio (todas las
// conversaciones a la izquierda, la abierta a la derecha); /chat/cliente, /chat/tecnico y
// /chat/constructora son la vista de celular de cada actor: escribir, mandar fotos, recibir la
// ficha y, el cliente, llamar (abre /llamada). El script del navegador está en chat-script.ts.

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_BANDEJA, ESTILOS_CELULAR, ESTILOS_CHAT, ICONOS_CHAT } from "./chat-estilos.ts";
import { scriptChat } from "./chat-script.ts";
import { navegacion } from "./operacion.ts";

/** El hilo, el panel de fichas y el compositor: igual en la bandeja y en el celular. */
function cuerpoConversacion(conFoto: string): string {
  return `
  <main id="hilo" class="hilo" aria-live="polite"></main>
  <div id="fichas" class="fichas" hidden><span class="etiqueta-seccion">Fichas de visitas</span><ul id="fichas-lista"></ul></div>
  <div id="estado-envio" class="estado-envio" role="status"></div>
  <form id="composer" class="composer">
    <label class="icono" title="${conFoto}" aria-label="${conFoto}">${ICONOS_CHAT.clip}<input id="archivo" type="file" accept="image/*" hidden></label>
    <button id="btn-fichas" class="icono" type="button" title="Ficha de una visita" aria-label="Ficha de una visita" hidden>${ICONOS_CHAT.documento}</button>
    <textarea id="texto" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje" maxlength="1000"></textarea>
    <button class="icono enviar" type="submit" title="Enviar" aria-label="Enviar">${ICONOS_CHAT.enviar}</button>
  </form>
  <template id="icono-doc">${ICONOS_CHAT.documento}</template>`;
}

function documento(titulo: string, estilos: string, cuerpo: string, script: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${titulo}</title>
<style>${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_CHAT}${estilos}</style>
</head>
<body>
${cuerpo}
<script>${script}</script>
</body>
</html>`;
}

export interface VistaCelular {
  conversacion: string;
  /** Quién es el dueño del celular, para el título de la pestaña. */
  dueno: string;
  /** Lo que se lee bajo «Postventa» en la cabecera. */
  detalle: string;
  /** El botón de llamar (solo el cliente): abre el flujo de voz de /llamada. */
  llamar: string | null;
}

/** La vista de celular de un actor: su conversación con postventa. */
export function paginaChatCelular(inmobiliaria: string, v: VistaCelular): string {
  const llamar = v.llamar
    ? `<a class="icono" href="${escapar(v.llamar)}" title="Llamar a postventa" aria-label="Llamar a postventa">${ICONOS_CHAT.telefono}</a>`
    : "";
  const cuerpo = `
<div class="celular">
  <header class="cab-chat">
    <a class="volver" href="/chat" title="Todas las conversaciones" aria-label="Todas las conversaciones">‹</a>
    <span class="avatar-chat" aria-hidden="true">PV</span>
    <div class="quien"><b>Postventa · ${escapar(inmobiliaria)}</b><small>${escapar(v.detalle)}</small></div>
    ${llamar}
  </header>
  ${cuerpoConversacion("Mandar foto")}
</div>`;
  return documento(
    `Chat · ${escapar(v.dueno)} · ${escapar(inmobiliaria)}`,
    ESTILOS_CELULAR,
    cuerpo,
    scriptChat({ conversacion: v.conversacion, yo: "persona", bandeja: false, contactos: [] }),
  );
}

/** /chat: la bandeja de postventa con todas las conversaciones. */
export function paginaChatBandeja(
  inmobiliaria: string,
  contactos: unknown[],
  abierta: string | null,
): string {
  const filtros = [
    ["todos", "Todos"],
    ["cliente", "Clientes"],
    ["equipo", "Equipo"],
    ["constructora", "Constructora"],
  ]
    .map(
      ([id, t], i) =>
        `<button type="button" data-filtro="${id ?? ""}" aria-pressed="${String(i === 0)}">${t ?? ""}</button>`,
    )
    .join("");
  const cuerpo = `
${navegacion("/chat")}
<p class="kicker">${escapar(inmobiliaria)} · postventa</p>
<h1>Chat</h1>
<p class="sub">Clientes, técnicos, subcontratistas y constructora escriben, mandan fotos y reciben la ficha de la visita. Lo escribe una persona de postventa; el asistente solo pide fotos y avisa, por reglas. La revisión de fotos es preliminar y queda para revisión humana.</p>
<div class="bandeja">
  <aside class="lista">
    <div class="filtros">${filtros}</div>
    <ul id="contactos" class="contactos"></ul>
  </aside>
  <section class="panel-chat">
    <div id="vacio" class="vacio"${abierta ? " hidden" : ""}>Elige una conversación. Cada una tiene su vista de celular (↗) para ver lo que recibe esa persona.</div>
    <div id="conversacion" style="display: contents"${abierta ? "" : " hidden"}>
      <header class="cab-chat">
        <span id="cab-avatar" class="avatar-chat" aria-hidden="true"></span>
        <div class="quien"><b id="cab-titulo"></b><small id="cab-detalle"></small></div>
        <a id="cab-celular" href="#" target="_blank" rel="noopener" title="Abrir la vista de celular">Celular ↗</a>
      </header>
      ${cuerpoConversacion("Mandar foto")}
    </div>
  </section>
</div>`;
  return documento(
    `Chat · Postventa ${escapar(inmobiliaria)}`,
    `${ESTILOS_BANDEJA} #conversacion[hidden] { display: none !important; }`,
    cuerpo,
    scriptChat({ conversacion: abierta, yo: "postventa", bandeja: true, contactos }),
  );
}
