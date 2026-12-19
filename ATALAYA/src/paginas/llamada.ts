// /llamada: el teléfono del propietario. Conecta el micrófono del navegador con el agente de
// ElevenLabs (SDK @elevenlabs/client). Con ?prueba simula la conversación sin micrófono ni
// ElevenLabs, para probar en local. La onda es la de la pieza de voz de identidad/: en Sol
// cuando habla el asistente, en blanco cuando te escucha.

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_CELULAR, ESTILOS_CHAT, ICONOS_CHAT } from "./chat-estilos.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";
import { scriptLlamada } from "./llamada-script.ts";
import { cabezaHtml } from "./marco.ts";
import { torre } from "./marca.ts";
import { scriptParticulas } from "./particulas-script.ts";

/** Lo común de los dos teléfonos (/llamada y /tecnico): pantalla sobre Noche, onda y botones. */
export const ESTILOS_TELEFONO = `
  :root { color-scheme: dark; --marca-torre: #fff; --marca-letras: #fff; --tenue: #bdb4d2; --claro: #ece8f5; --acento: #ffc399; --rojo: #d64539; }
  html, body { height: 100%; }
  body { background: var(--noche); color: #fff; overflow: hidden; }
  h1 { color: #fff; margin: 0; }
  .pantalla { height: 100%; margin: 0 auto; display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
    padding: max(1.5rem, env(safe-area-inset-top)) clamp(1.25rem, 5vw, 4rem) max(1.75rem, env(safe-area-inset-bottom)); }
  .arriba { display: flex; justify-content: space-between; align-items: center; gap: 1rem; min-height: 2.25rem; font-size: .9rem; color: var(--tenue); }
  .arriba a { color: inherit; }
  .arriba a:hover { color: #fff; }
  .centro, .detalle { scrollbar-width: thin; scrollbar-color: #ffffff40 transparent; }
  .estado { color: var(--tenue); font-size: 1.0625rem; font-variant-numeric: tabular-nums; min-height: 1.6rem; }
  .barras { display: flex; align-items: center; }
  .barras i { flex: none; min-height: 5px; height: calc(var(--p) * 1%); border-radius: 99px; background: var(--sol); transition: background-color .25s; }
  @keyframes marcar { 0%, 100% { height: 8%; opacity: .55; } 40% { height: 46%; opacity: 1; } }
  .control button { display: inline-flex; align-items: center; justify-content: center; gap: .625rem; min-height: 3.25rem; padding: 0 1.25rem; border-radius: 0; border: 1px solid #ffffff4d; background: none; color: #fff; font: 600 1rem/1.1 var(--texto); cursor: pointer; transition: background-color .15s, transform .1s; }
  .control button:hover { background: #ffffff1a; }
  .control button:active { transform: scale(.98); }
  .control button svg { width: 1.375rem; height: 1.375rem; flex: none; }
  .control.sol button { background: var(--sol); border-color: var(--sol); color: var(--noche); min-height: 3.75rem; font-size: 1.125rem; }
  .control.sol button:hover { background: #ffd2b2; }
  .control.colgar button { background: var(--rojo); border-color: var(--rojo); }
  .control.colgar button:hover { background: #e4564a; }
  #conexion { bottom: auto !important; top: calc(.75rem + env(safe-area-inset-top, 0px)); }
  .control.colgar button svg, .control .girado { transform: rotate(135deg); }
`;

// /llamada como el teléfono del propietario: la conversación con postventa al estilo de una app de
// mensajería, con el botón de llamar arriba. Al llamar se abre la pantalla de llamada (la esfera
// de puntos sigue la voz) y cada frase queda en el hilo como burbuja.
const ESTILOS_LLAMADA = `
  html, body { height: 100%; }
  body { overflow: hidden; background: var(--tablero); }
  .celular .cab-chat .llamar { width: auto; padding: 0 1rem 0 .875rem; gap: .5rem; border-radius: 0; display: inline-flex; font: 600 .9375rem/1 var(--texto); }
  .celular .cab-chat .llamar svg { width: 1.25rem; height: 1.25rem; }
  .celular { grid-template-rows: auto minmax(0, 1fr); }
  .hilo .sistema:first-child { margin-top: auto; }
  .despues { display: grid; gap: .75rem; justify-items: center; margin-top: .5rem; }
  body:not(.terminada) .despues { display: none; }
  .aviso { max-width: 86%; text-align: center; font-size: .875rem; color: var(--error); }
  .aviso .crisis { display: flex; flex-direction: column; gap: .375rem; padding: .875rem 1rem; border: 1px solid var(--error); background: #fff; color: var(--tinta); text-align: left; }
  .aviso .crisis strong { font-size: .9375rem; }
  .aviso .crisis span { font-size: 1.125rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .aviso:empty { display: none; }
  .encuesta { display: grid; gap: .5rem; justify-items: center; background: var(--superficie); border: 1px solid var(--linea); padding: .875rem 1rem; }
  .encuesta > div:first-child { font-weight: 600; }
  .encuesta .notas { display: flex; gap: .375rem; flex-wrap: wrap; justify-content: center; }
  .encuesta button { width: 2.5rem; height: 2.5rem; padding: 0; font: 600 1rem/1 var(--texto); }
  .encuesta button.elegida { background: var(--accion); border-color: var(--accion); color: var(--accion-tinta); }
  .encuesta small { color: var(--tinta-2); font-size: .8125rem; }
  #siguiente { font-size: .875rem; color: var(--tinta-2); }

  .en-curso { position: fixed; inset: 0; z-index: 20; display: none; grid-template-rows: auto minmax(0, 1fr) auto auto; justify-items: center; gap: 1rem;
    padding: max(2.5rem, env(safe-area-inset-top)) 1.5rem max(2rem, env(safe-area-inset-bottom)); background: var(--noche); color: #fff; text-align: center; }
  .llamando .en-curso, .en-llamada .en-curso { display: grid; }
  .en-curso .quien-llama { display: grid; justify-items: center; gap: .375rem; }
  .avatar-grande { width: 5.5rem; height: 5.5rem; border-radius: 50%; display: grid; place-items: center; background: #5b49e4; --marca-torre: #fff; margin-bottom: .5rem; }
  .en-curso b { font: 500 1.5rem/1.2 var(--display); }
  .en-curso .estado { color: #bdb4d2; font-size: 1rem; font-variant-numeric: tabular-nums; min-height: 1.5rem; }
  .en-curso .modo-voz { font: 500 .75rem/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: #ffc399; min-height: 1rem; }
  .voz-puntos { position: relative; width: min(100%, 26rem); display: grid; place-items: center; min-height: 0; }
  .voz-puntos canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .voz-puntos canvas.listo + .barras { visibility: hidden; }
  .barras { display: flex; align-items: center; gap: 6px; height: 40%; }
  .barras i { flex: none; width: 6px; min-height: 5px; height: calc(var(--p) * 1%); background: var(--sol); transition: background-color .25s; }
  @keyframes marcar { 0%, 100% { height: 8%; opacity: .55; } 40% { height: 46%; opacity: 1; } }
  .llamando .barras i { animation: marcar 1.6s ease-in-out infinite; animation-delay: calc(var(--i) * 60ms); }
  .subtitulos { max-width: 34ch; min-height: 4.5rem; font: 400 clamp(1.125rem, 2.4vw, 1.375rem)/1.3 var(--display); text-wrap: pretty; }
  .subtitulos small { display: block; font: 400 .6875rem/1.3 var(--mono); text-transform: uppercase; letter-spacing: .04em; color: #ffc399; margin-bottom: .25rem; }
  .subtitulos.de-ti small { color: #bdb4d2; }
  .subtitulos.largo { font-size: 1.0625rem; }
  .subtitulos.oculto { visibility: hidden; }
  .botonera { display: flex; gap: 2rem; justify-content: center; }
  .botonera .control { display: grid; justify-items: center; gap: .5rem; font-size: .8125rem; color: #bdb4d2; }
  .botonera button { width: 3.75rem; height: 3.75rem; border-radius: 50%; padding: 0; display: grid; place-items: center; border: 0; background: #ffffff1f; color: #fff; cursor: pointer; }
  .botonera button:hover { background: #ffffff33; }
  .botonera button.encendido { background: #fff; color: var(--noche); }
  .botonera button svg { width: 1.5rem; height: 1.5rem; }
  .botonera .colgar button { background: #d64539; }
  .botonera .colgar button:hover { background: #e4564a; }
  .botonera .colgar svg { transform: rotate(135deg); }
  .botonera .control span { pointer-events: none; }
  #conexion { bottom: auto !important; top: calc(.75rem + env(safe-area-inset-top, 0px)); }
  .solo-lector { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

const ICONOS = {
  telefono: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path class="tachado" d="M3 3l18 18" opacity="0"/></svg>`,
  cc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6" stroke-linecap="round"/></svg>`,
};

/** El perfil de la onda de identidad/index.html: el alto de cada barra, en porcentaje. */
const ONDA = [
  12, 21, 44, 22, 13, 37, 72, 100, 54, 30, 16, 34, 62, 83, 40, 24, 12, 20, 42, 61, 27, 15, 10,
];

/** La onda de voz. Quieta muestra el perfil; el script mueve cada barra con el volumen. */
export function onda(): string {
  const barras = ONDA.map(
    (p, i) => `<i data-p="${String(p)}" style="--p:${String(p)};--i:${String(i)}"></i>`,
  ).join("");
  return `<div class="barras" aria-hidden="true">${barras}</div>`;
}

export function paginaLlamada(inmobiliaria: string, agentId: string): string {
  const notas = [1, 2, 3, 4, 5, 6, 7]
    .map(
      (n) =>
        `<button type="button" data-nota="${String(n)}" aria-label="Nota ${String(n)} de 7">${String(n)}</button>`,
    )
    .join("");
  const nombre = `Postventa · ${escapar(inmobiliaria)}`;
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`Llamada a postventa · ${inmobiliaria}`, `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_CHAT}${ESTILOS_CELULAR}${ESTILOS_LLAMADA}`, '<meta name="theme-color" content="#211939">')}
</head>
<body class="inicio">
<main class="celular">
  <header class="cab-chat">
    <span class="avatar-chat marca" aria-hidden="true">${torre(26)}</span>
    <div class="quien"><b>${nombre}</b><small>en línea</small></div>
    <div class="control" id="ctrl-llamar"><button id="llamar" class="icono llamar" type="button">${ICONOS_CHAT.telefono}<span id="llamar-texto">Llamar</span></button></div>
  </header>
  <div id="hilo" class="hilo" role="log" aria-label="Conversación con postventa">
    <p class="sistema">Llama y cuenta qué pasó en tu departamento.</p>
    <div class="despues">
      <div class="aviso" id="aviso" role="status"></div>
      <div class="encuesta" id="encuesta" hidden>
        <div id="encuesta-pregunta">¿Qué tan útil fue la llamada?</div>
        <div class="notas">${notas}</div>
        <small>1 = nada útil, 7 = muy útil</small>
      </div>
      <div id="siguiente"></div>
    </div>
  </div>
</main>
<section class="en-curso" aria-label="Llamada en curso">
  <div class="quien-llama">
    <span class="avatar-grande" aria-hidden="true">${torre(40)}</span>
    <b>${nombre}</b>
    <div class="estado" id="estado">Llamando…</div>
    <div class="modo-voz" id="titulo"></div>
  </div>
  <div class="voz-puntos"><canvas data-puntos="voz" aria-hidden="true"></canvas>${onda()}</div>
  <div class="subtitulos" id="subtitulos" aria-live="polite"><small id="sub-quien"></small><span id="sub-texto"></span></div>
  <div class="botonera">
    <div class="control" id="ctrl-mic" hidden><button id="mic" type="button" aria-pressed="false" aria-label="Silenciar">${ICONOS.mic}</button><span id="mic-texto">Silenciar</span></div>
    <div class="control" id="ctrl-cc" hidden><button id="cc" class="encendido" type="button" aria-pressed="true" aria-label="Subtítulos">${ICONOS.cc}</button><span>Subtítulos</span></div>
    <div class="control colgar" id="ctrl-colgar" hidden><button id="colgar" type="button" aria-label="Colgar">${ICONOS.telefono}</button><span>Colgar</span></div>
  </div>
</section>
<script>${SCRIPT_CONEXION}</script>
<script type="module">${scriptLlamada(agentId)}</script>
<script type="module">${scriptParticulas()}</script>
</body>
</html>`;
}
