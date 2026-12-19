// Agenda en vivo del equipo de postventa. Parte vacía; cada reclamo o visita nueva la
// crea un cursor «Agente IA» que usa la página como una persona (ver agenda-script.ts).

import { EQUIPO } from "../datos/demo.ts";
import { CAMPOS_NOTAS, type CampoNota } from "../dominio/llamada.ts";
import type { Tecnico } from "../dominio/tipos.ts";
import { SCRIPT_AGENDA } from "./agenda-script.ts";
import {
  CAJON_CONVERSACION,
  ESTILOS_CAJON_CONVERSACION,
  scriptCajonConversacion,
} from "./cajon-conversacion.ts";
import { escapar } from "./comun.ts";
import { SCRIPT_CONEXION } from "./conexion-script.ts";
import { encabezado, paginaConMarco } from "./marco.ts";
import { torre } from "./marca.ts";

const ESTILOS_AGENDA = `
  /* Quién está trabajando ahora: una línea chica y fija con el estado del asistente. El cursor sale de aquí. */
  .agente { position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: .625rem; padding: .5rem 0; margin-bottom: 1rem; background: var(--fondo); color: var(--tinta-2); }
  .icono { display: grid; place-items: center; width: 1.625rem; height: 1.625rem; background: var(--tablero); --marca-torre: var(--iris); flex: none; }
  .icono svg { width: 1rem; height: 1rem; }
  .agente-texto { min-width: 0; line-height: 1.3; }
  .agente-texto small { display: none; }
  #estado-agente { font: 400 .75rem/1.3 var(--mono); letter-spacing: .04em; text-transform: uppercase; }
  .agente.activo { color: var(--enlace); }
  .agente.activo .icono { background: var(--iris); --marca-torre: #fff; animation: latido 1s ease-in-out infinite; }

  .zona { container: zona / inline-size; }
  .principal { display: grid; gap: 1.75rem 1.5rem; align-items: start; }
  .principal > * { min-width: 0; }
  .principal > aside { order: -1; }
  .titulo-seccion { display: flex; align-items: center; justify-content: space-between; gap: .5rem 1rem; flex-wrap: wrap; margin: 2rem 0 .75rem; }
  .principal > div > .titulo-seccion:first-child { margin-top: 0; }
  .titulo-seccion h2 { margin: 0; }
  .titulo-seccion p { margin: .125rem 0 0; color: var(--tinta-2); font-size: .875rem; }
  .nuevo { font-size: .875rem; font-weight: 600; color: var(--tinta-3); padding: .375rem .625rem; border-radius: var(--radio-chico); border: 1px dashed var(--linea-fuerte); text-decoration: none; white-space: nowrap; }
  a.nuevo:hover { color: var(--enlace); border-color: var(--acento); }
  .vacio { color: var(--tinta-2); }

  /* La llamada en vivo y la ficha que se va llenando. */
  .en-vivo { border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); padding: 1rem 1.125rem; display: grid; gap: .75rem; align-content: start; }
  .vivo-cab { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
  .vivo-cab h2 { margin: 0; font-size: 1.25rem; }
  .vivo-cab .boton { padding: .4375rem .875rem; font-size: .875rem; }
  #sin-llamadas { margin: 0; font-size: .875rem; }
  .anteriores { border-top: 1px solid var(--linea); padding-top: .75rem; }
  .anteriores h3 { margin: 0 0 .5rem; font: 600 .75rem/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
  .anteriores .lista-llamadas button { grid-template-columns: auto minmax(0, 1fr); font-size: .875rem; }
  .anteriores .lista-llamadas .cuantas { grid-column: 2; }
  .llamadas { list-style: none; margin: 0; padding: 0; display: grid; gap: .375rem; }
  .llamadas:empty { display: none; }
  .llamada-fila { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: .625rem; padding: .5rem .5rem .5rem .75rem; border: 1px solid var(--linea); font-size: .9375rem; }
  .llamada-fila.en_curso, .llamada-fila.sonando { border-color: var(--acento); }
  .llamada-fila.en_curso .punto, .llamada-fila.sonando .punto { background: var(--acento); animation: latido 1.2s ease-in-out infinite; }
  .llamada-fila .que { font-weight: 600; }
  .llamada-fila .reloj { font-variant-numeric: tabular-nums; color: var(--tinta-2); font-size: .875rem; }
  .llamada-fila .crear-ficha { padding: .3125rem .625rem; font-size: .8125rem; }
  .ventanas { position: fixed; inset: 0; pointer-events: none; z-index: 25; }
  .ventana { pointer-events: auto; position: absolute; right: calc(26rem + var(--n, 0) * 1.75rem); top: calc(5.5rem + var(--n, 0) * 1.75rem); width: min(23rem, calc(100vw - 2rem)); max-height: min(34rem, calc(100vh - 3rem));
    display: grid; grid-template-rows: auto minmax(0, 1fr); background: var(--superficie); border: 1px solid var(--linea-fuerte); box-shadow: 0 24px 48px -20px rgb(14 12 30 / .35); animation: abre .2s ease-out; }
  .ventana[hidden] { display: none; }
  @media (max-width: 1100px) { .ventana { right: calc(1rem + var(--n, 0) * 1.25rem); top: auto; bottom: calc(1rem + var(--n, 0) * 1.25rem); } }
  @keyframes abre { from { opacity: 0; transform: translateY(10px); } }
  .ventana-barra { display: flex; align-items: center; gap: .75rem; padding: .375rem .375rem .375rem .875rem; background: var(--noche); color: #fff; cursor: grab; user-select: none; touch-action: none; font: 600 .6875rem/1 var(--mono); letter-spacing: .06em; }
  .ventana-barra .reloj { margin-left: auto; color: #bdb4d2; font-variant-numeric: tabular-nums; }
  .ventana-barra button { all: unset; cursor: pointer; width: 1.75rem; height: 1.75rem; display: grid; place-items: center; font-size: 1.125rem; color: #bdb4d2; }
  .ventana-barra button:hover { color: #fff; background: #ffffff1f; }
  .ventana-cuerpo { overflow-y: auto; padding: .875rem 1rem 1rem; display: flex; flex-direction: column; gap: .5rem; scrollbar-width: thin; }
  .ventana-cuerpo > * { flex: none; }
  .ventana-cuerpo .estado-ficha { align-self: flex-start; }
  .ventana-cuerpo h3 { margin: .5rem 0 0; font: 600 .6875rem/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
  .ventana .ficha { margin: 0; }
  .ventana .transcripcion { max-height: 11rem; margin: 0; }
  .punto { width: .625rem; height: .625rem; border-radius: 50%; background: var(--linea-fuerte); flex: none; }
  .en-vivo.sonando, .en-vivo.en_curso { border-color: var(--acento); }
  .en-vivo.sonando .punto, .en-vivo.en_curso .punto { background: var(--acento); animation: latido 1.2s ease-in-out infinite; }
  @keyframes latido { 50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--acento) 25%, transparent); } }
  .vivo-ayuda { color: var(--tinta-2); font-size: .9rem; }
  .vivo-ayuda p { margin: 0 0 .625rem; }
  .vivo-ayuda div { display: flex; gap: .5rem; flex-wrap: wrap; }
  .en-vivo.terminada .vivo-ayuda p { display: none; }
  .en-vivo h3 { margin: 0; display: flex; align-items: center; gap: .625rem; flex-wrap: wrap; }
  .ficha { display: grid; grid-template-columns: 5.25rem minmax(0, 1fr); gap: 0 .75rem; margin: .5rem 0 0; font-size: .9375rem; }
  .ficha dt { color: var(--tinta-2); padding: .4375rem 0; }
  .ficha dd { margin: 0; min-height: 2.25rem; padding: .4375rem .5rem; border-bottom: 1px solid var(--linea); line-height: 1.4; }
  .ficha .valor:empty::before { content: "Sin dato"; color: var(--tinta-3); opacity: .8; }
  .ficha .valor:not(:empty) { font-weight: 600; }
  .ficha.borrador .valor:not(:empty) { border-bottom-style: dashed; border-bottom-color: var(--aviso); }
  .valor.enfoco, #form .campo.enfoco { outline: 2px solid var(--acento); outline-offset: -1px; border-radius: 0; }
  .valor.enfoco:empty::before { content: ""; }
  .valor.enfoco::after, #form .campo.enfoco::after { content: "|"; margin-left: 1px; color: var(--acento); animation: parpadeo .8s steps(1) infinite; }
  .ficha .valor.seleccion { background: var(--acento-suave); }
  .transcripcion { display: flex; flex-direction: column; gap: .5rem; overflow-y: auto; max-height: 20rem; margin-top: .5rem; padding-right: .25rem; scrollbar-width: thin; }
  .transcripcion p { margin: 0; font-size: .9rem; }
  .burbuja { max-width: 92%; padding: .5rem .75rem; border-radius: 0; font-size: .9375rem; line-height: 1.42; animation: entra .25s ease-out; background: var(--tablero); }
  .burbuja small { display: block; font-size: .78125rem; font-weight: 600; color: var(--tinta-2); }
  .burbuja.ai { align-self: flex-start; background: var(--acento-suave); }
  .burbuja.ai small { color: var(--enlace); }
  .burbuja.user, .burbuja.tecnico { align-self: flex-end; }
  @keyframes entra { from { transform: translateY(6px); opacity: 0; } }

  /* La llamada del asistente al técnico. */
  .tel { border-radius: var(--radio-chico); border: 1px solid var(--acento); padding: .875rem 1rem; display: grid; gap: .625rem; }
  .tel.bien { border-color: var(--ok); }
  .tel.mal { border-color: var(--error); }
  .tel-cab { display: flex; align-items: center; gap: .75rem; line-height: 1.3; }
  .tel-cab small { display: block; font-size: .8125rem; }
  .tel-cab b { font-size: 1.0625rem; }
  .tel-reloj { margin-left: auto; font-variant-numeric: tabular-nums; font-weight: 600; }
  .tel-estado { font-weight: 600; color: var(--enlace); }
  .tel.bien .tel-estado { color: var(--ok); }
  .tel.mal .tel-estado { color: var(--error); }
  .tel.sonando .tel-avatar { animation: latido 1s ease-in-out infinite; }
  .tel-dialogo { display: flex; flex-direction: column; gap: .5rem; }
  .tel-dialogo:empty, .tel.vieja .tel-dialogo { display: none; }

  /* El equipo hace de leyenda del calendario: el cuadrado de color es el mismo de sus visitas.
     Una fila de fichas cortas; el cargo queda en el title y la carga aparece solo si hay. */
  .equipo-leyenda { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: .75rem; }
  .equipo-titulo { font: 500 .6875rem/1 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-3); margin: 0 .5rem 0 0; }
  .equipo-titulo + .persona { margin-left: 0; }
  .equipo-leyenda .equipo-titulo:not(:first-child) { margin-left: 1rem; }
  .persona { display: inline-flex; align-items: center; gap: .4375rem; padding: .3125rem .25rem .3125rem .625rem; background: var(--tablero); transition: background-color .25s; line-height: 1.2; }
  .persona::before { content: ""; flex: none; width: .5rem; height: .5rem; background: var(--color); }
  .persona.activa { background: var(--acento-suave); }
  .tel-avatar { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 0; flex: none; font-size: .75rem; font-weight: 600; color: var(--tinta);
    background: color-mix(in srgb, var(--color, var(--acento)) 22%, var(--superficie)); }
  .persona .datos { min-width: 0; }
  .persona b { display: block; font-size: .84375rem; font-weight: 500; white-space: nowrap; }
  .persona small { display: none; }
  .carga { flex: none; font: 400 .75rem/1 var(--mono); color: var(--tinta-2); font-variant-numeric: tabular-nums; }
  .carga:empty { display: none; }
  .carga.sube { animation: sube .7s ease-out; border-radius: 0; }
  @keyframes sube { 40% { background: var(--acento); color: var(--accion-tinta); box-shadow: 0 0 0 4px var(--acento); } }
  .llamar { flex: none; width: 1.5rem; height: 1.5rem; border-radius: 0; display: grid; place-items: center; color: var(--tinta-3); opacity: .6; }
  .llamar:hover, .llamar:focus-visible { opacity: 1; }
  .llamar:hover { color: var(--enlace); background: var(--tablero); }
  .llamar svg { width: .8125rem; height: .8125rem; }
  .llamar.sonando { background: var(--acento); color: var(--accion-tinta); }

  .calendario { border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); margin-top: 1rem; }
  .calendario table { min-width: 44rem; table-layout: fixed; font-size: .8125rem; }
  .calendario th, .calendario td { border-bottom: 1px solid var(--linea); border-left: 1px solid var(--linea); padding: .375rem; }
  .calendario tr > :first-child { border-left: 0; }
  .calendario th { padding: .5rem .625rem; color: var(--tinta); font-size: .875rem; }
  .calendario th.hora, .calendario td.hora { width: 4.5rem; padding-left: .875rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .calendario td.hora small { display: block; font-weight: 400; font-size: .78125rem; }
  .calendario td { height: 4.25rem; }
  .calendario td.cerrado, .calendario td.pasado { background: var(--superficie-2); }
  .calendario td.cerrado::before { content: "Cerrado"; color: var(--tinta-3); font-size: .75rem; padding: .125rem .25rem; }
  .visita { --color: var(--linea-fuerte); border-radius: 0; padding: .375rem .5rem; margin-bottom: .25rem; line-height: 1.35; overflow-wrap: anywhere;
    background: color-mix(in srgb, var(--color) 14%, var(--superficie)); }
  .visita b { display: block; font-size: .84375rem; font-weight: 500; }
  .visita b::before { content: ""; display: inline-block; width: .5rem; height: .5rem; margin-right: .375rem; background: var(--color); vertical-align: .0625rem; }
  .visita.otra { color: var(--tinta-2); }
  .pendiente { visibility: hidden; }
  .lista > .pendiente { display: none; }
  .lista:not(:has(> :not(.pendiente))) { border-color: transparent; background: none; }
  .nueva { animation: aparece .4s ease-out, destaca 2.4s ease-out .4s; }
  @keyframes aparece { from { transform: translateY(8px); opacity: 0; } }
  @keyframes destaca { 0%, 60% { outline: 3px solid var(--acento); outline-offset: 1px; } 100% { outline: 3px solid transparent; outline-offset: 1px; } }

  /* Reclamos y contactos: filas, no tarjetas. */
  .lista { border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); }
  .lista:has(> .sin-datos) { border: 0; background: none; }
  .lista > .sin-datos { text-align: left; padding: .875rem 1.125rem; }
  .lista > .sin-datos p { margin: 0; max-width: none; font-size: .9rem; }
  .reclamo, .contacto { padding: 1rem 1.25rem; border-bottom: 1px solid var(--linea); font-size: .9375rem; }
  .lista > :last-child { border-bottom: 0; }
  .reclamo { display: grid; gap: .5rem 2rem; }
  .reclamo .titulo { display: flex; align-items: center; gap: .375rem .75rem; flex-wrap: wrap; margin-bottom: .25rem; }
  .reclamo .titulo strong { font: 500 1.0625rem/1.3 var(--display); }
  .reclamo p { margin: 0; }
  .reclamo .donde, .reclamo .revisado { color: var(--tinta-2); font-size: .875rem; }
  .reclamo .relato { margin: .25rem 0; max-width: 62ch; }
  .reclamo .estado-caso { display: grid; gap: .25rem; align-content: start; font-size: .875rem; }
  .reclamo .enlaces { display: flex; gap: .25rem 1rem; flex-wrap: wrap; margin-top: .25rem; }
  .paso-caso { font-weight: 600; font-size: .9375rem; }
  .garantia { color: var(--tinta-2); }
  .garantia.no { color: var(--aviso); }
  .resuelto { color: var(--ok); }
  .reabierto { color: var(--error); font-weight: 600; }
  .etiqueta { font-size: .78125rem; font-weight: 600; padding: 1px .5625rem; border-radius: 0; background: var(--tablero); color: var(--tinta-2); }
  .etiqueta.alta { color: var(--error); background: color-mix(in srgb, var(--error) 11%, transparent); }
  .etiqueta.media { color: var(--aviso); background: color-mix(in srgb, var(--aviso) 13%, transparent); }
  .contacto { display: grid; gap: .125rem 1.25rem; grid-template-columns: 14rem minmax(0, 1fr) auto; align-items: baseline; }
  .contacto .plazo { font-weight: 600; font-variant-numeric: tabular-nums; }
  .contacto.vencido .plazo { color: var(--error); }
  .contacto .motivo { grid-column: 2 / -1; color: var(--tinta-2); font-size: .875rem; }

  /* El cursor con el que trabaja el asistente y el formulario que llena. */
  .encima { outline: 2px solid var(--acento); outline-offset: -2px; background-color: var(--acento-suave) !important; }
  .presionado { transform: scale(.97); }
  #cursor { position: fixed; left: 0; top: 0; z-index: 30; pointer-events: none; opacity: 0; transition: opacity .3s; will-change: transform; }
  #cursor.visible { opacity: 1; }
  #cursor svg { width: 1.75rem; height: 1.75rem; display: block; transform-origin: 3px 2px; transition: transform .1s; }
  #cursor.apretando svg { transform: scale(.8); }
  #cursor .nombre { position: absolute; left: 1.25rem; top: 1.5rem; background: var(--iris); color: #fff; font-size: .8125rem; font-weight: 600; padding: .125rem .625rem; border-radius: 0; white-space: nowrap; }
  .onda { position: fixed; z-index: 29; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; border: 2px solid var(--acento); pointer-events: none; animation: onda .45s ease-out forwards; }
  @keyframes onda { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
  #form { position: fixed; z-index: 20; width: min(21rem, calc(100vw - 16px)); background: var(--superficie); color: var(--tinta); border: 1px solid var(--linea-fuerte);
    border-radius: var(--radio); box-shadow: 0 12px 32px rgb(33 25 57 / .22); padding: 1rem 1.125rem; display: none; }
  #form.abierto { display: block; animation: abrir .18s ease-out; }
  @keyframes abrir { from { transform: scale(.96); opacity: 0; } }
  #form h3 { margin: 0 0 .25rem; font-size: 1.0625rem; }
  #form label { display: block; font-size: .8125rem; color: var(--tinta-2); margin: .5rem 0 .1875rem; }
  #form .campo { min-height: 2.125rem; border: 1px solid var(--linea-fuerte); border-radius: 0; padding: .3125rem .625rem; font-size: .875rem; }
  @keyframes parpadeo { 50% { opacity: 0; } }
  #form .acciones { display: flex; justify-content: flex-end; gap: .5rem; margin-top: 1rem; }
  .selector { display: flex; flex-wrap: wrap; gap: .3125rem; margin-top: .25rem; }
  .selector span { font-size: .78125rem; padding: .1875rem .5rem; border-radius: 0; border: 1px solid var(--linea-fuerte); }
  .selector span.elegido { background: var(--accion); color: var(--accion-tinta); border-color: var(--accion); }

  @container zona (min-width: 660px) {
    .en-vivo { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .vivo-cab, .tel { grid-column: 1 / -1; }
    .vivo-ayuda { grid-column: 1 / -1; display: flex; gap: .5rem 1.5rem; flex-wrap: wrap; align-items: center; }
    .vivo-ayuda p { margin: 0; flex: 1 1 22rem; }
    .reclamo { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); }
  }
  @container zona (min-width: 1040px) {
    .principal { grid-template-columns: minmax(0, 1fr) 22.5rem; }
    .principal > aside { order: 0; position: sticky; top: 5.25rem; }
    .en-vivo { grid-template-columns: minmax(0, 1fr); max-height: calc(100vh - 6.5rem); overflow-y: auto; scrollbar-width: thin; }
    .vivo-ayuda { display: block; }
    .vivo-ayuda p { margin: 0 0 .625rem; }
  }
  @media (max-width: 1000px) { .agente { top: 4.5rem; } .incrustada .agente { top: .5rem; } }
  .incrustada .cabeza .sub { display: none; }
  .incrustada .cabeza, .incrustada .agente { margin-bottom: 1rem; }
  @media (max-width: 640px) { .contacto { grid-template-columns: 1fr; } .contacto .motivo { grid-column: 1; } .reclamo, .contacto { padding: .875rem 1rem; } }
`;

const CURSOR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2 L3 19.5 L7.6 15.2 L10.8 22 L13.7 20.7 L10.6 14 L17 14 Z" fill="#fff" stroke="#211939" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="nombre">Agente IA</span>`;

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

function persona(t: Tecnico): string {
  const cargo = t.cargo.charAt(0).toUpperCase() + t.cargo.slice(1);
  const nombre = escapar(t.nombre);
  const id = escapar(t.id);
  return `<div class="persona" data-persona="${id}" style="--color:${escapar(t.color)}" title="${escapar(cargo)}">
        <div class="datos"><b>${nombre}</b><small>${escapar(t.empresa ?? cargo)}</small></div>
        <span class="carga" data-carga="${id}"></span>
        <a class="llamar" data-llamar="${id}" data-agente="llamar:${id}" href="/tecnico?id=${id}" target="_blank" rel="noopener" title="Abrir el teléfono de ${nombre}" aria-label="Abrir el teléfono de ${nombre}">${FONO}</a>
      </div>`;
}

export function paginaAgenda(
  inmobiliaria: string,
  host: string,
  equipo: readonly Tecnico[] = EQUIPO,
): string {
  const ficha = CAMPOS_NOTAS.map(
    (c) =>
      `<dt>${ETIQUETAS[c]}</dt><dd class="valor" data-nota="${c}" data-etiqueta="${ETIQUETAS[c]}"></dd>`,
  ).join("");
  // Primero el equipo propio de la constructora; después las personas de los subcontratistas,
  // que van cuando la garantía es de la partida que ejecutó su empresa.
  const grupo = (titulo: string, personas: readonly Tecnico[]) =>
    personas.length
      ? `<h3 class="equipo-titulo">${titulo}</h3>${personas.map(persona).join("")}`
      : "";
  const propios = grupo(
    "Equipo",
    equipo.filter((t) => !t.empresa),
  );
  const subcontratistas = grupo(
    "Subcontratistas",
    equipo.filter((t) => t.empresa),
  );
  const cuerpo = `${encabezado(
    "Agenda",
    "Reclamos, visitas y personas por contactar.",
    `<button id="reiniciar" type="button">Reiniciar demo</button>`,
  )}
  <div class="agente" id="agente" role="status">
    <span class="icono" id="icono-agente">${torre(26)}</span>
    <div class="agente-texto"><small>Asistente de voz</small><span id="estado-agente">Esperando llamadas…</span></div>
  </div>
  <div class="zona"><div class="principal">
    <div>
      <div class="titulo-seccion">
        <div><h2>Por contactar</h2></div>
        <span id="nuevo-contacto" class="nuevo" aria-hidden="true">Nuevo contacto</span>
      </div>
      <div id="contactos" class="lista"></div>
      <div class="titulo-seccion"><div><h2>Calendario de visitas</h2></div></div>
      <div class="equipo-leyenda">${propios}${subcontratistas}</div>
      <div class="tabla calendario"><table id="calendario"></table></div>
      <div class="titulo-seccion">
        <div><h2>Reclamos</h2><p><a href="/api/reporte.csv">Descargar en CSV</a></p></div>
        <a id="nuevo-reclamo" class="nuevo" href="/llamada" target="_blank" rel="noopener" title="Los reclamos se registran con una llamada">Nuevo reclamo</a>
      </div>
      <div id="reclamos" class="lista"></div>
    </div>
    <aside class="en-vivo" id="en-vivo" aria-label="Llamadas en vivo">
      <div class="vivo-cab"><h2>Llamadas</h2><a class="boton primario" href="/llamada" target="_blank" rel="noopener">Hacer una llamada</a></div>
      <p class="vacio" id="sin-llamadas">Sin llamadas en curso.</p>
      <ul class="llamadas" id="llamadas"></ul>
      <div class="tel" id="tel" hidden>
        <div class="tel-cab">
          <span class="tel-avatar" id="tel-avatar" aria-hidden="true"></span>
          <div><small>El asistente llama a</small><b id="tel-nombre"></b></div>
          <span class="tel-reloj" id="tel-reloj"></span>
        </div>
        <div class="tel-estado" id="tel-estado"></div>
        <div class="tel-dialogo" id="tel-dialogo"></div>
      </div>
      <div class="anteriores"><h3>Anteriores</h3><ul class="lista-llamadas" id="anteriores"><li class="vacio">Cargando…</li></ul></div>
    </aside>
  </div></div>
  <div class="ventanas" id="ventanas"></div>
  <template id="plantilla-ficha"><section class="ventana" role="dialog" aria-label="Ficha del reclamo">
    <header class="ventana-barra"><span>:: FICHA DEL RECLAMO</span><span class="reloj"></span><button type="button" data-cerrar aria-label="Cerrar">×</button></header>
    <div class="ventana-cuerpo">
      <span class="chip estado-ficha"></span>
      <dl class="ficha">${ficha}</dl>
      <h3>Conversación</h3>
      <div class="transcripcion"></div>
    </div>
  </section></template>
  <div id="form" role="dialog" aria-label="Formulario que llena el asistente"></div>
  <div id="cursor" aria-hidden="true">${CURSOR}</div>
  ${CAJON_CONVERSACION}
<script>${SCRIPT_CONEXION}</script>
<script>${scriptCajonConversacion({ lista: "anteriores", cuantas: 10, soloTerminadas: true, vacio: "Sin llamadas anteriores." })}</script>`;
  return paginaConMarco({
    titulo: "Agenda de postventa",
    inmobiliaria,
    ruta: "/agenda",
    estilos: `${ESTILOS_AGENDA}${ESTILOS_CAJON_CONVERSACION}`,
    cuerpo,
    script: SCRIPT_AGENDA,
    ancho: true,
  });
}
