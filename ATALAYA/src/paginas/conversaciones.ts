// /conversaciones: la supervisión del agente. Lo que quedó pendiente al terminar las llamadas,
// cada conversación con las decisiones del guardián y su motivo de cierre, el uso del día, las
// herramientas en modo degradado y los topes vigentes (regla versionada: la jefatura los cambia en
// /gobernanza). Al final, casos extremos que pasan por el guardián real con respuestas de prueba
// (no ejecutan tools), solo en modo demo. Arriba, todas las llamadas con su transcripción: la que
// sigue en curso se lee en vivo (cajon-conversacion.ts).

import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Decision, Sesion } from "../dominio/guardian.ts";
import type { Tarea } from "../dominio/tareas.ts";
import type { VistaGuardia } from "../transporte/guardia.ts";
import {
  CAJON_CONVERSACION,
  ESTILOS_CAJON_CONVERSACION,
  scriptCajonConversacion,
} from "./cajon-conversacion.ts";
import { escapar } from "./comun.ts";
import { sinDatos } from "./marco.ts";
import {
  cabecera,
  documento,
  estadoGeneral,
  fechaCorta,
  formulario,
  nombreActor,
  seccion,
} from "./operacion.ts";
import { nombreParametro } from "./parametros.ts";

export interface DatosConversaciones {
  gobernanza: EstadoGobernanza;
  guardia: VistaGuardia;
  tareas: Tarea[];
  escenarios: { clave: string; nombre: string; explica: string }[];
}

const ESTILOS_CONVERSACIONES = `
  .conversaciones { list-style: none; margin: 0; padding: 0; }
  .conversaciones > li { border-top: 1px solid var(--linea); padding: 1rem 0; display: grid; grid-template-columns: 15rem minmax(0, 1fr); gap: .5rem 1.5rem; }
  .conversaciones > li:last-child { border-bottom: 1px solid var(--linea); }
  .conversaciones .cual b { display: block; overflow-wrap: anywhere; }
  .conversaciones .cual small { display: block; font-size: .84375rem; color: var(--tinta-2); }
  .decisiones { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
  .decisiones li { display: grid; grid-template-columns: 7.25rem minmax(0, 1fr); gap: .5rem; }
  .decisiones .chip { justify-self: start; align-self: start; white-space: normal; border-radius: 0; }
  .decisiones small { color: var(--tinta-2); font-size: .84375rem; }
  .fin { margin: .625rem 0 0; font-size: .9rem; }
  .topes { columns: 2; column-gap: 3rem; margin: .5rem 0 0; }
  .topes div { display: flex; justify-content: space-between; gap: 1rem; padding: .4375rem 0; border-bottom: 1px solid var(--linea); break-inside: avoid; font-size: .9rem; }
  .topes dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  .extremos { list-style: none; margin: 1rem 0 0; padding: 0; }
  .extremos li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .375rem 1.25rem; align-items: center; padding: .625rem 0; border-top: 1px solid var(--linea); }
  .extremos form { margin: 0; }
  .extremos small { display: block; font-size: .84375rem; color: var(--tinta-2); max-width: 80ch; }
  @media (max-width: 820px) { .conversaciones > li { grid-template-columns: minmax(0, 1fr); } .topes { columns: 1; } }
`;

const ACCION: Readonly<Record<string, readonly [string, string]>> = {
  continuar: ["Sigue", "ok"],
  reconducir: ["Reconduce", "alerta"],
  derivar: ["Deriva", "curso"],
  finalizar: ["Finaliza", "mal"],
};

/** Por qué terminó la llamada (los motivos de /tools/cerrar-llamada, en dominio/guardian.ts). */
const CIERRE: Readonly<Record<string, string>> = {
  resuelto_en_llamada: "Se resolvió en la llamada",
  registrado_pendiente: "El caso quedó registrado",
  derivado: "Pasó a una persona",
  sin_respuesta: "Nadie respondió",
  broma: "Era una broma",
  abuso: "Trato abusivo",
  fuera_de_alcance: "No era un tema de postventa",
  manipulacion: "Intento de manipular al agente",
  limite: "Llegó a un tope",
  falla_tecnica: "Falla técnica",
  cliente_se_despide: "La persona se despidió",
  sin_motivo: "Sin motivo registrado",
};

function decision(d: Decision): string {
  const [nombre, clase] = ACCION[d.accion] ?? [d.accion, ""];
  return `<li><span class="chip ${clase}">${escapar(nombre)}</span><span>${escapar(d.motivo)}${d.bloqueada ? " <b>No se ejecutó.</b>" : ""}
    <small>${escapar(d.tool.slice(7).replaceAll("-", " "))}${d.tope > 0 ? `, ${String(d.valor)} de ${String(d.tope)}` : ""}</small>${d.excepcion ? `<br><span class="chip ok">${escapar(d.excepcion)}</span>` : ""}</span></li>`;
}

function sesion(s: Sesion): string {
  const cierre = s.cierre
    ? `${escapar(CIERRE[s.cierre.motivo] ?? nombreParametro(s.cierre.motivo))}${s.cierre.reclamo_id ? `. ${escapar(s.cierre.reclamo_id)} ${s.cierre.motivo === "resuelto_en_llamada" ? "quedó resuelto en la llamada" : "sigue abierto"}` : ""}`
    : s.estado === "finalizada"
      ? "Cerrada por tope"
      : "En curso o sin cierre registrado";
  return `<li><div class="cual"><b>${escapar(s.id)}</b>${s.emergencia ? `<span class="chip mal">emergencia</span>` : ""}
      <small>${fechaCorta(s.inicio)}</small>
      <small>${String(s.tools)} acciones, ${String(s.fallas_tecnicas)} fallas, ${String(s.datos_invalidos)} datos inválidos</small></div>
    <div>${
      s.decisiones.length
        ? `<ul class="decisiones">${s.decisiones.slice(-6).map(decision).join("")}</ul>`
        : `<span class="gris">Conversación normal: el guardián no intervino.</span>`
    }<p class="fin"><b>Fin de la llamada.</b> ${cierre}.</p></div></li>`;
}

function pendientes(tareas: readonly Tarea[]): string {
  const lista = tareas.filter(
    (t) =>
      (t.tipo === "modo_degradado" ||
        t.tipo === "mensaje_entrante" ||
        t.clave.startsWith("fallas:") ||
        t.clave.startsWith("fin_llamada:")) &&
      t.estado === "pendiente",
  );
  if (!lista.length) return "";
  return seccion(
    "pendientes",
    "Espera a una persona",
    "Cerrar la llamada no resuelve el reclamo. Esto quedó abierto, cortado o con fallas.",
    `<ul class="pasos-pendientes">${lista.map((t) => `<li>${escapar(t.siguiente_paso)}<small>${escapar(t.id)}, ${escapar(nombreActor(t.responsable))}, vence ${fechaCorta(t.vence)}</small></li>`).join("")}</ul>`,
  );
}

export function paginaConversaciones(inmobiliaria: string, d: DatosConversaciones): string {
  const g = d.guardia;
  const topes = Object.entries(g.limites)
    .map(
      ([k, v]) =>
        `<div><dt>${escapar(nombreParametro(k))}</dt><dd>${Number(v).toLocaleString("es-CL")}</dd></div>`,
    )
    .join("");
  const intervino = g.sesiones.filter((s) => s.decisiones.some((x) => x.accion !== "continuar"));
  const extremos = d.escenarios
    .map(
      (e) =>
        `<li><span><b>${escapar(e.nombre)}</b><small>${escapar(e.explica)}</small></span>${formulario("/api/conversaciones", "escenario", `<button type="submit">Probar</button>`, { escenario: e.clave })}</li>`,
    )
    .join("");
  const prueba =
    d.gobernanza.modo === "demo"
      ? `<details class="prueba-demo"><summary>Probar un caso extremo</summary>
        <p class="gris">Pasa por el guardián real, con los topes vigentes y respuestas de prueba. No ejecuta acciones, no llama a nadie ni gasta créditos. Solo está en modo demo.</p>
        <ul class="extremos">${extremos}</ul></details>`
      : "";
  return documento(
    "Conversaciones",
    inmobiliaria,
    "/conversaciones",
    `${ESTILOS_CONVERSACIONES}${ESTILOS_CAJON_CONVERSACION}`,
    `${cabecera("Conversaciones", "Qué permitió o frenó el guardián en cada conversación.", d.gobernanza, "conversaciones", "jefatura")}
    ${estadoGeneral([
      ["Conversaciones hoy", String(g.dia.conversaciones), escapar(g.dia.fecha)],
      [
        "Llamadas a técnicos hoy",
        String(g.dia.llamadas_tecnico),
        `Tope: ${String(g.limites.llamadas_tecnico_dia_max)} al día`,
      ],
      [
        "El guardián intervino",
        `${String(intervino.length)} de ${String(g.sesiones.length)}`,
        "Conversaciones recientes",
      ],
      [
        "Herramientas del agente",
        g.degradadas.length ? "Modo degradado" : "En orden",
        g.degradadas.length ? escapar(g.degradadas.join(", ")) : "Ninguna con fallas repetidas",
      ],
    ])}
    ${seccion(
      "llamadas",
      "Llamadas",
      "Todas las llamadas: las que siguen en curso y las ya guardadas, con su transcripción. Un clic abre la conversación; si sigue en curso, se actualiza sola.",
      `<ul class="lista-llamadas" id="lista-llamadas"><li class="vacio">Cargando las llamadas…</li></ul>`,
    )}
    ${pendientes(d.tareas)}
    ${seccion(
      "recientes",
      "Conversaciones recientes",
      "Una emergencia nunca se bloquea, aunque la conversación haya pasado un tope.",
      g.sesiones.length
        ? `<ul class="conversaciones">${g.sesiones.map(sesion).join("")}</ul>`
        : sinDatos(
            "Todavía no hay conversaciones",
            "Aparecen aquí cuando el agente atiende una llamada.",
            `<a class="boton" href="/llamada?prueba">Probar la llamada guionada</a>`,
          ),
    )}
    ${seccion(
      "topes",
      "Topes vigentes",
      `Regla <code>${escapar(g.regla)}</code>. La jefatura los cambia en <a href="/gobernanza#reglas">Gobernanza</a>. ElevenLabs corta además por duración y por silencio.`,
      `<details class="topes-plegados"><summary>Ver los topes</summary><dl class="topes">${topes}</dl></details>`,
    )}
    ${prueba}
    ${CAJON_CONVERSACION}
    <script>${scriptCajonConversacion({ lista: "lista-llamadas", cuantas: 30, soloTerminadas: false, vacio: "Todavía no hay llamadas." })}</script>`,
  );
}
