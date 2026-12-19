// /incidentes: lo que espera a una persona primero (alertas sin acuse y contactos preventivos por
// aprobar) y después cada incidente con sus reclamos, la evidencia (la conexión validada o su
// falta), las alertas de emergencia (que no esperan aprobación), los contactos preventivos, la
// solicitud única a la constructora y el historial. Los casos de prueba van al final, solo en modo
// demo: pasan por registrar_reclamo como una llamada real.

import { NOMBRE_ESTADO_SOLICITUD, type Solicitud } from "../dominio/constructora.ts";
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
import { sinDatos } from "./marco.ts";
import {
  cabecera,
  documento,
  fechaCorta,
  formulario,
  historial,
  nombreActor,
  pasosPendientes,
  porAtender,
  type Pendiente,
} from "./operacion.ts";

export interface DatosIncidentes {
  gobernanza: EstadoGobernanza;
  incidentes: Incidente[];
  solicitudes: Solicitud[];
  tareas: Tarea[];
  bandeja: Enviado[];
}

const API = "/api/incidentes";

const ESTILOS_INCIDENTES = `
  .incidente.gas { border-color: color-mix(in srgb, var(--error) 50%, var(--linea)); }
  .avisos { list-style: none; margin: 0; padding: 0; }
  .avisos > li { border-top: 1px solid var(--linea); padding: .75rem 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .375rem 1rem; align-items: start; }
  .avisos .quien { font-weight: 600; }
  .avisos small { display: block; font-weight: 400; font-size: .84375rem; color: var(--tinta-2); overflow-wrap: anywhere; }
  .avisos blockquote { margin: .5rem 0; padding: .625rem .875rem; background: var(--tablero); font-size: .9rem; }
  .avisos .detalle { grid-column: 1 / -1; }
  .detalle summary { cursor: pointer; width: fit-content; font-size: .84375rem; color: var(--enlace); }
  .detalle[open] summary { margin-bottom: .25rem; }
  .incidente > .detalle { margin: 0 0 1rem; }
  .incidente > .detalle p { margin: .5rem 0 0; color: var(--tinta-2); font-size: .875rem; max-width: 72ch; }
  .resumen-caso { margin: .25rem 0 .75rem; font-size: .9375rem; }
  .avisos .acciones { grid-column: 1 / -1; display: flex; gap: .5rem; flex-wrap: wrap; align-items: start; }
  .avisos .acciones form { margin: 0; }
  .avisos .acciones details { width: 100%; font-size: .875rem; }
  .avisos .acciones textarea { width: 100%; }
  .casos-prueba { display: flex; gap: .5rem; flex-wrap: wrap; }
  .casos-prueba form { margin: 0; }
`;

const ESTADO_CONTACTO: Readonly<Record<ContactoPreventivo["estado"], readonly [string, string]>> = {
  propuesto: ["Espera aprobación", "alerta"],
  aprobado: ["Aprobado", "curso"],
  enviado: ["Enviado, sin respuesta", "curso"],
  respondido: ["Respondido", "ok"],
  desconocido: ["Sin confirmar", "mal"],
  descartado: ["Descartado", ""],
};

const ROL_ALERTA: Readonly<Record<AlertaEmergencia["rol"], string>> = {
  guardia: "Guardia",
  administracion: "Administración",
  respaldo: "Respaldo",
  escalamiento: "Escalamiento",
};

const plural = (n: number, uno: string, varios: string) => `${String(n)} ${n === 1 ? uno : varios}`;

function salida(estado: string | null): string {
  if (!estado) return `<span class="chip">Sin enviar</span>`;
  const ok = cuentaComoEnviado(estado);
  const texto = estado === "enviado_demo" ? "En la bandeja del demo" : estado.replaceAll("_", " ");
  return `<span class="chip ${ok ? "ok" : "mal"}" title="${escapar(NOMBRE_ESTADO_SALIDA[estado as EstadoSalida])}">${escapar(texto)}</span>`;
}

function accionesContacto(c: ContactoPreventivo): string {
  if (c.estado === "propuesto")
    return `<div class="acciones">
      ${formulario(API, "aprobar_contacto", `<button type="submit" class="primario">Aprobar y enviar</button>`, { id: c.id, version: c.version })}
      ${formulario(API, "descartar_contacto", `<input name="motivo" aria-label="Motivo para descartar" placeholder="Motivo para descartar"><button type="submit">Descartar</button>`, { id: c.id })}
      <details><summary>Editar mensaje o destinatario</summary>${formulario(
        API,
        "editar_contacto",
        `<textarea name="mensaje" rows="3" aria-label="Mensaje">${escapar(c.mensaje)}</textarea><input name="destino" aria-label="Destinatario" value="${escapar(c.destino)}" size="16"><input name="motivo" aria-label="Motivo del cambio" placeholder="Motivo del cambio" size="20"><button type="submit">Guardar y volver a aprobar</button>`,
        { id: c.id },
      )}</details></div>`;
  if (c.estado === "enviado")
    return `<div class="acciones">
      ${formulario(API, "responder_contacto", `<button type="submit">Confirma daño</button>`, { id: c.id, respuesta: "confirma_dano" })}
      ${formulario(API, "responder_contacto", `<button type="submit">No observa daño</button>`, { id: c.id, respuesta: "sin_dano" })}
      ${formulario(API, "responder_contacto", `<button type="submit">No contesta</button>`, { id: c.id, respuesta: "sin_respuesta" })}</div>`;
  return "";
}

function contacto(c: ContactoPreventivo): string {
  const [nombre, clase] = ESTADO_CONTACTO[c.estado];
  const extras = [
    c.intentos ? plural(c.intentos, "intento", "intentos") : "",
    c.aprobacion ? `aprobado por ${escapar(nombreActor(c.aprobacion.por))}` : "",
    c.reclamo_vinculado
      ? `abrió el reclamo <a href="/traza?reclamo=${encodeURIComponent(c.reclamo_vinculado)}">${escapar(c.reclamo_vinculado)}</a>`
      : "",
    c.motivo ? escapar(c.motivo) : "",
  ].filter(Boolean);
  // Una línea por unidad; el mensaje, la evidencia y los datos de envío quedan plegados.
  return `<li><span class="quien">Unidad ${escapar(c.unidad)}</span>
    <span class="chip ${clase}">${nombre}</span>
    <details class="detalle"><summary>Ver el mensaje</summary><blockquote>${escapar(c.mensaje)}</blockquote>
      <small>${escapar(c.canal)} a ${escapar(c.destino)}${extras.length ? `. ${extras.join(", ")}` : ""}. Evidencia: ${escapar(c.evidencia)}. Contacto ${escapar(c.id)}, versión ${escapar(c.version)}</small></details>
    ${accionesContacto(c)}</li>`;
}

function alerta(a: AlertaEmergencia): string {
  return `<li><span class="quien">${escapar(a.nombre)}<small>${ROL_ALERTA[a.rol]}, ${escapar(a.destino)}</small></span>
    ${salida(a.salida)}
    <div class="acciones">${a.acuse ? `<span class="chip ok">Acusó recibo ${escapar(nombreActor(a.acuse.por))}, ${fechaCorta(a.acuse.hora)}</span>` : formulario(API, "acusar", `<button type="submit" class="primario">Acusar recibo</button>`, { id: a.id })}</div></li>`;
}

function chipIncidente(i: Incidente): string {
  if (i.estado === "bloqueado_sin_protocolo")
    return `<span class="chip mal">Bloqueado: falta el protocolo</span>`;
  if (i.estado === "cerrado") return `<span class="chip ok">Cerrado</span>`;
  return i.tipo === "gas"
    ? `<span class="chip mal">Emergencia</span>`
    : `<span class="chip alerta">Abierto</span>`;
}

function incidente(
  i: Incidente,
  solicitudes: readonly Solicitud[],
  tareas: readonly Tarea[],
): string {
  const s = solicitudes.find((x) => x.id === i.solicitud_id);
  const pendientes = tareas.filter(
    (t) => t.estado === "pendiente" && t.datos.incidente_id === i.id,
  );
  const reclamos = i.reclamos
    .map((r) => `<a href="/traza?reclamo=${encodeURIComponent(r)}">${escapar(r)}</a>`)
    .join(", ");
  const unidades = escapar(i.unidades.join(", "));
  const constructora = s
    ? `Constructora: <a href="/constructora#${encodeURIComponent(s.id)}">${escapar(NOMBRE_ESTADO_SOLICITUD[s.estado])}</a>`
    : "Sin solicitud a la constructora";
  return `<article class="expediente incidente ${i.tipo}" id="${escapar(i.id)}">
    <header><h2>${i.tipo === "gas" ? "Posible fuga de gas" : "Filtración"} en ${escapar(i.proyecto)}${i.torre ? `, torre ${escapar(i.torre)}` : ""}</h2>
      ${chipIncidente(i)}<span class="cuando">${escapar(i.id)}, ${fechaCorta(i.creado)}</span></header>
    <p class="resumen-caso">${i.unidades.length === 1 ? "Unidad" : "Unidades"} ${unidades} · ${reclamos}${i.tipo === "filtracion" ? ` · ${constructora}` : ""}</p>
    <details class="detalle"><summary>Por qué se juntan</summary><p>${i.evidencia.map(escapar).join("<br>")}</p>
      ${i.separados.length ? `<p>Separados: ${i.separados.map((x) => `${escapar(x.reclamo_id)}: ${escapar(x.motivo)}`).join("<br>")}</p>` : ""}</details>
    ${pasosPendientes(pendientes)}
    ${i.alertas.length ? `<h3>Alertas de emergencia</h3><ul class="avisos">${i.alertas.map(alerta).join("")}</ul>` : ""}
    ${i.contactos.length ? `<h3>Vecinos a avisar</h3><ul class="avisos">${i.contactos.map(contacto).join("")}</ul>` : ""}
    ${
      i.reclamos.length > 1
        ? `<details><summary>Separar un reclamo que no corresponde</summary>${formulario(
            API,
            "separar",
            `<select name="reclamo_id" aria-label="Reclamo">${i.reclamos
              .slice(1)
              .map((r) => `<option>${escapar(r)}</option>`)
              .join(
                "",
              )}</select><input name="motivo" aria-label="Motivo" placeholder="Por qué no está relacionado" size="28"><button type="submit">Separar reclamo</button>`,
            { id: i.id },
          )}</details>`
        : ""
    }
    ${historial(i.historial)}
  </article>`;
}

/** Primero las emergencias sin acuse; después, los incidentes sin protocolo y las aprobaciones. */
function pendientes(incidentes: readonly Incidente[]): Pendiente[] {
  const donde = (i: Incidente) =>
    `${escapar(i.proyecto)}${i.torre ? `, torre ${escapar(i.torre)}` : ""}`;
  const href = (i: Incidente) => `#${encodeURIComponent(i.id)}`;
  const gas = incidentes.flatMap((i): Pendiente[] => {
    const sin = i.alertas.filter((a) => !a.acuse).length;
    if (sin && i.estado === "bloqueado_sin_protocolo")
      return [
        {
          chip: "Sin protocolo",
          clase: "mal",
          texto: `${donde(i)}: posible fuga de gas en un edificio sin protocolo aprobado`,
          detalle: "Se avisó a la jefatura de turno. Una persona tiene que avisar al edificio",
          href: href(i),
          enlace: "Ver el caso",
        },
      ];
    return sin
      ? [
          {
            chip: "Sin acuse",
            clase: "mal",
            texto: `${donde(i)}: ${sin === 1 ? "una alerta de emergencia espera" : `${String(sin)} alertas de emergencia esperan`} acuse de recibo`,
            href: href(i),
            enlace: "Acusar recibo",
          },
        ]
      : [];
  });
  const aprobar = incidentes.flatMap((i): Pendiente[] => {
    const cola = i.contactos.filter((c) => c.estado === "propuesto");
    return cola.length
      ? [
          {
            chip: "Por aprobar",
            clase: "alerta",
            texto: `${donde(i)}: ${plural(cola.length, "contacto preventivo", "contactos preventivos")}`,
            detalle: `Unidades ${escapar(cola.map((c) => c.unidad).join(", "))}. Nada se envía sin tu aprobación`,
            href: href(i),
            enlace: "Revisar",
          },
        ]
      : [];
  });
  return [...gas, ...aprobar];
}

export function paginaIncidentes(
  inmobiliaria: string,
  d: DatosIncidentes,
  escenarios: Readonly<Record<string, string>>,
): string {
  const lista = [...d.incidentes].reverse();
  const casos = Object.entries(escenarios)
    .map(([id, t]) =>
      formulario(API, "simular", `<button type="submit">${escapar(t)}</button>`, { escenario: id }),
    )
    .join("");
  const prueba =
    d.gobernanza.modo === "demo"
      ? `<details class="prueba-demo"${lista.length ? "" : " open"}><summary>Registrar un caso de prueba</summary>
        <p class="gris">Crea un reclamo inventado por el mismo camino que una llamada: filtro, incidente y traza. Solo está en modo demo.</p>
        <div class="casos-prueba">${casos}</div></details>`
      : "";
  return documento(
    "Incidentes",
    inmobiliaria,
    "/incidentes",
    ESTILOS_INCIDENTES,
    `${cabecera("Incidentes", "Reclamos con una misma causa y los avisos por aprobar.", d.gobernanza, "incidentes", "ejecutivo")}
    ${lista.length ? porAtender(pendientes(lista), "No hay alertas sin acuse ni avisos por aprobar.") : ""}
    ${lista.length ? lista.map((i) => incidente(i, d.solicitudes, d.tareas)).join("") : sinDatos("Sin incidentes", "Se abre uno cuando alguien reporta agua activa o una posible fuga de gas.")}
    ${prueba}`,
  );
}
