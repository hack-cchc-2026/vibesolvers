// /conversaciones: el guardián de la conversación a la vista. Los topes vigentes (regla
// versionada, la jefatura los cambia en /gobernanza), el uso del día, las herramientas en modo
// degradado y cada conversación con sus decisiones y su motivo de cierre. Arriba, escenarios
// extremos que pasan por el guardián real con respuestas de prueba (no ejecutan tools).

import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Sesion } from "../dominio/guardian.ts";
import type { Tarea } from "../dominio/tareas.ts";
import type { VistaGuardia } from "../transporte/guardia.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosConversaciones {
  gobernanza: EstadoGobernanza;
  guardia: VistaGuardia;
  tareas: Tarea[];
  escenarios: { clave: string; nombre: string; explica: string }[];
}

const ETIQUETA: Readonly<Record<string, string>> = {
  duracion_aviso_min: "Aviso de llamada larga (min)",
  duracion_max_min: "Duración máxima (min)",
  tools_max: "Acciones por conversación",
  tools_por_minuto_max: "Acciones por minuto (ráfaga)",
  errores_consecutivos_max: "Fallas técnicas seguidas",
  datos_invalidos_max: "Datos inválidos",
  busquedas_max: "Búsquedas de horario",
  agendar_max: "Intentos de agendar (cada uno llama a un técnico)",
  contactos_tecnico_max: "Solicitudes de contacto",
  derivaciones_max: "Derivaciones",
  reclamos_nuevos_max: "Avisos nuevos por conversación",
  manual_max: "Consultas al manual",
  costo_max_usd: "Gasto estimado por conversación (US$)",
  llamadas_tecnico_dia_max: "Llamadas a técnicos por día",
  conversaciones_dia_max: "Conversaciones por día (luego modo mínimo)",
  reclamos_unidad_dia_max: "Avisos de una misma unidad por día",
  conversaciones_llamante_dia_max: "Llamadas de un mismo número por día",
  falla_global_umbral: "Fallas para el modo degradado",
  falla_global_ventana_min: "Ventana del modo degradado (min)",
};

const CHIP: Readonly<Record<string, string>> = {
  continuar: "",
  reconducir: "alerta",
  derivar: "curso",
  finalizar: "mal",
};

function filaSesion(s: Sesion): string {
  const decisiones = s.decisiones.length
    ? s.decisiones
        .slice(-6)
        .map(
          (d) =>
            `<div><span class="chip ${CHIP[d.accion] ?? ""}">${escapar(d.accion)}</span> ${escapar(d.tool.slice(7))}: ${escapar(d.motivo)} ${d.tope > 0 ? `<span class="gris">(${String(d.valor)} de ${String(d.tope)})</span>` : ""}${d.bloqueada ? ` <b>bloqueada</b>` : ""}${d.excepcion ? `<br><span class="chip ok">${escapar(d.excepcion)}</span>` : ""}</div>`,
        )
        .join("")
    : `<span class="gris">sin decisiones: conversación normal</span>`;
  const cierre = s.cierre
    ? `${escapar(s.cierre.motivo.replaceAll("_", " "))}${s.cierre.reclamo_id ? `<br><span class="gris">${escapar(s.cierre.reclamo_id)} ${s.cierre.motivo === "resuelto_en_llamada" ? "resuelto en la llamada" : "sigue abierto"}</span>` : ""}`
    : `<span class="gris">${s.estado === "finalizada" ? "cerrada por tope" : "en curso o sin cierre"}</span>`;
  return `<tr><td><code>${escapar(s.id)}</code>${s.emergencia ? ` <span class="chip mal">emergencia</span>` : ""}<br><span class="gris">${fechaCorta(s.inicio)}</span></td>
    <td>${String(s.tools)}</td><td>${String(s.fallas_tecnicas)} / ${String(s.datos_invalidos)}</td>
    <td>${decisiones}</td><td>${cierre}</td></tr>`;
}

export function paginaConversaciones(inmobiliaria: string, d: DatosConversaciones): string {
  const g = d.guardia;
  const topes = Object.entries(g.limites)
    .map(([k, v]) => `<tr><td>${escapar(ETIQUETA[k] ?? k)}</td><td><b>${String(v)}</b></td></tr>`)
    .join("");
  const escenarios = d.escenarios
    .map((e) =>
      formulario(
        "/api/conversaciones",
        "escenario",
        `<button type="submit" title="${escapar(e.explica)}">${escapar(e.nombre)}</button>`,
        { escenario: e.clave },
      ),
    )
    .join("");
  const tareas = d.tareas.filter(
    (t) =>
      (t.tipo === "modo_degradado" ||
        t.tipo === "mensaje_entrante" ||
        t.clave.startsWith("fallas:") ||
        t.clave.startsWith("fin_llamada:")) &&
      t.estado === "pendiente",
  );
  return documento(
    "Conversaciones",
    inmobiliaria,
    "/conversaciones",
    `.escenarios { display: flex; flex-wrap: wrap; gap: 8px; }
     .escenarios form { margin: 0; }
     .lista-explica li { margin: 2px 0; }`,
    `${cabecera("Conversaciones", "", d.gobernanza, "conversaciones", "jefatura")}
    <div class="tarjeta"><h2>Guardián de la conversación <span class="gris">regla ${escapar(g.regla)}</span></h2>
      <p>Revisa cada acción del agente <b>antes</b> de ejecutarla, en el servidor y sin depender del modelo: reconduce, ofrece una persona o cierra con motivo. Una emergencia nunca se bloquea, y cerrar la llamada no cierra el reclamo. Además, ElevenLabs corta por duración y por silencio (límites duros del agente).</p>
      <p class="gris">Hoy (${escapar(g.dia.fecha)}): ${String(g.dia.conversaciones)} conversaciones, ${String(g.dia.llamadas_tecnico)} llamadas a técnicos. ${g.degradadas.length ? `<span class="chip mal">Modo degradado: ${escapar(g.degradadas.join(", "))}</span>` : "Ninguna herramienta en modo degradado."}</p>
    </div>
    <div class="tarjeta"><h2>Probar un caso extremo</h2>
      <p class="gris">Pasan por el guardián real (topes vigentes, traza y tareas) con respuestas de prueba: no ejecutan tools, no llaman a nadie ni gastan créditos. Solo en modo demo.</p>
      <div class="escenarios">${escenarios}</div>
      <ul class="gris lista-explica">${d.escenarios.map((e) => `<li><b>${escapar(e.nombre)}:</b> ${escapar(e.explica)}</li>`).join("")}</ul>
    </div>
    <div class="tarjeta"><h2>Conversaciones recientes</h2>
      ${g.sesiones.length ? `<div class="tabla"><table><tr><th>Conversación</th><th>Acciones</th><th>Fallas / datos inválidos</th><th>Decisiones del guardián</th><th>Fin de la llamada</th></tr>${g.sesiones.map(filaSesion).join("")}</table></div>` : `<p class="gris">Todavía no hay conversaciones con el agente.</p>`}
    </div>
    ${tareas.length ? `<div class="tarjeta"><h2>Pendientes al terminar las llamadas</h2><p class="gris">Cerrar la llamada no resuelve el reclamo: lo que quedó abierto, cortado o con fallas espera a una persona.</p><table><tr><th>Tarea</th><th>Responsable</th><th>Vence</th><th>Qué</th></tr>${tareas.map((t) => `<tr><td>${escapar(t.id)}</td><td>${escapar(t.responsable)}</td><td>${fechaCorta(t.vence)}</td><td>${escapar(t.siguiente_paso)}</td></tr>`).join("")}</table></div>` : ""}
    <div class="tarjeta"><h2>Topes vigentes</h2>
      <p class="gris">La jefatura los cambia publicando una versión nueva de <code>limites_conversacion</code> en /gobernanza; cada decisión cita la versión que aplicó.</p>
      <table>${topes}</table>
    </div>`,
  );
}
