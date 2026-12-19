// /llamada: simulador de llamada a pantalla completa. Conecta el micrófono del navegador
// con el agente de ElevenLabs (SDK @elevenlabs/client). Con ?prueba simula la conversación
// para ver la interfaz sin agente.

import { escapar } from "./comun.ts";
import { scriptLlamada } from "./llamada-script.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";

const ESTILOS = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #f9fafb; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #1e293b 0%, #0b1120 55%, #05070d 100%); }
  .pantalla { height: 100%; display: grid; grid-template-rows: auto 1fr auto; padding: max(24px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom)); }
  .arriba { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #94a3b8; min-height: 24px; }
  .arriba a { color: inherit; text-decoration: none; }
  .hd { border: 1px solid #334155; border-radius: 5px; padding: 0 6px; font-size: 11px; font-weight: 600; letter-spacing: .05em; }
  .centro { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; min-height: 0; }
  .estado { font-size: 17px; color: #cbd5e1; font-variant-numeric: tabular-nums; min-height: 26px; }
  .avatar-caja { position: relative; width: 168px; height: 168px; display: grid; place-items: center; margin: 18px 0 8px; }
  .halo { position: absolute; inset: 0; border-radius: 50%; background: #22c55e; opacity: 0; transform: scale(1); }
  .halo.dos { background: #22c55e; }
  .anillo { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #22c55e88; opacity: 0; }
  .llamando .anillo { animation: anillo 1.8s ease-out infinite; }
  .llamando .anillo.b { animation-delay: .6s; }
  .llamando .anillo.c { animation-delay: 1.2s; }
  @keyframes anillo { from { transform: scale(.85); opacity: .9; } to { transform: scale(1.7); opacity: 0; } }
  .avatar { position: relative; width: 140px; height: 140px; border-radius: 50%; display: grid; place-items: center;
    background: linear-gradient(145deg, #16a34a, #0f766e); box-shadow: 0 18px 50px #0009; }
  .avatar svg { width: 64px; height: 64px; }
  h1 { font-size: 30px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
  .sub { color: #94a3b8; margin: -6px 0 0; }
  .barras { display: flex; gap: 5px; align-items: center; height: 34px; margin-top: 6px; opacity: 0; transition: opacity .3s; }
  .en-llamada .barras { opacity: 1; }
  .barras i { width: 5px; height: 6px; border-radius: 3px; background: #e2e8f0; transition: height .08s; }
  .subtitulos { max-width: 640px; min-height: 76px; margin-top: 10px; font-size: 19px; line-height: 1.4; color: #e2e8f0; }
  .subtitulos small { display: block; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
  .subtitulos.oculto { visibility: hidden; }
  .aviso { color: #fca5a5; font-size: 14px; max-width: 420px; min-height: 20px; }
  .aviso a { color: #fecaca; }
  .encuesta { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 15px; }
  .encuesta .notas { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .encuesta button { font: inherit; font-weight: 600; width: 40px; height: 40px; border-radius: 50%; border: 1px solid #ffffff44; background: #ffffff14; color: inherit; cursor: pointer; }
  .encuesta button.elegida { background: #22c55e; border-color: #22c55e; color: #052e16; }
  .encuesta small { opacity: .6; }
  .abajo { display: flex; justify-content: center; align-items: flex-end; gap: 34px; }
  .control { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; color: #cbd5e1; }
  .control button { width: 64px; height: 64px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
    background: #ffffff1f; color: #fff; transition: transform .1s, background .2s; backdrop-filter: blur(8px); }
  .control button:active { transform: scale(.93); }
  .control button.encendido { background: #f8fafc; color: #0f172a; }
  .control button svg { width: 28px; height: 28px; }
  .control.grande button { width: 76px; height: 76px; }
  .verde button { background: #22c55e; }
  .rojo button { background: #ef4444; }
  .rojo button svg { transform: rotate(135deg); }
  .completa { background: none; border: 0; color: inherit; font-size: 18px; cursor: pointer; padding: 0 0 0 8px; vertical-align: middle; }
  [hidden] { display: none !important; }
`;

const ICONOS = {
  agente: `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`,
  telefono: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path class="tachado" d="M3 3l18 18" opacity="0"/></svg>`,
  cc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6" stroke-linecap="round"/></svg>`,
};

export function paginaLlamada(inmobiliaria: string, agentId: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1120">
<title>Llamada · Postventa ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}</style>
</head>
<body class="inicio">
  <div class="pantalla">
    <div class="arriba">
      <a href="/agenda" target="_blank" rel="noopener">Ver agenda ↗</a>
      <span><span class="hd">HD</span> <button id="completa" class="completa" type="button" aria-label="Pantalla completa" title="Pantalla completa">⛶</button></span>
    </div>
    <div class="centro">
      <div class="estado" id="estado">Asistente virtual</div>
      <div class="avatar-caja">
        <div class="anillo a"></div><div class="anillo b"></div><div class="anillo c"></div>
        <div class="halo" id="halo"></div>
        <div class="avatar">${ICONOS.agente}</div>
      </div>
      <h1>Postventa</h1>
      <p class="sub">${escapar(inmobiliaria)}</p>
      <div class="barras" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="subtitulos" id="subtitulos" aria-live="polite"><small id="sub-quien"></small><span id="sub-texto"></span></div>
      <div class="aviso" id="aviso"></div>
      <div class="encuesta" id="encuesta" hidden>
        <div id="encuesta-pregunta">¿Qué tan útil fue la llamada?</div>
        <div class="notas">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" data-nota="${String(n)}">${String(n)}</button>`).join("")}</div>
        <small>1 = nada útil · 7 = muy útil</small>
      </div>
    </div>
    <div class="abajo">
      <div class="control" id="ctrl-mic" hidden><button id="mic" type="button" aria-label="Silenciar">${ICONOS.mic}</button><span id="mic-texto">Silenciar</span></div>
      <div class="control grande verde" id="ctrl-llamar"><button id="llamar" type="button" aria-label="Llamar">${ICONOS.telefono}</button><span id="llamar-texto">Llamar</span></div>
      <div class="control grande rojo" id="ctrl-colgar" hidden><button id="colgar" type="button" aria-label="Colgar">${ICONOS.telefono}</button><span>Colgar</span></div>
      <div class="control" id="ctrl-cc" hidden><button id="cc" class="encendido" type="button" aria-label="Subtítulos">${ICONOS.cc}</button><span>Subtítulos</span></div>
    </div>
  </div>
<script>${SCRIPT_CONEXION}</script>
<script type="module">${scriptLlamada(agentId)}</script>
</body>
</html>`;
}
