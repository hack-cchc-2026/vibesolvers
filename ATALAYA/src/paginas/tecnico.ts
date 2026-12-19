// /tecnico: el celular del técnico. Cuando el agente necesita confirmar una hora, suena;
// al contestar habla por voz con el agente «técnico» de ElevenLabs, que le cuenta a qué va y le
// pregunta si puede. «Sí, puedo» / «No puedo» aparecen solo si no conecta el audio. ?id=jorge recibe solo las llamadas de Jorge; sin id,
// las de todo el equipo. El script del navegador está en tecnico-script.ts.

import { EQUIPO } from "../datos/demo.ts";
import { TODOS } from "../dominio/consultas.ts";
import type { Tecnico } from "../dominio/tipos.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";
import { ESTILOS_TELEFONO, onda } from "./llamada.ts";
import { cabezaHtml } from "./marco.ts";
import { firma } from "./marca.ts";
import { scriptTecnico } from "./tecnico-script.ts";

const ESTILOS_TECNICO = `
  body { transition: background-color .5s; }
  body.sonando { background: var(--iris); --tenue: #fff; }
  .pantalla { max-width: 34rem; }
  .linea { display: inline-flex; align-items: center; gap: .5rem; }
  .linea::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #5cca94; }
  body.inactivo .si-activo, body:not(.inactivo) .si-inactivo, body:not(.espera) .si-espera { display: none; }
  .arriba > span:last-child { display: flex; gap: 1rem; }
  .centro { min-height: 0; overflow-y: auto; margin-right: -.75rem; padding: 1.25rem .75rem 1rem 0; display: grid; align-items: safe center; }
  .vista { display: none; width: 100%; }
  body.inactivo .v-inactivo, body.espera .v-espera, body.sonando .v-llamada, body.en_curso .v-llamada,
  body.final .v-llamada, body.perdida .v-perdida { display: grid; gap: .875rem; }
  h1 { font-size: 2rem; line-height: 1.1; }
  p { margin: 0; }
  .nota { color: var(--claro); border: 0; padding: 0; font-size: 1rem; line-height: 1.5; max-width: 42ch; }
  .nota.chica { font-size: .9rem; color: var(--tenue); }
  .nota b { color: #fff; font-weight: 600; }
  .nota code { background: #ffffff1a; color: #fff; }
  .paso { font-weight: 600; margin-top: .5rem; }
  .elegir { display: grid; grid-template-columns: 1fr 1fr; gap: .4375rem; }
  .elegir a { min-width: 0; display: flex; flex-direction: column; justify-content: center; min-height: 2.75rem; color: #fff; text-decoration: none; border: 1px solid #ffffff45; border-radius: var(--radio-chico); padding: .25rem .75rem; font-size: .9375rem; line-height: 1.3; font-weight: 500; }
  .elegir a:hover { background: #ffffff1a; }
  .elegir a.activo { background: #fff; color: var(--noche); border-color: #fff; }
  .elegir a small { display: block; color: inherit; opacity: .75; font-size: .78125rem; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .reloj { font: 700 clamp(4.5rem, 22vw, 6.75rem)/1 var(--display); letter-spacing: -.045em; font-variant-numeric: tabular-nums; }
  .fecha { font-size: 1.1875rem; color: var(--claro); }
  .dueno { margin: 1.25rem 0 0; font-size: 1.125rem; font-weight: 600; }
  .v-llamada .sub { color: var(--claro); margin: -.375rem 0 0; }
  .para { font-size: 1rem; color: var(--claro); }
  .para span:first-child { color: #fff; font-weight: 600; }
  .barras { gap: 5px; height: 64px; margin: .25rem 0; }
  .barras i { width: 7px; }
  body.sonando .barras { height: 112px; margin: 1rem 0; }
  body.sonando .barras i { animation: marcar 1.6s ease-in-out infinite; animation-delay: calc(var(--i) * 60ms); }
  body.final .barras, body.sin-voz .barras { display: none; }
  .modo { font-size: 1rem; font-weight: 600; color: var(--sol); }
  .modo:empty { display: none; }
  .subtitulos { font: 600 1.25rem/1.36 var(--display); text-wrap: pretty; }
  .subtitulos:empty { display: none; }
  .subtitulos.largo { font-size: 1.0625rem; }
  .subtitulos small { display: block; font: 600 .9375rem/1.4 var(--texto); color: var(--tenue); }
  .sin-audio { font: 600 1rem/1.2 var(--texto); justify-self: start; padding: .75rem 1.125rem; border-radius: 999px; border: 0; background: var(--sol); color: var(--noche); cursor: pointer; }
  body.en_curso h1 { font-size: 1.375rem; }
  body.en_curso .sub, body.final .sub, body.final h1, body.final .para { display: none; }
  body.final .subtitulos { order: 1; }
  body.en_curso .v-llamada, body.final .v-llamada { align-self: start; gap: .625rem; }
  body.final .estado { font: 700 1.5rem/1.2 var(--display); color: #fff; }
  .tarjeta { margin: .25rem 0 0; background: var(--papel); border: 0; color: var(--noche); padding: 1rem 1.125rem; animation: subir .35s ease-out; }
  @keyframes subir { from { transform: translateY(16px); opacity: 0; } }
  .tarjeta > small { display: block; font-size: .875rem; font-weight: 600; color: #39299c; }
  .tarjeta.mal > small { color: #b9342a; }
  .tarjeta > b { display: block; font: 700 1.1875rem/1.25 var(--display); margin: .125rem 0 .625rem; }
  .tarjeta dl { display: grid; grid-template-columns: 5.75rem minmax(0, 1fr); gap: .375rem .75rem; margin: 0; font-size: .9375rem; line-height: 1.4; }
  .tarjeta dt { color: #5b5470; }
  .tarjeta dd { margin: 0; }
  .abajo { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; min-height: 3.75rem; align-items: center; }
  .control button { width: 100%; min-height: 3.75rem; }
  #b-colgar, .abajo > .unico { grid-column: 1 / -1; }
  .incrustada .arriba a { display: none; }
  @media (max-height: 700px) { .centro { padding-block: .75rem; } .reloj { font-size: 4.5rem; } h1 { font-size: 1.625rem; } }
`;

const TELEFONO = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const CRUZ = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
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
${cabezaHtml(`Teléfono del técnico · ${inmobiliaria}`, `${ESTILOS}${ESTILOS_TELEFONO}${ESTILOS_TECNICO}`, '<meta name="theme-color" content="#211939">')}
</head>
<body class="inactivo">
  <div class="pantalla">
    <div class="arriba"><span class="si-inactivo">${firma(148)}</span><span class="linea si-activo">En línea</span><span><a href="/cierre" target="_blank" rel="noopener">Cerrar visitas</a><a href="/agenda" target="_blank" rel="noopener">Ver la agenda</a></span></div>
    <main class="centro">
      <div class="vista v-inactivo">
        <h1>Teléfono del técnico</h1>
        <p class="nota">Cuando el asistente agenda una visita, llama aquí para confirmar la hora. Contestas hablando, como en cualquier llamada.</p>
        <div class="paso" id="paso-elegir">1. Elige quién contesta</div>
        <div class="elegir" role="group" aria-labelledby="paso-elegir">${opciones}</div>
        <p class="nota chica">Para usar otro celular, abre <code>${escapar(host)}/tecnico</code></p>
      </div>
      <div class="vista v-espera">
        <div class="reloj" id="reloj"></div>
        <div class="fecha" id="fecha"></div>
        <p class="dueno">Esperando llamadas para <span id="dueno">todo el equipo</span></p>
        <p class="nota">Deja esta pantalla abierta. La llamada de prueba usa una visita de ejemplo: sirve para comprobar que se escucha y no agenda nada.</p>
      </div>
      <div class="vista v-llamada">
        <div class="estado" id="estado" role="status"></div>
        <h1>${escapar(agente)}, asistente de postventa</h1>
        <p class="sub">Inteligencia artificial de ${escapar(inmobiliaria)}</p>
        <div class="para">Para <span id="quien"></span><span id="empresa"></span></div>
        ${onda()}
        <div class="modo" id="modo"></div>
        <button class="sin-audio" id="sin-audio" type="button" hidden>¿No escuchas? Activa el sonido</button>
        <div class="subtitulos" id="subtitulos" aria-live="polite"></div>
        <div class="tarjeta" id="tarjeta" hidden></div>
      </div>
      <div class="vista v-perdida">
        <h1>Llamada perdida</h1>
        <p class="nota">${escapar(agente)} llamó desde postventa de ${escapar(inmobiliaria)} y nadie contestó. La visita no quedó confirmada.</p>
      </div>
    </main>
    <div class="abajo">
      <div class="unico si-inactivo"><div class="paso">2. Activa el teléfono</div><p class="nota chica">El navegador pedirá el micrófono. Con la página abierta y sin activar, el teléfono no suena y la llamada se pierde.</p></div>
      <div class="control sol unico si-inactivo"><button id="activar" type="button">Activar teléfono</button></div>
      <div class="control unico si-espera"><button id="probar" type="button">${TELEFONO}Hacer una llamada de prueba</button></div>
      <div class="control" id="b-rechazar" hidden><button type="button">${TELEFONO.replace("<svg", '<svg class="girado"')}Rechazar</button></div>
      <div class="control sol" id="b-contestar" hidden><button type="button">${TELEFONO}Contestar</button></div>
      <div class="control" id="b-nopuedo" hidden><button type="button">${CRUZ}No puedo</button></div>
      <div class="control sol" id="b-puedo" hidden><button type="button">${CHECK}Sí, puedo</button></div>
      <div class="control colgar" id="b-colgar" hidden><button type="button">${TELEFONO}Colgar</button></div>
    </div>
  </div>
<script>${SCRIPT_CONEXION}</script>
<script type="module">${scriptTecnico(agenteTecnico, agente)}</script>
</body>
</html>`;
}
