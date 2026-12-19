// El chat estilo WhatsApp. /chat es la bandeja de postventa en el escritorio (todas las
// conversaciones a la izquierda, la abierta a la derecha); /chat/cliente, /chat/tecnico y
// /chat/constructora son la vista de celular de cada actor: escribir, mandar fotos, recibir la
// ficha y, el cliente, llamar (abre /llamada). El script del navegador está en chat-script.ts.

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_BANDEJA, ESTILOS_CELULAR, ESTILOS_CHAT, ICONOS_CHAT } from "./chat-estilos.ts";
import { scriptChat } from "./chat-script.ts";
import { cabezaHtml, encabezado, paginaConMarco } from "./marco.ts";
import { torre } from "./marca.ts";

/** El hilo, el panel de fichas y el compositor: igual en la bandeja y en el celular. */
function cuerpoConversacion(conFoto: string): string {
  return `
  <div id="hilo" class="hilo" role="log" aria-label="Mensajes" tabindex="0"></div>
  <div id="fichas" class="fichas" hidden><span class="etiqueta-seccion">Fichas de visitas</span><ul id="fichas-lista"></ul></div>
  <div id="estado-envio" class="estado-envio" role="status"></div>
  <form id="composer" class="composer">
    <label class="icono" title="${conFoto}">${ICONOS_CHAT.clip}<input id="archivo" type="file" accept="image/*" aria-label="${conFoto}"></label>
    <button id="btn-fichas" class="icono" type="button" title="Ficha de una visita" aria-label="Ficha de una visita" aria-expanded="false" aria-controls="fichas" hidden>${ICONOS_CHAT.documento}</button>
    <textarea id="texto" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje" maxlength="1000"></textarea>
    <button class="icono enviar" type="submit" title="Enviar" aria-label="Enviar">${ICONOS_CHAT.enviar}</button>
  </form>
  <template id="icono-doc">${ICONOS_CHAT.documento}</template>`;
}

function documento(titulo: string, estilos: string, cuerpo: string, script: string): string {
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(titulo, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_CHAT}${estilos}`)}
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
    ? `<a class="icono llamar" href="${escapar(v.llamar)}" title="Llamar a postventa" aria-label="Llamar a postventa">${ICONOS_CHAT.telefono}</a>`
    : "";
  const cuerpo = `
<main class="celular">
  <header class="cab-chat">
    <a class="icono" href="/chat" title="Todas las conversaciones" aria-label="Todas las conversaciones">${ICONOS_CHAT.volver}</a>
    <span class="avatar-chat marca" aria-hidden="true">${torre(26)}</span>
    <div class="quien"><b>Postventa · ${escapar(inmobiliaria)}</b><small>${escapar(v.detalle)}</small></div>
    ${llamar}
  </header>
  ${cuerpoConversacion("Mandar foto")}
</main>`;
  return documento(
    `Chat · ${v.dueno} · ${inmobiliaria}`,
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
  const cuerpo = `${encabezado(
    "Chat",
    "Clientes, equipo y constructora escriben, mandan fotos y reciben la ficha de su visita. Responde una persona de postventa; el asistente solo pide fotos y avisa, con reglas fijas. Toda revisión de fotos es preliminar y la confirma una persona.",
  )}
<div class="bandeja${abierta ? " con-chat" : ""}">
  <aside class="lista">
    <div class="filtros" role="group" aria-label="Filtrar conversaciones">${filtros}</div>
    <ul id="contactos" class="contactos"></ul>
  </aside>
  <section class="panel-chat">
    <div id="vacio" class="vacio"${abierta ? " hidden" : ""}><b>Elige una conversación</b>Con «Ver su celular» se abre lo que recibe esa persona en su teléfono.</div>
    <div id="conversacion"${abierta ? "" : " hidden"}>
      <header class="cab-chat">
        <button id="volver-lista" class="icono" type="button" title="Todas las conversaciones" aria-label="Todas las conversaciones">${ICONOS_CHAT.volver}</button>
        <span id="cab-avatar" class="avatar-chat" aria-hidden="true"></span>
        <div class="quien"><b id="cab-titulo"></b><small id="cab-detalle"></small></div>
        <a id="cab-celular" class="boton" href="#" target="_blank" rel="noopener">Ver su celular</a>
      </header>
      ${cuerpoConversacion("Mandar foto")}
    </div>
  </section>
</div>`;
  return paginaConMarco({
    titulo: "Chat",
    inmobiliaria,
    ruta: "/chat",
    estilos: `${ESTILOS_CHAT}${ESTILOS_BANDEJA}`,
    cuerpo,
    script: scriptChat({ conversacion: abierta, yo: "postventa", bandeja: true, contactos }),
  });
}
