// /constructora: la bandeja de solicitudes de terreno, primero las que esperan respuesta. Cada una
// muestra por qué la asistencia remota no basta, las unidades afectadas, la cobertura preliminar y
// la regla que la autorizó. La constructora acepta (se coordina la visita), pide antecedentes o
// declina con motivo.

import {
  NOMBRE_ESTADO_SOLICITUD,
  type EstadoSolicitud,
  type Solicitud,
} from "../dominio/constructora.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { Tarea } from "../dominio/tareas.ts";
import { escapar } from "./comun.ts";
import { sinDatos } from "./marco.ts";
import {
  cabecera,
  documento,
  fechaCorta,
  formulario,
  historial,
  pasosPendientes,
  seccion,
} from "./operacion.ts";

export interface DatosConstructora {
  gobernanza: EstadoGobernanza;
  solicitudes: Solicitud[];
  tareas: Tarea[];
}

const API = "/api/constructora";

const ESTILOS_CONSTRUCTORA = `
  .solicitud .razon { margin: .75rem 0 0; max-width: 72ch; }
  .resumen-solicitud { margin: .75rem 0 1rem; font-size: .875rem; color: var(--tinta-2); }
  .ficha-completa { margin: 1rem 0; }
  .ficha-completa summary { cursor: pointer; width: fit-content; font-size: .84375rem; color: var(--enlace); }
  .respuesta { display: grid; gap: .75rem; margin-top: 1.25rem; padding-top: 1.125rem; border-top: 1px solid var(--linea); justify-items: start; }
  .respuesta form { margin: 0; }
  .respuesta .otras { display: flex; gap: .75rem 1.5rem; flex-wrap: wrap; }
`;

const CHIP: Readonly<Record<EstadoSolicitud, readonly [string, string]>> = {
  enviada: ["Espera respuesta", "alerta"],
  aceptada: ["Aceptada", "ok"],
  antecedentes_pedidos: ["Faltan antecedentes", "alerta"],
  declinada: ["Declinada", "mal"],
};

function acciones(s: Solicitud): string {
  if (s.estado === "enviada")
    return `<div class="respuesta">
      ${formulario(API, "responder", `<button type="submit" class="primario">Aceptar y coordinar</button>`, { id: s.id, respuesta: "aceptar" })}
      <div class="otras">${formulario(API, "responder", `<input name="motivo" aria-label="Qué antecedente falta" placeholder="Qué antecedente falta" size="24"><button type="submit">Pedir antecedentes</button>`, { id: s.id, respuesta: "pedir_antecedentes" })}
      ${formulario(API, "responder", `<input name="motivo" aria-label="Motivo para declinar" placeholder="Motivo para declinar" size="24"><button type="submit" class="peligro">Declinar</button>`, { id: s.id, respuesta: "declinar" })}</div>
    </div>`;
  if (s.estado === "antecedentes_pedidos")
    return `<div class="respuesta">${formulario(
      API,
      "completar",
      `<input name="antecedente" aria-label="Antecedente que reunió postventa" placeholder="Antecedente que reunió postventa" size="40"><button type="submit" class="primario">Actualizar la solicitud</button>`,
      { id: s.id },
    )}</div>`;
  return "";
}

function solicitud(s: Solicitud, tareas: readonly Tarea[]): string {
  const c = s.contenido;
  const campos: [string, string][] = [
    ["Riesgo", c.riesgo],
    ["Unidades afectadas", c.unidades_afectadas.join(", ")],
    ["Pregunta para terreno", c.pregunta_terreno],
    ["Cobertura preliminar", c.cobertura_preliminar],
    ["Especialidad", c.especialidad],
    ["Evolución", c.evolucion],
    ["Pruebas", c.pruebas],
    ["Preferencia del residente", preferencia(s)],
    ...(s.responsable_postventa
      ? [["Responsable en postventa", s.responsable_postventa] satisfies [string, string]]
      : []),
    ["Regla que la autorizó", c.regla],
  ];
  const pendientes = tareas.filter(
    (t) => t.estado === "pendiente" && t.datos.solicitud_id === s.id,
  );
  const [nombre, clase] = CHIP[s.estado];
  const antecedentes = [...c.antecedentes, ...c.fuentes];
  const reclamos = s.reclamos
    .map((r) => `<a href="/traza?reclamo=${encodeURIComponent(r)}">${escapar(r)}</a>`)
    .join(", ");
  return `<article class="expediente solicitud" id="${escapar(s.id)}">
    <header><h2>${escapar(c.ubicacion)}</h2><span class="chip ${clase}" title="${escapar(NOMBRE_ESTADO_SOLICITUD[s.estado])}">${nombre}</span>
      <span class="cuando">${escapar(s.id)}, ${fechaCorta(s.creado)}</span></header>
    <p class="razon">${escapar(c.sintoma)}.</p>
    <p class="razon"><b>Por qué necesita terreno.</b> ${escapar(c.por_que_no_basta_remoto)}.</p>
    <p class="resumen-solicitud">${escapar(c.especialidad)} · ${escapar(preferencia(s))} · ${reclamos}</p>
    ${pasosPendientes(pendientes)}
    ${acciones(s)}
    <details class="ficha-completa"><summary>Ver la ficha completa</summary>
    <dl class="campos">${campos.map(([k, v]) => `<dt>${k}</dt><dd>${escapar(v)}</dd>`).join("")}
      <dt>Casos vinculados</dt><dd>${reclamos}${s.incidente_id ? `, incidente <a href="/incidentes#${encodeURIComponent(s.incidente_id)}">${escapar(s.incidente_id)}</a>` : ""}. Responde ${escapar(s.empresa)}</dd></dl></details>
    ${antecedentes.length ? `<details><summary>Antecedentes y fuentes (${String(antecedentes.length)})</summary><ul>${antecedentes.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></details>` : ""}
    ${historial(s.historial.map((p) => ({ hora: p.hora, actor: p.actor, detalle: `${p.accion.replaceAll("_", " ")}: ${p.detalle}` })))}
  </article>`;
}

function preferencia(s: Solicitud): string {
  const p = s.preferencia;
  if (!p) return "Sin preferencia anotada";
  return `${p.fecha}, ${p.preferencia}${p.hora === null ? "" : `, a las ${String(p.hora)}:00`}`;
}

export function paginaConstructora(inmobiliaria: string, d: DatosConstructora): string {
  const lista = [...d.solicitudes].reverse();
  const de = (...estados: EstadoSolicitud[]) => lista.filter((s) => estados.includes(s.estado));
  const grupo = (id: string, titulo: string, sub: string, s: readonly Solicitud[]) =>
    s.length ? seccion(id, titulo, sub, s.map((x) => solicitud(x, d.tareas)).join("")) : "";
  return documento(
    "Constructora",
    inmobiliaria,
    "/constructora",
    ESTILOS_CONSTRUCTORA,
    `${cabecera("Constructora", "Visitas que necesitan tu respuesta.", d.gobernanza, "constructora", "constructora")}
    ${
      lista.length
        ? `${grupo("por-responder", `Por responder (${String(de("enviada").length)})`, "", de("enviada"))}
          ${grupo("antecedentes", "Esperan antecedentes de postventa", "", de("antecedentes_pedidos"))}
          ${grupo("respondidas", "Respondidas", "", de("aceptada", "declinada"))}`
        : sinDatos(
            "No hay solicitudes",
            "Llegan solo las que pasaron el filtro: necesitan inspección física, tienen destinatario y antecedentes completos.",
          )
    }`,
  );
}
