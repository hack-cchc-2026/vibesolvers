// /gobernanza: el control de ATALAYA. El modo (demo, observación, piloto), las pausas, la
// mensajería, la bandeja con el estado de cada salida, las reglas versionadas con su historial y
// restauración, la matriz de permisos por actor y el registro de cambios. Se arma en el servidor;
// el script de operación solo envía los formularios.

import { PROYECTOS } from "../datos/demo.ts";
import {
  ACTORES,
  MODOS,
  NOMBRE_ACTOR,
  type EstadoGobernanza,
  type Modo,
} from "../dominio/gobernanza.ts";
import { citaRegla, type VersionRegla } from "../dominio/reglas.ts";
import { cuentaComoEnviado, NOMBRE_ESTADO_SALIDA, type Enviado } from "../dominio/salida.ts";
import { escapar } from "./comun.ts";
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
const MOTIVO = `<input name="motivo" aria-label="Motivo (obligatorio)" placeholder="Motivo (obligatorio)" size="26">`;

const ESTILOS_GOBERNANZA = `
  .modos { border: 0; margin: 0; padding: 0; width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .75rem; }
  .modos legend { padding: 0; margin-bottom: .625rem; font-weight: 600; }
  .modos label { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .125rem .625rem; align-content: start; padding: .875rem 1rem; border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); cursor: pointer; }
  .modos label:hover { border-color: var(--tinta-3); }
  .modos label:has(:checked) { border-color: var(--acento); background: var(--acento-suave); }
  .modos input { margin-top: .25rem; }
  .modos b { font-family: var(--display); font-size: 1.0625rem; }
  .modos span { grid-column: 2; font-size: .875rem; color: var(--tinta-2); }
  .edificios { width: 100%; display: flex; gap: .375rem 1.25rem; flex-wrap: wrap; font-size: .9rem; border: 0; margin: .5rem 0 .25rem; padding: 0; }
  .edificios legend { padding: 0; margin-bottom: .25rem; font-size: .84375rem; color: var(--tinta-2); }
  .pausa { display: flex; gap: .375rem 1rem; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: .75rem 0; border-top: 1px solid var(--linea); }
  .pausa p { margin: 0; } .pausa form { margin: 0; }
  .regla { border-top: 1px solid var(--linea); }
  .regla:last-of-type { border-bottom: 1px solid var(--linea); }
  .regla > summary { padding: .75rem 0; color: var(--tinta); }
  .regla > summary code { font-weight: 400; color: var(--tinta-2); }
  .regla > div { padding: 0 0 1.25rem 1.125rem; }
  .parametros { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: .5rem 2rem; width: 100%; font-size: .875rem; margin-bottom: .25rem; }
  .parametros label { display: flex; justify-content: space-between; align-items: center; gap: .75rem; }
  .parametros input { width: 6rem; flex: none; }
  .permisos th:not(:first-child), .permisos td:not(:first-child) { text-align: center; }
  .permisos .si { color: var(--ok); font-weight: 700; }
  .salidas { min-width: 44rem; }
  .cambios { min-width: 40rem; }
`;

const MODO: Readonly<Record<Modo, readonly [string, string]>> = {
  demo: ["Demo", "Datos ficticios. Los avisos quedan en la bandeja y nadie los recibe."],
  observacion: [
    "Observación",
    "Casos reales. El agente atiende y registra, y todo aviso queda bloqueado.",
  ],
  piloto: ["Piloto", "Los avisos autorizados salen, solo en los edificios que habilites."],
};

/** El proveedor de mensajería: la prueba con un destinatario interno y la telefonía verificada. */
function mensajeria(g: EstadoGobernanza, p: DatosGobernanza["proveedor"]): string {
  const estado = p
    ? `<span class="chip ok">${escapar(p.nombre)}</span> configurado para ${escapar(p.canales.join(" y "))}.`
    : `<span class="chip">sin proveedor</span> Los avisos del piloto quedan en la cola de gestión manual hasta que TI configure Twilio.`;
  const canales = (p?.canales ?? [])
    .map((c) => `<option value="${escapar(c)}">${escapar(c)}</option>`)
    .join("");
  const probar = p
    ? `<h3>1. Envía una prueba a un teléfono interno</h3>${formulario(
        API,
        "probar_proveedor",
        `<select name="canal" aria-label="Canal">${canales}</select><input name="destino" aria-label="Teléfono interno" placeholder="Teléfono interno (9 dígitos)" size="22">${MOTIVO}<button type="submit">Enviar prueba</button>`,
      )}`
    : "";
  const verificar = formulario(
    API,
    "verificar_telefonia",
    `<select name="verificada" aria-label="Verificación de la telefonía"><option value="true"${g.telefonia_verificada ? "" : " selected"}>Marcar verificada</option><option value="false"${g.telefonia_verificada ? " selected" : ""}>Quitar la verificación</option></select>${MOTIVO}<button type="submit">Guardar</button>`,
  );
  return `<p>${estado} El correo no tiene proveedor y va a gestión manual.</p>${probar}
    <h3>${probar ? "2. " : ""}Confirma la telefonía</h3>
    <p class="gris">Márcala cuando la prueba haya llegado al teléfono. Solo entonces, en piloto, los avisos salen de verdad.</p>${verificar}`;
}

const NOMBRE_SALIDA: Readonly<Partial<Record<Enviado["estado"], string>>> = {
  enviado_demo: "en la bandeja del demo",
  pendiente: "programado",
  cola_manual: "gestión manual",
};

/** El estado de una salida en la bandeja: verde lo que salió (o quedó en el demo), ámbar lo programado. */
function chipSalida(m: Enviado): string {
  const clase = cuentaComoEnviado(m.estado) ? "ok" : m.estado === "pendiente" ? "alerta" : "mal";
  const id = m.id_proveedor ? `<br><code>${escapar(m.id_proveedor)}</code>` : "";
  const canal =
    m.canal_usado && m.canal_usado !== m.canal ? ` · salió por ${escapar(m.canal_usado)}` : "";
  const nombre = NOMBRE_SALIDA[m.estado] ?? m.estado.replaceAll("_", " ");
  return `<span class="chip ${clase}">${escapar(nombre)}</span>${canal}<br><span class="gris">${escapar(m.motivo || NOMBRE_ESTADO_SALIDA[m.estado])}</span>${id}`;
}

function modo(g: EstadoGobernanza, proyectos: readonly string[]): string {
  const modos = MODOS.map(
    (m) =>
      `<label><input type="radio" name="modo" value="${m}"${m === g.modo ? " checked" : ""}><b>${MODO[m][0]}</b><span>${MODO[m][1]}</span></label>`,
  ).join("");
  const edificios = proyectos
    .map(
      (p) =>
        `<label><input type="checkbox" name="edificios" value="${escapar(p)}"${g.edificios_piloto.includes(p) ? " checked" : ""}> ${escapar(p)}</label>`,
    )
    .join(" ");
  return formulario(
    API,
    "cambiar_modo",
    `<fieldset class="modos">${modos}</fieldset>
    <fieldset class="edificios"><legend>Edificios habilitados en el piloto</legend>${edificios}</fieldset>
    ${MOTIVO}<button type="submit" class="primario">Cambiar modo</button>`,
  );
}

const ALCANCE = { global: "Todas las salidas", caso: "Caso", campana: "Campaña" } as const;

function pausas(g: EstadoGobernanza): string {
  const activas = g.pausas.length
    ? g.pausas
        .map(
          (p) =>
            `<div class="pausa"><p><b>${ALCANCE[p.alcance]}${p.id ? ` ${escapar(p.id)}` : ""}</b>: ${escapar(p.motivo)} <span class="gris">${escapar(NOMBRE_ACTOR[p.autor])}, ${fechaCorta(p.desde)}</span></p>
            ${formulario(API, "reanudar", `${MOTIVO}<button type="submit" class="primario">Reanudar</button>`, { alcance: p.alcance, id: p.id })}</div>`,
        )
        .join("")
    : `<p><span class="chip ok">Sin pausas</span></p>`;
  return `${activas}${formulario(API, "pausar", `<select name="alcance" aria-label="Qué pausar"><option value="global">Todas las salidas</option><option value="caso">Un caso (reclamo o incidente)</option><option value="campana">Una campaña</option></select><input name="id" aria-label="Id del caso o la campaña" placeholder="REC-1001, INC-1…" size="14">${MOTIVO}<button type="submit" class="peligro">Pausar</button>`)}`;
}

function regla({ vigente: r, versiones }: DatosGobernanza["reglas"][number]): string {
  const campos: [string, string][] = [
    ["Cuándo se activa", r.disparador],
    ["Datos mínimos", r.datos_minimos],
    ["Exclusiones", r.exclusiones],
    ["Acción permitida", r.accion],
    ["Quién aprueba", r.aprobador],
    ["Responsable", r.responsable],
    ["Plazo interno", r.plazo_interno],
    ["Si falla", r.alternativa],
    ["Cuándo se cierra", r.cierre],
  ];
  const parametros = Object.entries(r.parametros)
    .map(
      ([k, v]) =>
        `<label>${escapar(nombreParametro(k))} <input name="parametros.${escapar(k)}" value="${escapar(String(v))}"></label>`,
    )
    .join(" ");
  const historial = [...versiones]
    .reverse()
    .map(
      (v) =>
        `<tr><td>v${String(v.version)}${v.version === r.version ? ' <span class="chip ok">vigente</span>' : ""}</td><td>${escapar(v.autor === "inicial" ? "Valores iniciales" : NOMBRE_ACTOR[v.autor])}</td><td>${fechaCorta(v.vigente_desde)}</td><td>${escapar(v.motivo)}${v.restaura ? ` (recupera v${String(v.restaura)})` : ""}</td>
        <td>${v.version === r.version ? "" : formulario(API, "restaurar_regla", `${MOTIVO}<button type="submit">Restaurar</button>`, { id: r.id, version: v.version })}</td></tr>`,
    )
    .join("");
  return `<details class="regla plegable"><summary>${escapar(r.nombre)} <code>${escapar(citaRegla(r))}</code></summary><div>
    <dl class="campos">${campos.map(([k, v]) => `<dt>${k}</dt><dd>${escapar(v)}</dd>`).join("")}</dl>
    <h3>Publicar una versión nueva</h3>
    ${formulario(API, "publicar_regla", `${parametros ? `<div class="parametros">${parametros}</div>` : ""}<input name="plazo_interno" aria-label="Plazo interno (opcional)" placeholder="Plazo interno (opcional)" size="24">${MOTIVO}<button type="submit" class="primario">Publicar versión</button>`, { id: r.id })}
    <h3 style="margin-top:1.25rem">Versiones</h3>
    <div class="tabla"><table><tr><th>Versión</th><th>Autor</th><th>Vigente desde</th><th>Motivo</th><th></th></tr>${historial}</table></div></div></details>`;
}

function tablaPermisos(permisos: DatosGobernanza["permisos"]): string {
  const cab = ACTORES.map((a) => `<th scope="col">${escapar(NOMBRE_ACTOR[a])}</th>`).join("");
  const filas = Object.entries(permisos)
    .map(
      ([accion, p]) =>
        `<tr><td title="${accion}">${escapar(nombreParametro(accion))}${p.motivo ? ' <span class="gris">(con motivo)</span>' : ""}</td>${ACTORES.map((a) => `<td>${p.actores.includes(a) ? '<span class="si" role="img" aria-label="Puede">✓</span>' : ""}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<div class="recuadro"><table class="permisos"><tr><th scope="col">Acción</th>${cab}</tr>${filas}</table></div>`;
}

function tablaBandeja(bandeja: readonly Enviado[]): string {
  if (!bandeja.length) return `<p class="gris">Todavía no sale nada.</p>`;
  const filas = bandeja
    .slice(0, 30)
    .map(
      (m) =>
        `<tr><td>${escapar(m.asunto)}${m.urgente ? ' <span class="chip mal">urgente</span>' : ""}<br><span class="gris">${escapar(m.id)}, ${fechaCorta(m.creado)}</span></td><td>${escapar(m.para)}<br><span class="gris">${escapar(m.canal)}</span></td><td>${escapar(m.caso ?? "—")}</td>
            <td>${chipSalida(m)}</td></tr>`,
    )
    .join("");
  return `<div class="recuadro"><table class="salidas"><tr><th>Aviso</th><th>Para</th><th>Caso</th><th>Estado</th></tr>${filas}</table></div>`;
}

function tablaCambios(g: EstadoGobernanza): string {
  if (!g.cambios.length) return `<p class="gris">Sin cambios todavía.</p>`;
  const filas = [...g.cambios]
    .reverse()
    .slice(0, 15)
    .map(
      (c) =>
        `<tr><td>${fechaCorta(c.creado)}</td><td>${escapar(nombreActor(c.autor))}</td><td>${escapar(nombreParametro(c.accion))}<br><span class="gris">${escapar(c.detalle)}</span></td><td>${escapar(c.motivo)}</td></tr>`,
    )
    .join("");
  return `<div class="recuadro"><table class="cambios"><tr><th>Cuándo</th><th>Quién</th><th>Qué cambió</th><th>Motivo</th></tr>${filas}</table></div>`;
}

/** Cuántos avisos salieron de verdad, cuántos quedaron en el demo y cuántos siguen sin salir. */
function resumenBandeja(bandeja: readonly Enviado[]): string {
  const contar = (estado: string) => bandeja.filter((m) => m.estado === estado).length;
  const enviados = contar("enviado");
  const demo = contar("enviado_demo");
  const resto = bandeja.length - enviados - demo;
  const partes = [
    enviados ? `${String(enviados)} con envío` : "",
    demo ? `${String(demo)} del demo, sin envío` : "",
    resto ? `${String(resto)} sin salir` : "",
  ].filter(Boolean);
  return partes.join(", ") || "Todavía no hay avisos";
}

export function paginaGobernanza(inmobiliaria: string, d: DatosGobernanza): string {
  const g = d.estado;
  const global = g.pausas.some((p) => p.alcance === "global");
  const resumen = estadoGeneral([
    [
      "Modo de operación",
      MODO[g.modo][0],
      g.modo === "piloto"
        ? `En ${escapar(g.edificios_piloto.join(", ") || "ningún edificio")}`
        : "Ningún aviso llega a terceros",
    ],
    [
      "Salidas",
      global ? "En pausa" : "Activas",
      g.pausas.length
        ? `${String(g.pausas.length)} ${g.pausas.length === 1 ? "pausa vigente" : "pausas vigentes"}`
        : "Sin pausas vigentes",
    ],
    [
      "Telefonía",
      g.telefonia_verificada ? "Verificada" : "Sin verificar",
      d.proveedor ? `Proveedor: ${escapar(d.proveedor.nombre)}` : "Sin proveedor configurado",
    ],
    ["Avisos en la bandeja", String(d.bandeja.length), resumenBandeja(d.bandeja)],
  ]);
  return documento(
    "Gobernanza",
    inmobiliaria,
    "/gobernanza",
    ESTILOS_GOBERNANZA,
    `${cabecera("Gobernanza", "Decide hasta dónde actúa ATALAYA: el modo, las pausas, las reglas y quién puede cambiarlas.", g, "gobernanza", "jefatura")}
    ${resumen}
    ${seccion("modo", "Modo de operación", "Avanza de izquierda a derecha, y vuelve a observación cuando quieras.", modo(g, d.proyectos ?? PROYECTOS))}
    ${seccion("pausas", "Pausas", "Detienen también lo programado, que queda retenido hasta que la jefatura reanude.", pausas(g))}
    ${seccion("salida", "Bandeja de salida", "Cada aviso se revisa otra vez justo antes de salir: modo, pausa, edificio y telefonía.", tablaBandeja(d.bandeja))}
    ${seccion("mensajeria", "Mensajería (SMS y WhatsApp)", "", mensajeria(g, d.proveedor ?? null))}
    ${seccion("reglas", "Reglas versionadas", "Solo la jefatura publica. Cada versión guarda autor, fecha y motivo, y la anterior se puede restaurar.", d.reglas.map(regla).join(""))}
    ${seccion("permisos", "Permisos por actor", "El servidor los revisa en cada acción.", tablaPermisos(d.permisos))}
    ${seccion("cambios", "Registro de cambios", "", tablaCambios(g))}`,
  );
}
