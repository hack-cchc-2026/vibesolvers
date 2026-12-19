// Agenda en vivo del equipo de postventa. Parte vacía; cada reclamo o visita nueva la
// crea un cursor «Agente IA» que usa la página como una persona (ver agenda-script.ts).

import { EQUIPO } from "../datos/demo.ts";
import type { Tecnico } from "../dominio/tipos.ts";
import { CAMPOS_NOTAS, type CampoNota } from "../dominio/llamada.ts";
import { SCRIPT_AGENDA } from "./agenda-script.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";

const ESTILOS_AGENDA = `
  body { padding-top: 0; max-width: 1500px; }
  .principal { display: grid; gap: 18px; align-items: start; }
  @media (min-width: 1180px) { .principal { grid-template-columns: minmax(0, 1fr) 370px; } }
  .en-vivo { border: 1px solid var(--borde); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
  @media (min-width: 1180px) { .en-vivo { position: sticky; top: 92px; max-height: calc(100vh - 110px); } }
  .vivo-cab { display: flex; align-items: center; gap: 8px; font-size: 15px; }
  .vivo-cab b { font-weight: 600; }
  #vivo-reloj { margin-left: auto; font-variant-numeric: tabular-nums; opacity: .8; }
  .punto { width: 10px; height: 10px; border-radius: 50%; background: #6b7280; flex: none; }
  .en-vivo.sonando .punto { background: #f59e0b; animation: latido 1s ease-in-out infinite; }
  .en-vivo.en_curso .punto { background: #ef4444; animation: latido 1.2s ease-in-out infinite; }
  @keyframes latido { 50% { box-shadow: 0 0 0 6px #ef444433; } }
  .vivo-ayuda { margin: 0; font-size: 13px; opacity: .7; }
  .vivo-ayuda b { font-family: ui-monospace, monospace; font-weight: 600; }
  .en-vivo h3 { margin: 0; font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; opacity: .55; }
  .ficha { display: grid; grid-template-columns: 78px 1fr; gap: 6px 10px; align-items: center; font-size: 13px; }
  .ficha label { opacity: .65; }
  .ficha .valor { min-height: 30px; border: 1px solid var(--borde); border-radius: 7px; padding: 4px 9px; background: var(--suave); }
  .ficha .valor:empty::before { content: "—"; opacity: .35; }
  .ficha .valor.enfoco { border-color: #16a34a; box-shadow: 0 0 0 3px #16a34a33; }
  .ficha .valor.enfoco::after { content: "|"; margin-left: 1px; animation: parpadeo .8s steps(1) infinite; }
  .ficha .valor.seleccion { background: #2563eb55; }
  .transcripcion { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 120px; max-height: 46vh; padding-right: 4px; }
  .transcripcion .vacio { font-size: 13px; }
  .burbuja { max-width: 88%; padding: 6px 10px; border-radius: 12px; font-size: 13.5px; line-height: 1.4; animation: entra .25s ease-out; }
  .burbuja small { display: block; font-size: 11px; opacity: .6; margin-bottom: 1px; }
  .burbuja.ai { align-self: flex-start; background: #16a34a26; border-bottom-left-radius: 4px; }
  .burbuja.user { align-self: flex-end; background: var(--suave); border: 1px solid var(--borde); border-bottom-right-radius: 4px; }
  @keyframes entra { from { transform: translateY(6px); opacity: 0; } }
  .barra { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between;
    gap: 16px; flex-wrap: wrap; padding: 14px 0; background: Canvas; border-bottom: 1px solid var(--borde); margin-bottom: 16px; }
  .agente { display: flex; align-items: center; gap: 12px; }
  .icono { position: relative; width: 48px; height: 48px; border-radius: 50%; background: #111827; color: #fff;
    display: grid; place-items: center; flex: none; }
  .icono svg { width: 26px; height: 26px; }
  .icono::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid #22c55e; opacity: .5; }
  .agente.activo .icono::after { animation: pulso 0.9s ease-out infinite; opacity: 1; }
  @keyframes pulso { from { transform: scale(1); opacity: 1; } to { transform: scale(1.45); opacity: 0; } }
  .agente strong { display: block; font-size: 16px; }
  #estado-agente { font-size: 13.5px; opacity: .75; }
  .agente.activo #estado-agente { opacity: 1; font-weight: 600; }
  .equipo { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); border: 1px solid var(--borde);
    border-radius: 10px; overflow: hidden; margin-bottom: 14px; }
  .equipo-titulo { font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; opacity: .55; margin: 0 0 6px; }
  .persona { display: flex; align-items: center; gap: 10px; padding: 10px 12px; box-shadow: inset -1px 0 var(--borde); transition: background .25s; }
  .persona.activa { background: #16a34a1f; }
  .avatar { position: relative; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; flex: none;
    color: #fff; font-size: 12.5px; font-weight: 700; letter-spacing: .02em; }
  .avatar::after { content: ""; position: absolute; right: -1px; bottom: -1px; width: 10px; height: 10px; border-radius: 50%;
    background: #22c55e; box-shadow: 0 0 0 2px Canvas; }
  .persona .datos { min-width: 0; }
  .persona b { display: block; font-size: 13.5px; font-weight: 600; }
  .persona small { display: block; font-size: 12px; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .carga { margin-left: auto; flex: none; font-size: 12px; font-variant-numeric: tabular-nums; padding: 2px 8px; border-radius: 6px;
    background: var(--suave); border: 1px solid var(--borde); }
  .carga.sube { animation: sube .6s ease-out; }
  @keyframes sube { 40% { transform: scale(1.25); background: #16a34a; color: #fff; } }
  .boton-sutil { font-size: 13px; padding: 5px 10px; opacity: .8; }
  .reclamo a.traza { font-size: 12px; opacity: .7; }
  button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--borde); background: var(--suave); cursor: pointer; }
  .tabla { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; min-width: 760px; table-layout: fixed; }
  th, td { border: 1px solid var(--borde); padding: 6px; vertical-align: top; text-align: left; }
  th { font-weight: 600; background: var(--suave); }
  th.hora, td.hora { width: 96px; white-space: nowrap; font-weight: 600; }
  td { height: 78px; }
  td.cerrado { background: repeating-linear-gradient(45deg, transparent 0 6px, var(--suave) 6px 12px); }
  td.pasado { background: var(--suave); }
  .visita { border-radius: 8px; padding: 5px 8px; font-size: 12.5px; color: #fff; margin-bottom: 4px; line-height: 1.35; }
  .visita b { display: block; font-size: 13px; }
  .pendiente { visibility: hidden; }
  .nueva { animation: aparece .45s cubic-bezier(.2, 1.6, .4, 1), brillo 1.2s ease-in-out .45s 2; }
  @keyframes aparece { from { transform: scale(.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @keyframes brillo { 50% { box-shadow: 0 0 0 5px #22c55e99; } }
  .titulo-reclamos { display: flex; align-items: center; justify-content: space-between; margin: 22px 0 10px; }
  h2 { font-size: 17px; margin: 0; }
  .primario { background: #16a34a; color: #fff; border-color: #16a34a; }
  .encima { outline: 2px solid #16a34a; outline-offset: -2px; background-color: #16a34a1f !important; }
  .presionado { transform: scale(.96); }
  .reclamos { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .reclamo { border: 1px solid var(--borde); border-radius: 8px; padding: 10px; font-size: 13.5px; }
  .etiqueta { display: inline-block; font-size: 11.5px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--borde); }
  .alta { border-color: #d33; color: #d33; }
  .vacio { opacity: .6; }
  [hidden] { display: none !important; }
  .llamar { margin-left: 6px; flex: none; width: 30px; height: 30px; padding: 0; border-radius: 50%; display: grid; place-items: center; color: #16a34a; }
  .llamar svg { width: 15px; height: 15px; }
  .llamar.sonando { background: #16a34a; color: #fff; border-color: #16a34a; animation: invita 1s ease-in-out infinite; }
  @keyframes invita { 50% { box-shadow: 0 0 0 7px #16a34a33; } }
  .tel { border: 1px solid #16a34a; border-radius: 12px; padding: 11px 12px; background: #16a34a14; display: flex; flex-direction: column; gap: 8px;
    animation: aparece .45s cubic-bezier(.2, 1.6, .4, 1); }
  .tel.mal { border-color: #ef4444; background: #ef444414; }
  .tel-cab { display: flex; align-items: center; gap: 10px; }
  .tel-cab small { display: block; font-size: 11.5px; opacity: .65; }
  .tel-cab b { font-size: 15px; }
  .tel-avatar { position: relative; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 12.5px; font-weight: 700; flex: none; }
  .tel.sonando .tel-avatar::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid #16a34a; animation: pulso 1s ease-out infinite; }
  .tel-reloj { margin-left: auto; font-variant-numeric: tabular-nums; font-size: 13px; opacity: .8; }
  .tel-estado { font-size: 13.5px; font-weight: 600; }
  .tel.sonando .tel-estado::before { content: "📞 "; display: inline-block; animation: timbre .5s ease-in-out infinite alternate; }
  @keyframes timbre { from { transform: rotate(-14deg); } to { transform: rotate(14deg); } }
  .tel-dialogo { display: flex; flex-direction: column; gap: 6px; }
  .tel-dialogo:empty { display: none; }
  .tel .burbuja { max-width: 94%; }
  .tel .burbuja.tecnico { align-self: flex-end; background: var(--suave); border: 1px solid var(--borde); border-bottom-right-radius: 4px; }
  .selector { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px; }
  .selector span { font-size: 12px; padding: 3px 8px; border-radius: 6px; border: 1px solid var(--borde); background: var(--suave); transition: background .15s; }
  .selector span.elegido { background: #16a34a; color: #fff; border-color: #16a34a; }
  h2 small { font-size: 13px; font-weight: 400; }
  .ficha-cab { display: flex; align-items: center; gap: 8px; }
  .chip { font-size: 11px; letter-spacing: 0; text-transform: none; font-weight: 600; padding: 1px 8px; border-radius: 999px; opacity: 1; }
  .chip.borrador { background: #f59e0b26; color: #b45309; border: 1px dashed #f59e0b; }
  .chip.confirmado { background: #16a34a26; color: #15803d; border: 1px solid #16a34a; }
  @media (prefers-color-scheme: dark) { .chip.borrador { color: #fbbf24; } .chip.confirmado { color: #4ade80; } }
  .ficha.borrador .valor:not(:empty) { border-style: dashed; }
  .persona .empresa { font-weight: 600; opacity: 0.8; }
  .garantia { margin-top: 4px; font-size: 12.5px; padding: 4px 8px; border-radius: 6px; background: #2563eb14; }
  .garantia.no { background: #dc26261a; }
  .revisado { margin-top: 4px; font-size: 12.5px; padding: 4px 8px; border-radius: 6px; background: var(--suave); }
  .resuelto { color: #15803d; font-weight: 600; }
  @media (prefers-color-scheme: dark) { .resuelto { color: #4ade80; } }
  .contacto { border: 1px solid var(--borde); border-left: 4px solid var(--color, #6b7280); border-radius: 8px; padding: 10px; font-size: 13.5px; }
  .contacto .plazo { font-variant-numeric: tabular-nums; font-weight: 600; }
  #cursor { position: fixed; left: 0; top: 0; z-index: 30; pointer-events: none; opacity: 0; transition: opacity .3s; will-change: transform; }
  #cursor.visible { opacity: 1; }
  #cursor svg { width: 24px; height: 24px; display: block; filter: drop-shadow(0 2px 3px #0007); transform-origin: 3px 2px; transition: transform .1s; }
  #cursor.apretando svg { transform: scale(.8); }
  #cursor .nombre { position: absolute; left: 18px; top: 22px; background: #16a34a; color: #fff; font-size: 12px; font-weight: 600;
    padding: 2px 9px; border-radius: 999px; white-space: nowrap; box-shadow: 0 2px 6px #0005; }
  .onda { position: fixed; z-index: 29; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%;
    border: 2px solid #16a34a; pointer-events: none; animation: onda .45s ease-out forwards; }
  @keyframes onda { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
  #form { position: fixed; z-index: 20; width: 320px; background: Canvas; color: CanvasText; border: 1px solid var(--borde);
    border-radius: 12px; box-shadow: 0 14px 44px #0007; padding: 14px 16px; display: none; }
  #form.abierto { display: block; animation: abrir .18s ease-out; }
  @keyframes abrir { from { transform: scale(.94); opacity: 0; } }
  #form h3 { margin: 0 0 6px; font-size: 15px; }
  #form label { display: block; font-size: 12px; opacity: .7; margin: 8px 0 3px; }
  #form .campo { min-height: 32px; border: 1px solid var(--borde); border-radius: 7px; padding: 5px 9px; font-size: 13.5px; background: var(--suave); }
  #form .campo.enfoco { border-color: #16a34a; box-shadow: 0 0 0 3px #16a34a33; }
  #form .campo.enfoco::after { content: "|"; margin-left: 1px; animation: parpadeo .8s steps(1) infinite; }
  @keyframes parpadeo { 50% { opacity: 0; } }
  #form .acciones { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
`;

const ICONO_AGENTE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/><path d="M18 17c0 2-2 3-6 3"/></svg>`;

const CURSOR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2 L3 19.5 L7.6 15.2 L10.8 22 L13.7 20.7 L10.6 14 L17 14 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="nombre">Agente IA</span>`;

const FONO = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>`;

const ETIQUETAS: Record<CampoNota, string> = {
  cliente: "Cliente",
  proyecto: "Proyecto",
  unidad: "Unidad",
  problema: "Problema",
  revisado: "Revisado",
  urgencia: "Urgencia",
  animo: "Ánimo",
};

export function paginaAgenda(
  inmobiliaria: string,
  host: string,
  equipo: readonly Tecnico[] = EQUIPO,
): string {
  const ficha = CAMPOS_NOTAS.map(
    (c) =>
      `<label>${ETIQUETAS[c]}</label><div class="valor" data-nota="${c}" data-etiqueta="${ETIQUETAS[c]}"></div>`,
  ).join("");
  const persona = (t: Tecnico) => {
    const iniciales = t.nombre
      .split(" ")
      .map((p) => p[0] ?? "")
      .join("")
      .slice(0, 2);
    const cargo = t.cargo.charAt(0).toUpperCase() + t.cargo.slice(1);
    return `<div class="persona" data-persona="${escapar(t.id)}">
        <span class="avatar" style="background:${escapar(t.color)}">${escapar(iniciales)}</span>
        <div class="datos"><b>${escapar(t.nombre)}</b>${t.empresa ? `<small class="empresa" title="${escapar(cargo)}">${escapar(t.empresa)}</small>` : `<small>${escapar(cargo)}</small>`}</div>
        <span class="carga" data-carga="${escapar(t.id)}">0 visitas</span>
        <button class="llamar" type="button" data-llamar="${escapar(t.id)}" title="Llamar a ${escapar(t.nombre)}" aria-label="Llamar a ${escapar(t.nombre)}">${FONO}</button>
      </div>`;
  };
  // Primero el equipo propio de la constructora; después las personas de los subcontratistas,
  // que van cuando la garantía es de la partida que ejecutó su empresa.
  const personas = equipo
    .filter((t) => !t.empresa)
    .map(persona)
    .join("");
  const subcontratistas = equipo
    .filter((t) => t.empresa)
    .map(persona)
    .join("");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agenda postventa · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS}${ESTILOS_AGENDA}</style>
</head>
<body>
  <div class="barra">
    <div class="agente" id="agente">
      <div class="icono" id="icono-agente">${ICONO_AGENTE}</div>
      <div>
        <strong>Agente de voz · postventa ${escapar(inmobiliaria)}</strong>
        <span id="estado-agente">Esperando llamadas…</span>
      </div>
    </div>
    <div><a class="boton-sutil" href="/cierre">Cierre de visitas</a> <a class="boton-sutil" href="/panel">Panel de la constructora</a> <a class="boton-sutil" href="/traza" target="_blank">Traza y costos</a> <button id="reiniciar" class="boton-sutil" type="button">↺ Reiniciar demo</button></div>
  </div>
  <div class="principal">
    <div>
      <p class="equipo-titulo">Equipo de postventa de la constructora</p>
      <div class="equipo">${personas}</div>
      <p class="equipo-titulo">Subcontratistas · van cuando la garantía es de su partida</p>
      <div class="equipo">${subcontratistas}</div>
      <div class="tabla"><table id="calendario"></table></div>
      <div class="titulo-reclamos">
        <h2>Por contactar <small class="vacio">· seguimiento interno de 72 h (al cliente no se le promete plazo)</small></h2>
        <button id="nuevo-contacto" type="button">+ Nuevo contacto</button>
      </div>
      <div id="contactos" class="reclamos"></div>
      <div class="titulo-reclamos">
        <h2>Reclamos <small class="vacio">· <a href="/api/reporte.csv">reporte CSV</a></small></h2>
        <button id="nuevo-reclamo" type="button">+ Nuevo reclamo</button>
      </div>
      <div id="reclamos" class="reclamos"></div>
    </div>
    <aside class="en-vivo" id="en-vivo">
      <div class="vivo-cab"><span class="punto"></span><b id="vivo-estado">Sin llamada en curso</b><span id="vivo-reloj"></span></div>
      <p class="vivo-ayuda" id="vivo-ayuda">Llama desde tu celular: abre <b>${escapar(host)}/llamada</b>. El técnico recibe la suya en <b>${escapar(host)}/tecnico</b></p>
      <div class="tel" id="tel" hidden>
        <div class="tel-cab">
          <span class="tel-avatar" id="tel-avatar"></span>
          <div><small>El agente está llamando a</small><b id="tel-nombre"></b></div>
          <span class="tel-reloj" id="tel-reloj"></span>
        </div>
        <div class="tel-estado" id="tel-estado"></div>
        <div class="tel-dialogo" id="tel-dialogo"></div>
      </div>
      <h3 class="ficha-cab">Ficha del reclamo <span id="ficha-estado" class="chip" hidden></span></h3>
      <div class="ficha">${ficha}</div>
      <h3>Conversación</h3>
      <div class="transcripcion" id="transcripcion"><p class="vacio">Aquí aparece lo que se dice en la llamada.</p></div>
    </aside>
  </div>
  <div id="form" role="dialog" aria-label="Formulario del agente"></div>
  <div id="cursor" aria-hidden="true">${CURSOR}</div>
<script>${SCRIPT_CONEXION}</script>
<script>${SCRIPT_AGENDA}</script>
</body>
</html>`;
}
