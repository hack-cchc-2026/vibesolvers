// Página de inicio (/): qué es ATALAYA, los escenarios para verla funcionar, la llamada con voz y
// cómo se implementa. La sala de demostración vive en la misma página (/#demo/<escenario>): el
// guion a la izquierda, las páginas reales al centro y la actividad de los agentes a la derecha
// (inicio-script.ts y actividad-script.ts; los guiones, en escenarios-demo.ts).

import { PROYECTOS_EN_TEXTO } from "../datos/demo.ts";
import { DATOS_EDIFICIOS } from "../datos/edificio.ts";
import { ESTILOS, ESTILOS_COMPONENTES, escapar } from "./comun.ts";
import { ESCENARIOS_DEMO } from "./escenarios-demo.ts";
import { ILUSTRACION_CORDILLERA } from "./ilustracion.ts";
import { ESTILOS_BIENVENIDA, ESTILOS_SALA } from "./inicio-estilos.ts";
import { scriptSala } from "./inicio-script.ts";
import { firma, torre } from "./marca.ts";
import { cabezaHtml } from "./marco.ts";

/** Las alturas de la onda de voz de la identidad (identidad/portada.png). */
const ONDA = [4, 8, 18, 10, 5, 16, 30, 46, 26, 14, 5, 12, 24, 38, 20, 12, 5, 8, 16, 28, 14, 6, 4];

function onda(): string {
  const barras = ONDA.map(
    (h, i) =>
      `<rect x="${String(i * 11)}" y="${String(24 - h / 2)}" width="5" height="${String(h)}" rx="2.5"/>`,
  ).join("");
  return `<svg width="247" height="48" viewBox="0 0 247 48" fill="#ffc399" aria-hidden="true">${barras}</svg>`;
}

function portada(inmobiliaria: string, conVoz: boolean): string {
  return `<header class="portada">
  <div class="portada-texto">
    <div class="portada-barra"><a href="/" aria-label="ATALAYA, inicio">${firma(180)}</a>
      <nav aria-label="En esta página"><a href="#demo">Demostración</a><a href="#roles">Pantallas</a><a href="#implementar">Implementación</a><a href="/incidentes">Entrar a la operación</a></nav></div>
    <div class="portada-centro">
      <h1>La postventa inmobiliaria que <em>se anticipa.</em></h1>
      <p class="entrada">ATALAYA atiende los reclamos de los propietarios, revisa la garantía con reglas escritas y coordina a la constructora y al técnico. Si hay una filtración, propone avisar a los departamentos que comparten la instalación antes de que llamen.</p>
      <div class="acciones-portada">
        <a class="boton primario grande" href="#demo/filtracion">Ver la demostración guiada</a>
        <a class="boton grande" href="${conVoz ? "/llamada" : "/llamada?prueba"}">${conVoz ? "Hablar con el asistente" : "Escuchar una llamada"}</a>
      </div>
      <p class="ficticio">Demostración de ${escapar(inmobiliaria)} con datos ficticios. Ningún mensaje le llega a una persona real.</p>
    </div>
  </div>
  <figure><img src="${ILUSTRACION_CORDILLERA}" alt="Ilustración de un edificio con balcones frente a la cordillera, con una sola ventana encendida" width="1000" height="1000"></figure>
</header>`;
}

/** El recorrido del escenario principal: qué hace ATALAYA y dónde decide una persona. */
const CAMINO: readonly (readonly ["persona" | "atalaya", string])[] = [
  ["persona", "Marta reporta agua en el 1204"],
  ["atalaya", "Abre un incidente y revisa quién comparte la instalación"],
  ["persona", "Un ejecutivo aprueba el aviso al 1104"],
  ["atalaya", "Suma el segundo reporte al mismo caso"],
  ["persona", "La constructora acepta la solicitud"],
  ["atalaya", "Coordina la hora con el técnico y deja la visita agendada"],
];

function escenarios(): string {
  const [principal, ...otros] = ESCENARIOS_DEMO;
  const camino = CAMINO.map(([quien, texto]) => `<li class="${quien}">${texto}</li>`).join("");
  const destacado = principal
    ? `<article class="destacado"><h3>${escapar(principal.titulo)}</h3><p>${escapar(principal.resumen)}</p><ol>${camino}</ol>
      <p class="clave"><i></i>Lo hace ATALAYA<i class="persona"></i>Lo hace una persona</p>
      <a class="boton primario grande" href="#demo/${principal.id}">Empezar este escenario</a></article>`
    : "";
  const lista = otros
    .map(
      (e) =>
        `<li><a href="#demo/${e.id}"><b>${escapar(e.titulo)}</b><span>${escapar(e.resumen)}</span></a></li>`,
    )
    .join("");
  return `<section class="escenarios-inicio franja" id="demo">
  <h2>Elige un escenario y mira cómo responde</h2>
  <p class="bajada">Cada escenario corre en el sistema, no en un video. Ves la pantalla de cada persona y, al lado, qué hizo cada agente, con qué regla y con qué herramienta.</p>
  <div class="eleccion">${destacado}<ul class="lista-escenarios">${lista}</ul></div>
</section>`;
}

function voz(agentId: string): string {
  const entrada = agentId
    ? "Llama desde el navegador y cuéntale un problema con tus palabras. Por ejemplo:"
    : "Esta instalación todavía no tiene un agente de voz conectado (falta <code>AGENT_ID</code>). Puedes seguir la llamada guionada, que usa el registro y las reglas reales. Con voz, el residente diría, por ejemplo:";
  const acciones = agentId
    ? `<a class="boton claro grande" href="/llamada">Iniciar una llamada</a> <a class="boton grande" href="/llamada?prueba">Ver una guionada</a>`
    : `<a class="boton claro grande" href="/llamada?prueba">Ver una llamada guionada</a>`;
  return `<section class="voz franja" id="voz">
  <div>${onda()}<blockquote>Hola, soy el asistente de postventa. ¿Qué pasó en tu departamento?</blockquote></div>
  <div>
    <p>${entrada}</p>
    <ul><li>Me apareció una mancha de humedad en el dormitorio.</li><li>Un enchufe de la cocina dejó de funcionar.</li><li>Hay una filtración en el baño.</li></ul>
    <p>Usa uno de los proyectos de prueba: ${escapar(PROYECTOS_EN_TEXTO)}. Deja la <a href="/agenda" target="_blank" rel="noopener">agenda</a> abierta en otra pantalla para ver cómo se llena durante la llamada.</p>
    <div class="acciones-portada">${acciones}</div>
  </div>
</section>`;
}

const lista = (xs: readonly string[]) => `<ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul>`;

function decisiones(): string {
  return `<section class="decisiones franja" id="decisiones">
  <h2>La IA conversa. Las reglas y las personas deciden</h2>
  <p class="bajada">Los agentes trabajan en segundo plano y se detienen donde hace falta el criterio de alguien.</p>
  <div class="tres">
    <div><h3>ATALAYA lo hace sola</h3>${lista([
      "Atiende la llamada y registra el caso con los datos que confirmó la persona.",
      "Revisa garantía, plazo y responsable con las reglas vigentes.",
      "Detecta qué unidades comparten una instalación y junta los reportes.",
      "Alerta una emergencia según el protocolo aprobado del edificio.",
    ])}</div>
    <div><h3>Espera a tu equipo</h3>${lista([
      "Contactar a un vecino: lo aprueba un ejecutivo, mensaje por mensaje.",
      "Pausar todo, cambiar una regla o habilitar un edificio: lo hace la jefatura, con motivo.",
      "Cerrar un caso cortado o con fallas: queda como tarea con responsable y plazo.",
    ])}</div>
    <div><h3>Lo decide quien corresponde</h3>${lista([
      "La constructora acepta, pide antecedentes o declina antes de ir a terreno.",
      "El técnico confirma la hora. Sin su respuesta no hay visita.",
      "Al cerrar, el técnico corrige al agente, y lo corregido manda en los indicadores.",
    ])}</div>
  </div>
</section>`;
}

/** Cada rol, qué hace en el sistema y sus pantallas. */
const ROLES: readonly (readonly [string, string, readonly (readonly [string, string])[]])[] = [
  [
    "Residente",
    "Llama o escribe, recibe la confirmación y evalúa la atención.",
    [
      ["/llamada", "Llamada"],
      ["/manual", "Manual"],
    ],
  ],
  [
    "Ejecutivo de postventa",
    "Aprueba los avisos, sigue los casos y responde cuando alguien pide una persona.",
    [
      ["/incidentes", "Incidentes"],
      ["/agenda", "Agenda"],
      ["/chat", "Chat"],
    ],
  ],
  [
    "Jefatura de postventa",
    "Mira resultados y costos, revisa cada decisión y controla qué puede hacer el agente.",
    [
      ["/panel", "Panel"],
      ["/traza", "Traza"],
      ["/conversaciones", "Conversaciones"],
      ["/gobernanza", "Gobernanza"],
    ],
  ],
  [
    "Constructora",
    "Responde cada solicitud de terreno con los antecedentes a la vista.",
    [
      ["/constructora", "Solicitudes"],
      ["/chat/constructora", "Chat"],
    ],
  ],
  [
    "Técnico o subcontratista",
    "Contesta la propuesta de hora, recibe la ficha y cierra la visita.",
    [
      ["/tecnico", "Teléfono"],
      ["/cierre", "Cierre de visitas"],
    ],
  ],
  [
    "Administración del edificio",
    "Acusa recibo de las alertas y recibe las tareas preventivas.",
    [
      ["/incidentes", "Alertas"],
      ["/proactivo", "Clima y mudanza"],
    ],
  ],
];

function roles(): string {
  const filas = ROLES.map(
    ([rol, que, enlaces]) =>
      `<tr><th scope="row">${rol}</th><td>${que}</td><td>${enlaces.map(([href, t]) => `<a href="${href}">${t}</a>`).join(" ")}</td></tr>`,
  ).join("");
  return `<section class="roles franja" id="roles">
  <h2>Cada persona trabaja en su pantalla</h2>
  <p class="bajada">Recorre el producto libremente. Todas las pantallas comparten los mismos casos: lo que haces en una aparece en las demás.</p>
  <table>${filas}</table>
</section>`;
}

function implementar(): string {
  return `<section class="implementar franja" id="implementar">
  <h2>Parte observando y amplía por edificio</h2>
  <p class="bajada">La inmobiliaria mantiene su número, su correo y sus sistemas. No instala nada: entra desde el navegador con la cuenta de la empresa.</p>
  <ol class="etapas-inicio">
    <li><b>Preparar</b>Cargas tus proyectos, equipo y unidades desde planillas.</li>
    <li><b>Observar</b>El agente atiende y registra. Nada sale a terceros.</li>
    <li><b>Probar en un edificio</b>Se habilitan avisos reales, con la telefonía ya verificada.</li>
    <li><b>Ampliar</b>Sumas edificios según lo que muestran los indicadores.</li>
  </ol>
  <a class="boton primario grande" href="/activacion">Ver cómo se implementa</a>
</section>`;
}

function visor(id: string, oculto: boolean): string {
  return `<div class="visor" id="${id}"${oculto ? " hidden" : ""}>
      <div class="visor-cabeza"><div class="visor-pestanas" role="group" aria-label="Elegir la pantalla"></div><a class="visor-aparte" target="_blank" rel="noopener" hidden>Abrir aparte</a></div>
      <iframe title="Pantalla del sistema" allow="microphone; autoplay" hidden></iframe>
      <p class="visor-vacio">Esta pantalla se abre cuando se registre el caso.</p>
    </div>`;
}

function sala(): string {
  return `<div class="sala" id="sala" data-vista="guion" hidden>
  <header class="sala-barra">
    <a href="#demo" aria-label="Volver a los escenarios">${torre(34)}</a>
    <div class="sala-nombre"><b id="sala-titulo"></b><span id="sala-avance" aria-live="polite"></span></div>
    <ol class="sala-pasos" id="sala-pasos"></ol>
    <div class="sala-controles">
      <button type="button" id="sala-auto" aria-pressed="false">Avance automático</button>
      <button type="button" id="sala-dos" aria-pressed="false">Dos pantallas</button>
      <button type="button" id="sala-pantalla">Pantalla completa</button>
      <a class="boton" href="#demo">Salir</a>
    </div>
  </header>
  <p class="sala-conexion" id="sala-conexion" role="alert" hidden></p>
  <div class="sala-vistas" role="group" aria-label="Qué ver">
    <button type="button" class="solo-movil" data-vista-sala="guion" aria-pressed="true">Guion</button>
    <button type="button" data-vista-sala="pantalla" aria-pressed="false">Pantallas</button>
    <button type="button" data-vista-sala="actividad" aria-pressed="false">Actividad</button>
  </div>
  <div class="sala-cuerpo">
    <section class="guion" id="sala-guion" aria-label="Guion del escenario"><div id="sala-paso"></div><div class="edificio" id="sala-edificio" hidden></div><div class="mirar" id="sala-mirar" hidden></div></section>
    <section class="visores" aria-label="Pantallas del sistema">${visor("visor-1", false)}${visor("visor-2", true)}</section>
    <aside class="actividad" id="sala-actividad" aria-label="Actividad de los agentes"></aside>
  </div>
</div>`;
}

export function paginaDemo(inmobiliaria: string, agentId: string): string {
  const widget = agentId
    ? `<elevenlabs-convai agent-id="${escapar(agentId)}"></elevenlabs-convai>
<script src="https://unpkg.com/@elevenlabs/convai-widget-embed" async type="text/javascript"></script>`
    : "";
  const script = scriptSala({
    escenarios: ESCENARIOS_DEMO,
    conexiones: DATOS_EDIFICIOS.conexiones.map((c) => ({ id: c.id, unidades: [...c.unidades] })),
    noContactar: DATOS_EDIFICIOS.contactos.filter((c) => !c.autorizado).map((c) => c.unidad),
  });
  const estilos = `${ESTILOS}${ESTILOS_COMPONENTES}${ESTILOS_BIENVENIDA}${ESTILOS_SALA}`;
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`ATALAYA · Postventa ${inmobiliaria}`, estilos)}
</head>
<body>
<div class="bienvenida">
${portada(inmobiliaria, agentId !== "")}
<main>
${escenarios()}
${voz(agentId)}
${decisiones()}
${roles()}
${implementar()}
</main>
<footer class="pie-inicio franja">${firma(140)}<p>Postventa de ${escapar(inmobiliaria)}. Demostración con datos ficticios.</p></footer>
</div>
${sala()}
<script>${script}</script>
${widget}
</body>
</html>`;
}
