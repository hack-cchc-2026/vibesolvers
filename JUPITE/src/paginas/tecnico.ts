// /tecnico: el celular del técnico. Cuando el agente necesita confirmar una hora, suena;
// al contestar habla por voz con el agente «técnico» de ElevenLabs, que le cuenta a qué va y le
// pregunta si puede. «Sí, puedo» / «No puedo» aparecen solo si no conecta el audio. ?id=jorge recibe solo las llamadas de Jorge; sin id,
// las de todo el equipo. El script del navegador está en tecnico-script.ts.

import { EQUIPO } from "../datos/demo.ts";
import { TODOS } from "../dominio/consultas.ts";
import type { Tecnico } from "../dominio/tipos.ts";
import { escapar } from "./comun.ts";
import { scriptTecnico } from "./tecnico-script.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";

const ESTILOS = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #f9fafb; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #1f2a44 0%, #0b1120 55%, #05070d 100%); transition: background .6s; }
  body.sonando { background: radial-gradient(120% 90% at 50% 10%, #14532d 0%, #0b1120 60%, #05070d 100%); }
  .pantalla { height: 100%; display: grid; grid-template-rows: auto 1fr auto; padding: max(22px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom)); }
  .arriba { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #94a3b8; min-height: 24px; }
  .arriba a { color: inherit; text-decoration: none; }
  .linea { display: inline-flex; align-items: center; gap: 6px; }
  .linea::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 3px #22c55e33; }
  .centro { display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 12px; text-align: center; min-height: 0; overflow-y: auto; padding: 4px 0 10px; }
  .vista { display: none; flex-direction: column; align-items: center; gap: 12px; width: 100%; max-width: 520px; }
  body.inactivo .v-inactivo, body.espera .v-espera, body.sonando .v-llamada, body.en_curso .v-llamada,
  body.final .v-llamada, body.perdida .v-perdida { display: flex; }
  .reloj { font-size: 84px; font-weight: 300; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .fecha { color: #cbd5e1; font-size: 18px; }
  .dueno { margin-top: 26px; color: #94a3b8; font-size: 14px; }
  .dueno b { color: #e2e8f0; font-weight: 600; }
  .elegir { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 8px; }
  .elegir a { color: #e2e8f0; text-decoration: none; border: 1px solid #334155; border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .elegir a.activo { background: #f8fafc; color: #0f172a; border-color: #f8fafc; }
  .elegir a small { opacity: 0.7; font-size: 11px; }
  .avatar-caja { position: relative; width: 150px; height: 150px; display: grid; place-items: center; margin: 10px 0 6px; }
  .anillo { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #22c55e88; opacity: 0; }
  body.sonando .anillo { animation: anillo 1.6s ease-out infinite; }
  body.sonando .anillo.b { animation-delay: .53s; }
  body.sonando .anillo.c { animation-delay: 1.06s; }
  @keyframes anillo { from { transform: scale(.85); opacity: .9; } to { transform: scale(1.75); opacity: 0; } }
  .avatar { position: relative; width: 128px; height: 128px; border-radius: 50%; display: grid; place-items: center;
    background: linear-gradient(145deg, #16a34a, #0f766e); box-shadow: 0 18px 50px #0009; }
  body.sonando .avatar { animation: temblor 1.6s ease-in-out infinite; }
  @keyframes temblor { 0%, 60%, 100% { transform: rotate(0); } 64% { transform: rotate(-7deg); } 70% { transform: rotate(7deg); } 76% { transform: rotate(-5deg); } 82% { transform: rotate(4deg); } }
  .avatar svg { width: 58px; height: 58px; }
  h1 { font-size: 28px; font-weight: 600; margin: 0; letter-spacing: -.01em; }
  .sub { color: #94a3b8; margin: -6px 0 0; }
  .estado { font-size: 16px; color: #cbd5e1; font-variant-numeric: tabular-nums; min-height: 24px; }
  .para { font-size: 13px; color: #86efac; min-height: 18px; }
  .barras { display: flex; gap: 5px; align-items: center; height: 30px; opacity: 0; transition: opacity .3s; }
  body.en_curso .barras { opacity: 1; }
  .barras i { width: 5px; height: 6px; border-radius: 3px; background: #22c55e; transition: height .08s, background .2s; }
  .subtitulos { min-height: 96px; font-size: 18px; line-height: 1.42; color: #e2e8f0; padding: 0 6px; }
  .subtitulos small { display: block; font-size: 11.5px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
  .tarjeta { width: 100%; text-align: left; background: #ffffff12; border: 1px solid #ffffff22; border-radius: 16px; padding: 14px 16px;
    backdrop-filter: blur(10px); animation: sube .45s cubic-bezier(.2, 1.4, .4, 1); }
  .tarjeta small { color: #86efac; font-weight: 600; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; }
  .tarjeta b { display: block; font-size: 17px; margin: 2px 0 4px; }
  .tarjeta p { margin: 2px 0; color: #cbd5e1; font-size: 14px; }
  .tarjeta.mal small { color: #fca5a5; }
  @keyframes sube { from { transform: translateY(24px); opacity: 0; } }
  .abajo { display: flex; justify-content: center; align-items: flex-end; gap: 46px; min-height: 104px; }
  .control { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; color: #cbd5e1; }
  .control button { width: 74px; height: 74px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center;
    color: #fff; transition: transform .1s; }
  .control button:active { transform: scale(.92); }
  .control button svg { width: 32px; height: 32px; }
  .verde button { background: #22c55e; }
  body.sonando .verde button { animation: invita 1.2s ease-in-out infinite; }
  @keyframes invita { 50% { box-shadow: 0 0 0 12px #22c55e33; } }
  .rojo button { background: #ef4444; }
  .rojo.colgar button svg { transform: rotate(135deg); }
  .activar { font: inherit; font-size: 17px; font-weight: 600; padding: 14px 26px; border-radius: 999px; border: 0; background: #22c55e; color: #052e16; cursor: pointer; margin-top: 10px; }
  .nota { color: #94a3b8; font-size: 14px; max-width: 380px; }
  .nota b { font-family: ui-monospace, monospace; color: #e2e8f0; font-weight: 600; }
  .modo { font-size: 14px; color: #86efac; min-height: 20px; }
  .sin-audio { font: inherit; font-size: 15px; font-weight: 600; padding: 10px 18px; border-radius: 999px; border: 0; background: #facc15; color: #422006; cursor: pointer; }
  /* En la llamada todo más compacto: la ficha y los botones tienen que caber en un celular. */
  body.en_curso .vista, body.final .vista { gap: 8px; }
  body.en_curso .avatar-caja, body.final .avatar-caja { width: 76px; height: 76px; margin: 0; }
  body.en_curso .avatar, body.final .avatar { width: 68px; height: 68px; box-shadow: 0 10px 30px #0008; }
  body.en_curso .avatar svg, body.final .avatar svg { width: 32px; height: 32px; }
  body.en_curso h1, body.final h1 { font-size: 21px; }
  body.en_curso .subtitulos, body.final .subtitulos { min-height: 0; font-size: 16px; }
  body.en_curso .abajo, body.final .abajo { min-height: 0; }
  .tarjeta p { line-height: 1.35; }
  .probar { font: inherit; font-size: 15px; font-weight: 600; margin-top: 18px; padding: 11px 20px; border-radius: 999px; border: 1px solid #334155; background: #ffffff10; color: #e2e8f0; cursor: pointer; }
  .probar:disabled { opacity: .5; }
  [hidden] { display: none !important; }
`;

const TELEFONO = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const CRUZ = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const AGENTE = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`;

export function paginaTecnico(
  inmobiliaria: string,
  agente: string,
  host: string,
  agenteTecnico: string,
  equipo: readonly Tecnico[] = EQUIPO,
): string {
  const opciones = [{ id: TODOS, nombre: "Todo el equipo" }, ...equipo]
    .map(
      (t) =>
        `<a href="/tecnico${t.id === TODOS ? "" : `?id=${escapar(t.id)}`}" data-id="${escapar(t.id)}">${escapar(t.nombre)}${"empresa" in t && t.empresa ? ` <small>${escapar(t.empresa)}</small>` : ""}</a>`,
    )
    .join("");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1120">
<title>Teléfono del técnico · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}</style>
</head>
<body class="inactivo">
  <div class="pantalla">
    <div class="arriba"><span class="linea">En línea</span><span><a href="/cierre" target="_blank">Cerrar visitas ↗</a> · <a href="/agenda" target="_blank">Ver agenda ↗</a></span></div>
    <div class="centro">
      <div class="vista v-inactivo">
        <div class="avatar-caja"><div class="avatar">${TELEFONO.replace('fill="currentColor"', 'fill="#fff"')}</div></div>
        <h1>Teléfono del técnico</h1>
        <p class="nota">Aquí recibe el técnico la llamada del agente para confirmar la hora de la visita.</p>
        <div class="elegir">${opciones}</div>
        <button id="activar" class="activar" type="button">Activar teléfono</button>
        <p class="nota">Ábrelo en otro celular: <b>${escapar(host)}/tecnico</b></p>
      </div>
      <div class="vista v-espera">
        <div class="reloj" id="reloj"></div>
        <div class="fecha" id="fecha"></div>
        <p class="dueno">Postventa ${escapar(inmobiliaria)} · <b>esperando llamadas</b></p>
        <button id="probar" class="probar" type="button">📞 Llamada de prueba</button>
        <p class="nota">El agente te llama por una visita de ejemplo, sin cliente en línea: para probar que se escucha.</p>
      </div>
      <div class="vista v-llamada">
        <div class="avatar-caja"><span class="anillo"></span><span class="anillo b"></span><span class="anillo c"></span><div class="avatar">${AGENTE}</div></div>
        <h1>${escapar(agente)} · Postventa</h1>
        <p class="sub">${escapar(inmobiliaria)} · Agente IA</p>
        <div class="para">Para: <span id="quien"></span><span id="empresa"></span></div>
        <div class="estado" id="estado"></div>
        <div class="barras" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="modo" id="modo"></div>
        <button class="sin-audio" id="sin-audio" type="button" hidden>🔊 ¿No escuchas? Toca aquí</button>
        <div class="subtitulos" id="subtitulos"></div>
        <div class="tarjeta" id="tarjeta" hidden></div>
      </div>
      <div class="vista v-perdida">
        <div class="avatar-caja"><div class="avatar" style="background:#7f1d1d">${TELEFONO.replace('fill="currentColor"', 'fill="#fff"')}</div></div>
        <h1>Llamada perdida</h1>
        <p class="sub">${escapar(agente)} · Postventa ${escapar(inmobiliaria)}</p>
      </div>
    </div>
    <div class="abajo">
      <div class="control rojo colgar" id="b-rechazar" hidden><button type="button" aria-label="Rechazar">${TELEFONO}</button>Rechazar</div>
      <div class="control verde" id="b-contestar" hidden><button type="button" aria-label="Contestar">${TELEFONO}</button>Contestar</div>
      <div class="control rojo colgar" id="b-colgar" hidden><button type="button" aria-label="Colgar">${TELEFONO}</button>Colgar</div>
      <div class="control rojo" id="b-nopuedo" hidden><button type="button" aria-label="No puedo">${CRUZ}</button>No puedo</div>
      <div class="control verde" id="b-puedo" hidden><button type="button" aria-label="Sí, puedo">${CHECK}</button>Sí, puedo</div>
    </div>
  </div>
<script>${SCRIPT_CONEXION}</script>
<script type="module">${scriptTecnico(agenteTecnico, agente)}</script>
</body>
</html>`;
}
