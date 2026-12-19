// /incidentes: cada incidente con sus reclamos, la evidencia (la conexión validada o su falta),
// la cola de aprobaciones de contactos preventivos (separada de las alertas de emergencia, que no
// esperan aprobación), la solicitud única a la constructora y el historial. Arriba, los escenarios
// del demo: pasan por registrar_reclamo como una llamada real.

import type { Solicitud } from "../dominio/constructora.ts";
import type { EstadoGobernanza } from "../dominio/gobernanza.ts";
import type { AlertaEmergencia, ContactoPreventivo, Incidente } from "../dominio/incidentes.ts";
import {
  cuentaComoEnviado,
  NOMBRE_ESTADO_SALIDA,
  type EstadoSalida,
  type Enviado,
} from "../dominio/salida.ts";
import type { Tarea } from "../dominio/tareas.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosIncidentes {
  gobernanza: EstadoGobernanza;
  incidentes: Incidente[];
  solicitudes: Solicitud[];
  tareas: Tarea[];
  bandeja: Enviado[];
}

const API = "/api/incidentes";

const CLASE_CONTACTO: Readonly<Record<ContactoPreventivo["estado"], string>> = {
  propuesto: "alerta",
  aprobado: "curso",
  enviado: "curso",
  respondido: "ok",
  desconocido: "mal",
  descartado: "",
};

function salida(estado: string | null): string {
  if (!estado) return `<span class="chip">sin enviar</span>`;
  const ok = cuentaComoEnviado(estado);
  const texto = estado === "enviado_demo" ? "en la bandeja del demo" : estado.replaceAll("_", " ");
  return `<span class="chip ${ok ? "ok" : "mal"}" title="${escapar(NOMBRE_ESTADO_SALIDA[estado as EstadoSalida])}">${escapar(texto)}</span>`;
}

function filaContacto(c: ContactoPreventivo): string {
  const acciones =
    c.estado === "propuesto"
      ? `${formulario(API, "aprobar_contacto", `<button type="submit" class="primario">Aprobar y enviar</button>`, { id: c.id, version: c.version })}
         ${formulario(API, "descartar_contacto", `<input name="motivo" placeholder="Motivo" size="14"><button type="submit">Descartar</button>`, { id: c.id })}
         <details><summary>Editar mensaje o destinatario</summary>${formulario(
           API,
           "editar_contacto",
           `<textarea name="mensaje" rows="3" cols="50">${escapar(c.mensaje)}</textarea><input name="destino" value="${escapar(c.destino)}" size="16"><input name="motivo" placeholder="Motivo" size="16"><button type="submit">Guardar (anula la aprobación)</button>`,
           { id: c.id },
         )}</details>`
      : c.estado === "enviado"
        ? `${formulario(API, "responder_contacto", `<button type="submit">Confirma daño</button>`, { id: c.id, respuesta: "confirma_dano" })}
           ${formulario(API, "responder_contacto", `<button type="submit">No observa daño</button>`, { id: c.id, respuesta: "sin_dano" })}
           ${formulario(API, "responder_contacto", `<button type="submit">No contesta</button>`, { id: c.id, respuesta: "sin_respuesta" })}`
        : "";
  return `<tr>
    <td><b>${escapar(c.id)}</b><br><span class="gris">unidad ${escapar(c.unidad)} · ${escapar(c.canal)} ${escapar(c.destino)}</span></td>
    <td><span class="chip ${CLASE_CONTACTO[c.estado]}">${escapar(c.estado)}</span>${c.intentos ? `<br><span class="gris">${String(c.intentos)} intento${c.intentos === 1 ? "" : "s"}</span>` : ""}${c.reclamo_vinculado ? `<br>reclamo <a href="/traza?reclamo=${encodeURIComponent(c.reclamo_vinculado)}">${escapar(c.reclamo_vinculado)}</a>` : ""}${c.motivo ? `<br><span class="gris">${escapar(c.motivo)}</span>` : ""}</td>
    <td class="mensaje">«${escapar(c.mensaje)}»<br><span class="gris">Evidencia: ${escapar(c.evidencia)} · versión ${escapar(c.version)}${c.aprobacion ? ` · aprobada por ${escapar(c.aprobacion.por)}` : ""}</span></td>
    <td>${acciones}</td></tr>`;
}

function filaAlerta(a: AlertaEmergencia): string {
  return `<tr><td><b>${escapar(a.nombre)}</b><br><span class="gris">${escapar(a.rol)} · ${escapar(a.destino)}</span></td>
    <td>${salida(a.salida)}</td>
    <td>${a.acuse ? `<span class="chip ok">acusó ${escapar(a.acuse.por)} · ${fechaCorta(a.acuse.hora)}</span>` : formulario(API, "acusar", `<button type="submit">Acusar recibo</button>`, { id: a.id })}</td></tr>`;
}

function tarjeta(
  i: Incidente,
  solicitudes: readonly Solicitud[],
  tareas: readonly Tarea[],
): string {
  const s = solicitudes.find((x) => x.id === i.solicitud_id);
  const pendientes = tareas.filter(
    (t) => t.estado === "pendiente" && t.datos.incidente_id === i.id,
  );
  const estado =
    i.estado === "bloqueado_sin_protocolo"
      ? `<span class="chip mal">bloqueado: sin protocolo</span>`
      : `<span class="chip ${i.tipo === "gas" ? "mal" : "alerta"}">${i.tipo === "gas" ? "emergencia" : "abierto"}</span>`;
  const reclamos = i.reclamos
    .map((r) => `<a href="/traza?reclamo=${encodeURIComponent(r)}">${escapar(r)}</a>`)
    .join(", ");
  return `<article class="tarjeta incidente ${i.tipo}" id="${escapar(i.id)}">
    <header class="fila"><strong>${escapar(i.id)}</strong> ${estado}
      <span>${i.tipo === "gas" ? "Posible fuga de gas" : "Filtración"} · ${escapar(i.proyecto)}${i.torre ? `, torre ${escapar(i.torre)}` : ""}</span>
      <span class="gris" style="margin-left:auto">${fechaCorta(i.creado)}</span></header>
    <dl class="campos">
      <dt>Reclamos</dt><dd>${reclamos} <span class="gris">(unidades ${escapar(i.unidades.join(", "))})</span></dd>
      <dt>Evidencia</dt><dd>${i.evidencia.map(escapar).join("<br>")}</dd>
      ${i.tipo === "filtracion" ? `<dt>Constructora</dt><dd>${s ? `Una sola solicitud: <a href="/constructora#${encodeURIComponent(s.id)}">${escapar(s.id)}</a> (${escapar(s.estado.replaceAll("_", " "))}, ${String(s.reclamos.length)} reclamo${s.reclamos.length === 1 ? "" : "s"})` : "Sin solicitud (no pasó el filtro o no hay destinatario)"}</dd>` : ""}
      ${i.separados.length ? `<dt>Separados</dt><dd>${i.separados.map((x) => `${escapar(x.reclamo_id)}: ${escapar(x.motivo)}`).join("<br>")}</dd>` : ""}
    </dl>
    ${
      i.alertas.length
        ? `<h3>Alertas de emergencia <span class="gris">(protocolo del edificio, sin cola de aprobaciones)</span></h3>
           <table><tr><th>A quién</th><th>Salida</th><th>Acuse</th></tr>${i.alertas.map(filaAlerta).join("")}</table>`
        : ""
    }
    ${
      i.contactos.length
        ? `<h3>Contactos preventivos <span class="gris">(no identifican a quien reportó)</span></h3>
           <table><tr><th>Contacto</th><th>Estado</th><th>Mensaje</th><th></th></tr>${i.contactos.map(filaContacto).join("")}</table>`
        : ""
    }
    ${
      i.reclamos.length > 1
        ? formulario(
            API,
            "separar",
            `<select name="reclamo_id">${i.reclamos
              .slice(1)
              .map((r) => `<option>${escapar(r)}</option>`)
              .join(
                "",
              )}</select><input name="motivo" placeholder="Por qué no está relacionado" size="28"><button type="submit">Separar reclamo</button>`,
            { id: i.id },
          )
        : ""
    }
    ${pendientes.length ? `<p class="gris">Pendiente: ${pendientes.map((t) => `${escapar(t.siguiente_paso)} (${escapar(t.responsable)}, vence ${fechaCorta(t.vence)})`).join("; ")}</p>` : ""}
    <details><summary>Historial (${String(i.historial.length)})</summary><table>${[...i.historial]
      .reverse()
      .map(
        (p) =>
          `<tr><td>${fechaCorta(p.hora)}</td><td>${escapar(p.actor)}</td><td>${escapar(p.detalle)}</td></tr>`,
      )
      .join("")}</table></details>
  </article>`;
}

export function paginaIncidentes(
  inmobiliaria: string,
  d: DatosIncidentes,
  escenarios: Readonly<Record<string, string>>,
): string {
  const cola = d.incidentes.flatMap((i) => i.contactos.filter((c) => c.estado === "propuesto"));
  const alertas = d.incidentes.flatMap((i) => i.alertas.filter((a) => !a.acuse));
  const botones = Object.entries(escenarios)
    .map(([id, t]) =>
      formulario(API, "simular", `<button type="submit">${escapar(t)}</button>`, { escenario: id }),
    )
    .join("");
  const lista = [...d.incidentes].reverse();
  return documento(
    "Incidentes",
    inmobiliaria,
    "/incidentes",
    `.incidente .fila { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
     .incidente.gas { border-left: 3px solid var(--error); }
     .incidente h3 { font-size: 14px; margin: 16px 0 6px; }
     .incidente td.mensaje { max-width: 420px; }
     .escenarios { display: flex; gap: 8px; flex-wrap: wrap; }
     .resumen { display: flex; gap: 10px; flex-wrap: wrap; margin: 6px 0 14px; }`,
    `${cabecera("Incidentes", "", d.gobernanza, "incidentes", "ejecutivo")}
    <div class="resumen">
      <span class="chip ${cola.length ? "alerta" : ""}">Cola de aprobaciones: ${String(cola.length)} contacto${cola.length === 1 ? "" : "s"} preventivo${cola.length === 1 ? "" : "s"}</span>
      <span class="chip ${alertas.length ? "mal" : ""}">Alertas de emergencia sin acuse: ${String(alertas.length)}</span>
    </div>
    <div class="tarjeta"><h2>Escenarios del demo</h2>
      <p class="gris">Registran un reclamo inventado por el mismo camino que una llamada (filtro, incidente, traza). Solo en modo demo.</p>
      <div class="escenarios">${botones}</div></div>
    ${lista.length ? lista.map((i) => tarjeta(i, d.solicitudes, d.tareas)).join("") : `<div class="tarjeta gris">Sin incidentes. Un aviso de agua activa o de posible fuga de gas abre uno.</div>`}`,
  );
}
