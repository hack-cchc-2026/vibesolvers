// /constructora: la bandeja de solicitudes de terreno. Cada solicitud muestra por qué la asistencia
// remota no basta, las unidades afectadas, la cobertura preliminar y la regla que la autorizó.
// La constructora acepta (se coordina la visita), pide antecedentes o declina con motivo.

import {
  NOMBRE_ESTADO_SOLICITUD,
  type EstadoSolicitud,
  type Solicitud,
} from "../dominio/constructora.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Tarea } from "../dominio/tareas.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosConstructora {
  gobernanza: EstadoGobernanza;
  solicitudes: Solicitud[];
  tareas: Tarea[];
}

const API = "/api/constructora";

const CLASE: Readonly<Record<EstadoSolicitud, string>> = {
  enviada: "alerta",
  aceptada: "ok",
  antecedentes_pedidos: "alerta",
  declinada: "mal",
};

function acciones(s: Solicitud): string {
  if (s.estado === "enviada")
    return `<div class="acciones">
      ${formulario(API, "responder", `<button type="submit" class="primario">Aceptar y coordinar</button>`, { id: s.id, respuesta: "aceptar" })}
      ${formulario(API, "responder", `<input name="motivo" placeholder="¿Qué antecedente falta?" size="26"><button type="submit">Pedir antecedentes</button>`, { id: s.id, respuesta: "pedir_antecedentes" })}
      ${formulario(API, "responder", `<input name="motivo" placeholder="Motivo para declinar" size="22"><button type="submit" class="peligro">Declinar</button>`, { id: s.id, respuesta: "declinar" })}
    </div>`;
  if (s.estado === "antecedentes_pedidos")
    return formulario(
      API,
      "completar",
      `<input name="antecedente" placeholder="Antecedente recabado por postventa" size="40"><button type="submit">Actualizar la solicitud</button>`,
      { id: s.id },
    );
  return "";
}

function tarjeta(s: Solicitud, tareas: readonly Tarea[]): string {
  const c = s.contenido;
  const campos: [string, string][] = [
    ["Síntoma", c.sintoma],
    ["Ubicación", c.ubicacion],
    ["Unidades afectadas", c.unidades_afectadas.join(", ")],
    ["Evolución", c.evolucion],
    ["Riesgo", c.riesgo],
    ["Pruebas", c.pruebas],
    ["Por qué no basta lo remoto", c.por_que_no_basta_remoto],
    ["Cobertura preliminar", c.cobertura_preliminar],
    ["Especialidad", c.especialidad],
    ["Pregunta para terreno", c.pregunta_terreno],
    ["Regla que la autorizó", c.regla],
  ];
  const pref = s.preferencia
    ? `${s.preferencia.fecha} ${s.preferencia.preferencia}${s.preferencia.hora === null ? "" : `, a las ${String(s.preferencia.hora)}`}`
    : "sin preferencia anotada";
  const pendientes = tareas.filter(
    (t) => t.estado === "pendiente" && t.datos.solicitud_id === s.id,
  );
  return `<article class="tarjeta solicitud" id="${escapar(s.id)}">
    <header class="fila">
      <strong>${escapar(s.id)}</strong>
      <span class="chip ${CLASE[s.estado]}">${escapar(s.estado.replaceAll("_", " "))}</span>
      <span class="gris">${escapar(NOMBRE_ESTADO_SOLICITUD[s.estado])}</span>
      <span class="gris" style="margin-left:auto">${escapar(s.empresa)} · ${fechaCorta(s.creado)}</span>
    </header>
    <p class="gris">Reclamos: ${s.reclamos.map((r) => `<a href="/traza?reclamo=${encodeURIComponent(r)}">${escapar(r)}</a>`).join(", ")}${s.incidente_id ? ` · incidente <a href="/incidentes#${encodeURIComponent(s.incidente_id)}">${escapar(s.incidente_id)}</a>` : ""} · preferencia del residente: ${escapar(pref)}${s.responsable_postventa ? ` · responsable en postventa: ${escapar(s.responsable_postventa)}` : ""}</p>
    <dl class="campos">${campos.map(([k, v]) => `<dt>${k}</dt><dd>${escapar(v)}</dd>`).join("")}</dl>
    ${c.antecedentes.length ? `<details><summary>Antecedentes y fuentes (${String(c.antecedentes.length + c.fuentes.length)})</summary><ul>${[...c.antecedentes, ...c.fuentes].map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></details>` : ""}
    ${acciones(s)}
    ${pendientes.length ? `<p class="gris">Pendiente: ${pendientes.map((t) => `${escapar(t.siguiente_paso)} (responsable: ${escapar(t.responsable)})`).join("; ")}</p>` : ""}
    <details><summary>Historial</summary><table><tr><th>Cuándo</th><th>Quién</th><th>Qué</th></tr>${[
      ...s.historial,
    ]
      .reverse()
      .map(
        (p) =>
          `<tr><td>${fechaCorta(p.hora)}</td><td>${escapar(p.actor)}</td><td>${escapar(p.accion.replaceAll("_", " "))}: ${escapar(p.detalle)}</td></tr>`,
      )
      .join("")}</table></details>
  </article>`;
}

export function paginaConstructora(inmobiliaria: string, d: DatosConstructora): string {
  const lista = [...d.solicitudes].reverse();
  return documento(
    "Constructora",
    inmobiliaria,
    "/constructora",
    `.solicitud .fila { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
     .solicitud .acciones { display: flex; gap: 6px 14px; flex-wrap: wrap; }`,
    `${cabecera("Constructora", "", d.gobernanza, "constructora", "constructora")}
    <p class="gris">Recibir una solicitud no implica aceptar el caso. Pedir antecedentes, declinar o no responder no cierra el reclamo ni confirma una visita.</p>
    ${lista.length ? lista.map((s) => tarjeta(s, d.tareas)).join("") : `<div class="tarjeta gris">No hay solicitudes. Llegan solo las que pasaron el filtro: inspección física necesaria, destinatario identificado y antecedentes completos.</div>`}`,
  );
}
