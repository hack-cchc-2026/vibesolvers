// /llamada: simulador de llamada a pantalla completa. Conecta el micrófono del navegador
// con el agente de ElevenLabs (SDK @elevenlabs/client). Con ?prueba simula la conversación
// para ver la interfaz sin agente. La onda es la de la pieza de voz de identidad/: en Sol
// cuando habla el asistente, en blanco cuando te escucha.

import { ESTILOS, escapar } from "./comun.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";
import { scriptLlamada } from "./llamada-script.ts";
import { cabezaHtml } from "./marco.ts";
import { firma } from "./marca.ts";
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

const ESTILOS_LLAMADA = `
  .pantalla { max-width: 76rem; }
  .arriba > span { display: flex; align-items: center; gap: .75rem; }
  .completa { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; padding: 0; border: 1px solid #ffffff3d; border-radius: var(--radio-chico); background: none; color: #fff; cursor: pointer; }
  .completa:hover { background: #ffffff1a; }
  .completa svg { width: 1.1rem; height: 1.1rem; }
  .centro { display: grid; grid-template-rows: minmax(0, 1fr) auto minmax(0, 2fr); gap: clamp(1rem, 3.5vh, 2.25rem); min-height: 0; padding: 1rem 0; }
  .titular { align-self: end; }
  .estado { margin-bottom: .375rem; }
  h1 { font-size: clamp(2rem, 4.4vw, 3.75rem); line-height: 1.06; max-width: 18ch; }
  .en-llamada h1, .llamando h1 { font-size: clamp(1.375rem, 2.4vw, 2rem); max-width: none; }
  .voz-puntos { position: relative; display: flex; align-items: center; height: clamp(100px, 22vh, 230px); }
  .voz-puntos canvas { position: absolute; left: 0; top: 0; height: 100%; width: min(100%, calc(clamp(100px, 22vh, 230px) * 1.4)); }
  .voz-puntos canvas.listo + .barras { visibility: hidden; }
  .barras { gap: clamp(4px, 1.5vw, 24px); height: clamp(72px, 20vh, 200px); }
  .barras i { width: clamp(5px, 1.1vw, 18px); }
  .llamando .barras i { animation: marcar 1.6s ease-in-out infinite; animation-delay: calc(var(--i) * 60ms); }
  .terminada .barras i { height: 7%; background: #ffffff5c; }
  .detalle { min-height: 0; overflow-y: auto; }
  .inicio .subtitulos, .terminada .subtitulos, body:not(.inicio) .ayuda, body:not(.terminada) .despues { display: none; }
  .ayuda { max-width: 46ch; font-size: 1.125rem; line-height: 1.5; color: var(--claro); }
  .ayuda p { margin: 0 0 .75rem; }
  .ayuda .ficticio { font-size: .9375rem; color: var(--tenue); }
  .subtitulos { max-width: 40ch; font-family: var(--display); font-size: clamp(1.375rem, 2.6vw, 2.5rem); font-weight: 400; line-height: 1.22; letter-spacing: -.01em; text-wrap: pretty; }
  .subtitulos.largo { font-size: clamp(1.1875rem, 2vw, 2rem); max-width: 50ch; }
  .subtitulos small { display: block; font: 400 .75rem/1.3 var(--mono); text-transform: uppercase; letter-spacing: .03em; color: var(--sol); margin-bottom: .375rem; }
  .subtitulos.de-ti small { color: var(--tenue); }
  .subtitulos.oculto { visibility: hidden; }
  .aviso { max-width: 52ch; font-size: 1.125rem; line-height: 1.5; }
  .aviso:empty { display: none; }
  .aviso a, .despues a { color: var(--sol); }
  .despues { display: grid; gap: 1.25rem; font-size: 1.0625rem; color: var(--claro); }
  .encuesta { display: grid; gap: .625rem; justify-items: start; }
  .encuesta > div:first-child { font: 500 1.25rem/1.3 var(--display); color: #fff; }
  .encuesta .notas { display: flex; gap: .5rem; flex-wrap: wrap; }
  .encuesta button { font: 600 1.0625rem/1 var(--texto); width: 2.75rem; height: 2.75rem; border-radius: var(--radio-chico); border: 1px solid #ffffff52; background: none; color: #fff; cursor: pointer; }
  .encuesta button:hover { background: #ffffff1f; }
  .encuesta button.elegida { background: var(--sol); border-color: var(--sol); color: var(--noche); }
  .encuesta small { color: var(--tenue); }
  .abajo { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; }
  .control button.encendido { background: #ffffff24; border-color: #ffffff70; }
  .control.sol button { padding: 0 1.75rem; }
  .control.colgar { order: 1; }
  #ctrl-mic { order: 2; }
  #ctrl-cc { order: 3; }
  .incrustada .completa { display: none; }
  @media (max-width: 560px) {
    .abajo { gap: .5rem; }
    .control button { padding: 0 .9375rem; gap: .4375rem; font-size: .9375rem; }
    .control.sol, .control.sol button { width: 100%; }
    .ayuda { font-size: 1.0625rem; }
  }
  @media (max-width: 400px) { .control:not(.sol) button { padding: 0 .75rem; gap: .375rem; font-size: .875rem; } .control:not(.sol) svg { width: 1.2rem; height: 1.2rem; } }
  @media (max-height: 560px) { .barras, .voz-puntos { height: 48px; } .centro { gap: .75rem; padding: .5rem 0; } h1 { font-size: 1.75rem; } }
`;

const ICONOS = {
  telefono: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path class="tachado" d="M3 3l18 18" opacity="0"/></svg>`,
  cc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6" stroke-linecap="round"/></svg>`,
  completa: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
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
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`Llamada a postventa · ${inmobiliaria}`, `${ESTILOS}${ESTILOS_TELEFONO}${ESTILOS_LLAMADA}`, '<meta name="theme-color" content="#211939">')}
</head>
<body class="inicio">
  <div class="pantalla">
    <div class="arriba">
      ${firma(148)}
      <span><a href="/agenda" target="_blank" rel="noopener">Ver la agenda</a>
      <button id="completa" class="completa" type="button" aria-label="Pantalla completa" title="Pantalla completa">${ICONOS.completa}</button></span>
    </div>
    <main class="centro">
      <div class="titular">
        <div class="estado" id="estado">Postventa ${escapar(inmobiliaria)}</div>
        <h1 id="titulo">¿Qué pasó en tu departamento?</h1>
      </div>
      <div class="voz-puntos"><canvas data-puntos="voz" aria-hidden="true"></canvas>${onda()}</div>
      <div class="detalle">
        <div class="ayuda">
          <p>Llama y cuéntalo con tus palabras. Por ejemplo: «Tengo una mancha de humedad en el dormitorio y está creciendo».</p>
          <p class="ficticio" id="ficticio">Es una demostración: usa un nombre, un departamento y un teléfono inventados. Contesta Javi, un asistente de inteligencia artificial, y el navegador te pedirá el micrófono.</p>
        </div>
        <div class="subtitulos" id="subtitulos" aria-live="polite"><small id="sub-quien"></small><span id="sub-texto"></span></div>
        <div class="despues">
          <div class="aviso" id="aviso" role="status"></div>
          <div class="encuesta" id="encuesta" hidden>
            <div id="encuesta-pregunta">¿Qué tan útil fue la llamada?</div>
            <div class="notas">${notas}</div>
            <small>1 = nada útil, 7 = muy útil</small>
          </div>
          <div id="siguiente">Mira cómo quedó el reclamo en <a href="/agenda" target="_blank" rel="noopener">la agenda</a>.</div>
        </div>
      </div>
    </main>
    <div class="abajo">
      <div class="control sol" id="ctrl-llamar"><button id="llamar" type="button">${ICONOS.telefono}<span id="llamar-texto">Llamar a postventa</span></button></div>
      <div class="control" id="ctrl-mic" hidden><button id="mic" type="button" aria-pressed="false">${ICONOS.mic}<span id="mic-texto">Silenciar</span></button></div>
      <div class="control colgar" id="ctrl-colgar" hidden><button id="colgar" type="button">${ICONOS.telefono}<span>Colgar</span></button></div>
      <div class="control" id="ctrl-cc" hidden><button id="cc" class="encendido" type="button" aria-pressed="true">${ICONOS.cc}<span>Subtítulos</span></button></div>
    </div>
  </div>
<script>${SCRIPT_CONEXION}</script>
<script type="module">${scriptLlamada(agentId)}</script>
<script type="module">${scriptParticulas()}</script>
</body>
</html>`;
}
