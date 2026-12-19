// Página de inicio (/): qué es ATALAYA en una frase, el faro de partículas, los paneles del
// sistema, la llamada con voz, quién decide y cómo se implementa; cada parte, corta. La demo se
// recorre entrando a los paneles reales, con el menú lateral de siempre.

import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESTILOS_BIENVENIDA } from "./inicio-estilos.ts";
import { firma } from "./marca.ts";
import { cabezaHtml } from "./marco.ts";
import { scriptParticulas } from "./particulas-script.ts";

/** Una flecha de botón, como en el resto del sistema. */
const FLECHA = `<span aria-hidden="true">▸</span>`;

/** Un rótulo de sección: «:: ESCENARIOS». */
const rotulo = (texto: string, claro = false) =>
  `<p class="rotulo${claro ? " claro" : ""}">${texto}</p>`;

function portada(inmobiliaria: string, conVoz: boolean): string {
  return `<header class="portada">
  <div class="barra-inicio">
    <a href="/" aria-label="ATALAYA, inicio">${firma(140)}</a>
    <nav aria-label="En esta página"><a href="#paneles">Paneles</a><a href="#voz">Llamada</a><a href="#decisiones">Reglas</a><a href="#implementar">Implementación</a></nav>
    <div class="barra-acciones"><a class="boton oscuro" href="/agenda">Entrar a la demo</a></div>
  </div>
  <div class="escenario-faro">
    <canvas data-puntos="faro" aria-hidden="true"></canvas>
    <div class="portada-texto">
      <h1>La postventa que<br>se anticipa</h1>
      <p class="entrada">Atiende al propietario, revisa la garantía con reglas escritas y avisa al vecino antes de que llame.</p>
      <div class="acciones-portada">
        <a class="boton primario grande" href="/agenda">Entrar a la demo</a>
        <a class="boton grande" href="${conVoz ? "/llamada" : "/llamada?prueba"}">${conVoz ? "Hablar con el asistente" : "Escuchar una llamada"} ${FLECHA}</a>
      </div>
    </div>
    <p class="ficticio">${escapar(inmobiliaria)} · datos ficticios · ningún mensaje sale</p>
  </div>
</header>`;
}

function voz(agentId: string): string {
  const acciones = agentId
    ? `<a class="boton claro grande" href="/llamada">Llamar al asistente ${FLECHA}</a><a class="boton grande" href="/llamada?prueba">Ver una guionada ${FLECHA}</a>`
    : `<a class="boton claro grande" href="/llamada?prueba">Escuchar una llamada ${FLECHA}</a>`;
  return `<section class="voz franja" id="voz">
  <div class="voz-texto">
    ${rotulo("Voz", true)}
    <blockquote>«Hola, soy el asistente de postventa. ¿Qué pasó en tu departamento?»</blockquote>
    <p>Cuéntale un problema con tus palabras y mira la <a href="/agenda" target="_blank" rel="noopener">agenda</a> llenarse sola.</p>
    <div class="acciones-portada">${acciones}</div>
  </div>
  <canvas data-puntos="voz-demo" aria-hidden="true"></canvas>
</section>`;
}

function decisiones(): string {
  const bloque = (indice: string, titulo: string, texto: string, clase = "") =>
    `<div class="${clase}"><span class="indice">${indice}</span><h3>${titulo}</h3><p>${texto}</p></div>`;
  return `<section class="decisiones franja" id="decisiones">
  ${rotulo("Quién decide")}
  <h2>La IA conversa. Las reglas y las personas deciden</h2>
  <div class="tres">
    ${bloque("001", "ATALAYA sola", "Atiende, registra, revisa la garantía y junta los reportes de una misma causa.", "lavanda")}
    ${bloque("002", "Tu equipo", "Aprueba cada aviso a un vecino. La jefatura pausa y cambia reglas, siempre con motivo.")}
    ${bloque("003", "Quien corresponde", "La constructora acepta la solicitud y el técnico confirma la hora. Al cerrar, lo corregido manda.", "sol")}
  </div>
</section>`;
}

/** Cada rol y sus pantallas. */
const ROLES: readonly (readonly [string, readonly (readonly [string, string])[]])[] = [
  [
    "Ejecutivo de postventa",
    [
      ["/incidentes", "Incidentes"],
      ["/agenda", "Agenda"],
      ["/chat", "Chat"],
    ],
  ],
  [
    "Jefatura de postventa",
    [
      ["/panel", "Panel"],
      ["/traza", "Traza"],
      ["/conversaciones", "Conversaciones"],
      ["/gobernanza", "Gobernanza"],
    ],
  ],
  [
    "Constructora",
    [
      ["/constructora", "Solicitudes"],
      ["/chat/constructora", "Chat"],
    ],
  ],
  ["Técnico o subcontratista", [["/cierre", "Cierre de visitas"]]],
  [
    "Administración del edificio",
    [
      ["/incidentes", "Alertas"],
      ["/proactivo", "Proactividad"],
    ],
  ],
];

function roles(): string {
  const tarjetas = ROLES.map(
    ([rol, enlaces], i) =>
      `<li><span class="indice">${String(i + 1).padStart(3, "0")}</span><b>${rol}</b><span class="enlaces-rol">${enlaces.map(([href, t]) => `<a href="${href}">${t} ${FLECHA}</a>`).join("")}</span></li>`,
  ).join("");
  return `<section class="roles franja" id="paneles">
  ${rotulo("Paneles")}
  <h2>Entra por el panel de cada persona</h2>
  <p class="bajada">Todos comparten los mismos casos. El menú lateral te lleva de uno a otro.</p>
  <ul class="tarjetas roles-lista">${tarjetas}</ul>
</section>`;
}

function implementar(): string {
  const etapas = [
    ["Preparar", "Proyectos, equipo y unidades desde planillas."],
    ["Observar", "Atiende y registra. Nada sale a terceros."],
    ["Probar", "Avisos reales en un edificio."],
    ["Ampliar", "Más edificios, según los indicadores."],
  ]
    .map(
      ([t, d], i) =>
        `<li><span class="indice">${String(i + 1).padStart(3, "0")}</span><b>${t ?? ""}</b><span>${d ?? ""}</span></li>`,
    )
    .join("");
  return `<section class="implementar franja" id="implementar">
  ${rotulo("Implementación")}
  <h2>Parte observando.<br>Amplía por edificio.</h2>
  <ol class="etapas-inicio">${etapas}</ol>
  <a class="boton primario grande" href="/activacion">Ver cómo se implementa</a>
</section>`;
}

function pie(inmobiliaria: string): string {
  const columna = (titulo: string, enlaces: readonly (readonly [string, string])[]) =>
    `<div><p>${titulo}</p>${enlaces.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>`;
  return `<footer class="pie-inicio">
  <div class="pie-columnas franja">
    ${columna("Operación", [
      ["/agenda", "Agenda"],
      ["/incidentes", "Incidentes"],
      ["/constructora", "Constructora"],
      ["/chat", "Chat"],
      ["/cierre", "Cierre de visitas"],
    ])}
    ${columna("Supervisión", [
      ["/panel", "Panel"],
      ["/traza", "Traza"],
      ["/conversaciones", "Conversaciones"],
    ])}
    ${columna("Administración", [
      ["/gobernanza", "Gobernanza"],
      ["/activacion", "Activación"],
      ["/manual", "Manual del propietario"],
    ])}
  </div>
  <div class="pie-base franja"><span>ATALAYA · postventa de ${escapar(inmobiliaria)}</span><span>Demostración con datos ficticios</span></div>
</footer>`;
}

/**
 * La portada. Llamar al asistente lleva a /llamada.
 * Peligro: no se incrusta el widget de ElevenLabs. El widget habla directo con ElevenLabs y salta
 * el harness: sin transcripción en el Worker, sin protocolo de crisis, sin defensa contra loops y
 * sin registro. Pasó el 2026-12-19 con una llamada real.
 */
export function paginaDemo(inmobiliaria: string, agentId: string): string {
  const estilos = `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_BIENVENIDA}`;
  return `<!doctype html>
<html lang="es" class="tema-auto">
<head>
${cabezaHtml(`ATALAYA · Postventa ${inmobiliaria}`, estilos)}
</head>
<body>
<div class="bienvenida">
${portada(inmobiliaria, agentId !== "")}
<main>
${roles()}
${voz(agentId)}
${decisiones()}
${implementar()}
</main>
${pie(inmobiliaria)}
</div>
<script type="module">${scriptParticulas()}</script>
</body>
</html>`;
}
