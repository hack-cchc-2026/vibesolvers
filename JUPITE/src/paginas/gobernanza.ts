// /gobernanza: el modo (demo, observación, piloto), las pausas, las reglas versionadas con su
// historial y restauración, la matriz de permisos por actor y la bandeja con el estado de cada
// salida. Se arma en el servidor; el script de operación solo envía los formularios.

import { PROYECTOS } from "../datos/demo.ts";
import { ACTORES, MODOS, NOMBRE_ACTOR, type EstadoGobernanza } from "../dominio/gobernanza.ts";
import { citaRegla, type VersionRegla } from "../dominio/reglas.ts";
import { cuentaComoEnviado, NOMBRE_ESTADO_SALIDA, type Enviado } from "../dominio/salida.ts";
import { escapar } from "./comun.ts";
import { cabecera, documento, fechaCorta, formulario } from "./operacion.ts";

export interface DatosGobernanza {
  estado: EstadoGobernanza;
  reglas: { vigente: VersionRegla; versiones: VersionRegla[] }[];
  bandeja: Enviado[];
  permisos: Readonly<Record<string, { actores: readonly string[]; motivo: boolean }>>;
  /** Los edificios que se pueden habilitar en el piloto (los importados, o los del demo). */
  proyectos?: readonly string[];
  /** El proveedor de SMS/WhatsApp configurado (Twilio), o null si no hay. */
  proveedor?: { nombre: string; canales: readonly string[] } | null;
}

const API = "/api/gobernanza";
const MOTIVO = `<input name="motivo" placeholder="Motivo (obligatorio)" size="26">`;

/** El proveedor de mensajería: la prueba con un destinatario interno y la telefonía verificada. */
function tarjetaMensajeria(g: EstadoGobernanza, p: DatosGobernanza["proveedor"]): string {
  const estado = p
    ? `<span class="chip ok">${escapar(p.nombre)}</span> configurado para ${escapar(p.canales.join(" y "))}`
    : `<span class="chip mal">sin proveedor</span> <span class="gris">(faltan las variables TWILIO_*: lo del piloto queda en la cola manual)</span>`;
  const canales = (p?.canales ?? [])
    .map((c) => `<option value="${escapar(c)}">${escapar(c)}</option>`)
    .join("");
  const probar = p
    ? formulario(
        API,
        "probar_proveedor",
        `<select name="canal">${canales}</select><input name="destino" placeholder="Teléfono interno (9 dígitos)" size="20">${MOTIVO}<button type="submit">Enviar prueba</button>`,
      )
    : "";
  const verificar = formulario(
    API,
    "verificar_telefonia",
    `<select name="verificada"><option value="true"${g.telefonia_verificada ? "" : " selected"}>Marcar verificada</option><option value="false"${g.telefonia_verificada ? " selected" : ""}>Quitar la verificación</option></select>${MOTIVO}<button type="submit" class="primario">Guardar</button>`,
  );
  return `<div class="tarjeta"><h2>Mensajería (SMS y WhatsApp)</h2>
    <p>Proveedor: ${estado}. Correo: <span class="chip mal">sin proveedor</span> <span class="gris">(va a gestión manual)</span>.</p>
    ${probar ? `<p class="gris">1. Prueba con un destinatario interno (no corre en modo demo; queda en la bandeja y en el registro).</p>${probar}` : ""}
    <p class="gris">${probar ? "2. " : ""}Con la prueba recibida en el teléfono, la jefatura marca la telefonía verificada. Solo entonces, en piloto, los avisos salen de verdad.</p>
    ${verificar}</div>`;
}

/** El estado de una salida en la bandeja: verde lo que salió (o quedó en el demo), ámbar lo programado. */
function chipSalida(m: Enviado): string {
  const clase = cuentaComoEnviado(m.estado) ? "ok" : m.estado === "pendiente" ? "alerta" : "mal";
  const id = m.id_proveedor ? `<br><code>${escapar(m.id_proveedor)}</code>` : "";
  const canal =
    m.canal_usado && m.canal_usado !== m.canal ? ` · salió por ${escapar(m.canal_usado)}` : "";
  return `<span class="chip ${clase}">${escapar(m.estado)}</span>${canal}<br><span class="gris">${escapar(m.motivo || NOMBRE_ESTADO_SALIDA[m.estado])}</span>${id}`;
}

function tarjetaModo(g: EstadoGobernanza, proyectos: readonly string[]): string {
  const modos = MODOS.map(
    (m) => `<option value="${m}"${m === g.modo ? " selected" : ""}>${m}</option>`,
  ).join("");
  const edificios = proyectos
    .map(
      (p) =>
        `<label><input type="checkbox" name="edificios" value="${escapar(p)}"${g.edificios_piloto.includes(p) ? " checked" : ""}> ${escapar(p)}</label>`,
    )
    .join(" ");
  return `<div class="tarjeta"><h2>Modo de operación</h2>
    <p>Ahora: <strong>${escapar(g.modo)}</strong>${g.modo === "piloto" ? ` · edificios: ${escapar(g.edificios_piloto.join(", "))}` : ""}.
    Telefonía verificada: <span class="chip ${g.telefonia_verificada ? "ok" : "mal"}">${g.telefonia_verificada ? "sí" : "no"}</span>
    <span class="gris">(sin telefonía, todo lo del piloto va a la cola de gestión manual, marcado como no enviado)</span></p>
    ${formulario(API, "cambiar_modo", `<select name="modo">${modos}</select><span class="gris">Edificios del piloto:</span> ${edificios} ${MOTIVO}<button type="submit" class="primario">Cambiar modo</button>`)}
    <p class="gris">Por defecto, ninguna llamada real: en demo todo queda en la bandeja; en observación se bloquea.</p></div>`;
}

function tarjetaPausas(g: EstadoGobernanza): string {
  const filas = g.pausas.length
    ? g.pausas
        .map(
          (p) =>
            `<tr><td>${escapar(p.alcance)}${p.id ? ` ${escapar(p.id)}` : ""}</td><td>${escapar(NOMBRE_ACTOR[p.autor])}</td><td>${escapar(p.motivo)}</td><td>${fechaCorta(p.desde)}</td>
            <td>${formulario(API, "reanudar", `${MOTIVO}<button type="submit">Reanudar</button>`, { alcance: p.alcance, id: p.id })}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="gris">Sin pausas: las salidas se revalidan igual antes de cada envío.</td></tr>`;
  return `<div class="tarjeta"><h2>Pausas</h2>
    <table><tr><th>Alcance</th><th>Quién</th><th>Motivo</th><th>Desde</th><th></th></tr>${filas}</table>
    ${formulario(API, "pausar", `<select name="alcance"><option value="global">Todas las salidas</option><option value="caso">Un caso (reclamo o incidente)</option><option value="campana">Una campaña</option></select><input name="id" placeholder="REC-1001, INC-1…" size="14">${MOTIVO}<button type="submit" class="peligro">Pausar</button>`)}
    <p class="gris">La pausa alcanza también a los envíos pendientes: quedan retenidos hasta que la jefatura reanude.</p></div>`;
}

function tarjetaRegla({ vigente: r, versiones }: DatosGobernanza["reglas"][number]): string {
  const campos: [string, string][] = [
    ["Disparador", r.disparador],
    ["Datos mínimos", r.datos_minimos],
    ["Exclusiones", r.exclusiones],
    ["Acción permitida", r.accion],
    ["Aprobador", r.aprobador],
    ["Responsable", r.responsable],
    ["Plazo interno", r.plazo_interno],
    ["Alternativa ante fallo", r.alternativa],
    ["Criterio de cierre", r.cierre],
  ];
  const parametros = Object.entries(r.parametros)
    .map(
      ([k, v]) =>
        `<label>${escapar(k)} <input name="parametros.${escapar(k)}" value="${escapar(String(v))}" size="6"></label>`,
    )
    .join(" ");
  const historial = [...versiones]
    .reverse()
    .map(
      (v) =>
        `<tr><td>v${String(v.version)}${v.version === r.version ? ' <span class="chip ok">vigente</span>' : ""}</td><td>${escapar(v.autor === "inicial" ? "valores iniciales" : NOMBRE_ACTOR[v.autor])}</td><td>${fechaCorta(v.vigente_desde)}</td><td>${escapar(v.motivo)}${v.restaura ? ` (recupera v${String(v.restaura)})` : ""}</td>
        <td>${v.version === r.version ? "" : formulario(API, "restaurar_regla", `${MOTIVO}<button type="submit">Restaurar</button>`, { id: r.id, version: v.version })}</td></tr>`,
    )
    .join("");
  return `<details class="tarjeta"><summary>${escapar(r.nombre)} <code>${escapar(citaRegla(r))}</code></summary>
    <dl class="campos">${campos.map(([k, v]) => `<dt>${k}</dt><dd>${escapar(v)}</dd>`).join("")}</dl>
    ${formulario(API, "publicar_regla", `${parametros}<input name="plazo_interno" placeholder="Plazo interno (opcional)" size="20">${MOTIVO}<button type="submit" class="primario">Publicar versión</button>`, { id: r.id })}
    <table style="margin-top:8px"><tr><th>Versión</th><th>Autor</th><th>Vigente desde</th><th>Motivo</th><th></th></tr>${historial}</table></details>`;
}

function tarjetaPermisos(permisos: DatosGobernanza["permisos"]): string {
  const cab = ACTORES.map((a) => `<th>${escapar(NOMBRE_ACTOR[a])}</th>`).join("");
  const filas = Object.entries(permisos)
    .map(
      ([accion, p]) =>
        `<tr><td><code>${accion}</code>${p.motivo ? ' <span class="gris">(con motivo)</span>' : ""}</td>${ACTORES.map((a) => `<td>${p.actores.includes(a) ? "✓" : ""}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<details class="tarjeta"><summary>Permisos por actor (se revisan en el servidor en cada acción)</summary>
    <table style="margin-top:8px"><tr><th>Acción</th>${cab}</tr>${filas}</table></details>`;
}

function tarjetaBandeja(bandeja: readonly Enviado[]): string {
  const filas = bandeja.length
    ? bandeja
        .slice(0, 30)
        .map(
          (m) =>
            `<tr><td>${escapar(m.id)}</td><td>${fechaCorta(m.creado)}</td><td>${escapar(m.para)} · ${escapar(m.canal)}${m.urgente ? ' <span class="chip mal">urgente</span>' : ""}</td><td>${escapar(m.caso ?? "—")}</td><td>${escapar(m.asunto)}</td>
            <td>${chipSalida(m)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="6" class="gris">Todavía no sale nada.</td></tr>`;
  return `<div class="tarjeta"><h2>Bandeja de salida</h2>
    <p class="gris">Cada salida se revalida justo antes de enviarse (modo, pausa, edificio del piloto, telefonía). Solo «enviado» salió a un proveedor; «enviado_demo» quedó en la bandeja del demo y el resto no salió.</p>
    <table><tr><th>Id</th><th>Cuándo</th><th>Para</th><th>Caso</th><th>Asunto</th><th>Estado</th></tr>${filas}</table></div>`;
}

export function paginaGobernanza(inmobiliaria: string, d: DatosGobernanza): string {
  const cambios = [...d.estado.cambios]
    .reverse()
    .slice(0, 15)
    .map(
      (c) =>
        `<tr><td>${fechaCorta(c.creado)}</td><td>${escapar(NOMBRE_ACTOR[c.autor])}</td><td>${escapar(c.accion)}</td><td>${escapar(c.detalle)}</td><td>${escapar(c.motivo)}</td></tr>`,
    )
    .join("");
  return documento(
    "Gobernanza",
    inmobiliaria,
    "",
    `${cabecera("Gobernanza y activación", inmobiliaria, d.estado, "gobernanza", "jefatura")}
    <div class="grilla">${tarjetaModo(d.estado, d.proyectos ?? PROYECTOS)}${tarjetaPausas(d.estado)}</div>
    ${tarjetaMensajeria(d.estado, d.proveedor ?? null)}
    <h2>Reglas versionadas</h2>
    <p class="gris">Solo la jefatura publica; cada versión guarda autor, vigencia y motivo, y la anterior se puede restaurar. Las correcciones del equipo alimentan una revisión, nunca un cambio automático.</p>
    ${d.reglas.map(tarjetaRegla).join("")}
    ${tarjetaPermisos(d.permisos)}
    ${tarjetaBandeja(d.bandeja)}
    <div class="tarjeta"><h2>Registro de cambios</h2>
    <table><tr><th>Cuándo</th><th>Quién</th><th>Acción</th><th>Detalle</th><th>Motivo</th></tr>${cambios || `<tr><td colspan="5" class="gris">Sin cambios todavía.</td></tr>`}</table></div>`,
  );
}
