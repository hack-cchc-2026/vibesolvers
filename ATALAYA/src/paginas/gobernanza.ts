// /gobernanza: el control de ATALAYA. El modo (demo o producción), los edificios y departamentos
// propios (guardados en D1), la matriz de permisos por actor, las pausas, las reglas versionadas, la
// bandeja con el estado de cada salida, la mensajería y el registro de cambios. Se arma en el servidor;
// el script de operación solo envía los formularios.

import { CATALOGO } from "../datos/demo.ts";
import type { Edificio } from "../dominio/edificios.ts";
import { ACTORES, NOMBRE_ACTOR, type EstadoGobernanza, type Modo } from "../dominio/gobernanza.ts";
import { PROTOCOLOS_INICIALES, type Protocolos } from "../dominio/protocolos.ts";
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
  /** Los protocolos de la llamada vigentes (crisis y loops), leídos de D1. */
  protocolos?: Protocolos;
  /** Los edificios que se pueden habilitar en el piloto (los importados, o los del demo). */
  proyectos?: readonly string[];
  /** Los edificios y departamentos propios, leídos de D1. Solo cuentan fuera del demo. */
  edificios?: readonly Edificio[];
  /** El proveedor de SMS/WhatsApp configurado (Twilio), o null si no hay. */
  proveedor?: { nombre: string; canales: readonly string[] } | null;
}

const API = "/api/gobernanza";
const API_EDIFICIOS = "/api/edificios";
const API_PERMISOS = "/api/permisos";
const API_PROTOCOLOS = "/api/protocolos";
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
  .edificios { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: 4px; width: 100%; margin-top: .75rem; }
  .edificio { border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); padding: .875rem 1rem; display: grid; gap: .5rem; align-content: start; }
  .edificio header { display: flex; justify-content: space-between; align-items: start; gap: .75rem; }
  .edificio header form { margin: 0; }
  .edificio h3 { margin: 0; font-size: 1rem; }
  .edificio p { margin: 0; }
  .deptos { display: flex; flex-wrap: wrap; gap: 4px; }
  .depto { display: inline-flex; align-items: center; border: 1px solid var(--linea); font-family: var(--mono); font-size: .8125rem; }
  .depto > span { padding: .125rem .375rem; }
  .depto form { margin: 0; }
  .depto button { border: 0; border-left: 1px solid var(--linea); border-radius: 0; padding: .125rem .375rem; min-height: 0; background: none; color: var(--tinta-2); line-height: 1.4; }
  .depto button:hover { color: var(--error); }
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
  .permisos th, .permisos td { vertical-align: middle; padding: .3125rem .5rem; }
  .permisos tr > :first-child { padding-left: .75rem; white-space: nowrap; }
  .permisos tr:first-child th { vertical-align: bottom; padding-block: .625rem; font-size: .8125rem; font-weight: 600; color: var(--tinta-2); line-height: 1.3; }
  .permisos th:not(:first-child), .permisos td:not(:first-child) { text-align: center; width: 7.5rem; }
  .permisos th[scope="row"] { font-weight: 400; text-align: left; }
  .permisos th:last-child, .permisos td:last-child { border-left: 1px solid var(--linea); }
  .permisos input, .protocolo .casilla input { appearance: none; -webkit-appearance: none; display: inline-block; vertical-align: middle; width: 1.75rem; height: 1.75rem; margin: 0; border: 1px solid var(--linea); border-radius: 0; cursor: pointer;
    background: var(--superficie) center / 1rem no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23bdb7cc' stroke-width='2' stroke-linecap='square'%3E%3Cpath d='M7 7l10 10M17 7L7 17'/%3E%3C/svg%3E");
    transition: background-color .12s, border-color .12s; }
  .permisos input:checked, .protocolo .casilla input:checked { border-color: var(--acento); background-color: var(--acento-suave);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235b49e4' stroke-width='2.6' stroke-linecap='square'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E"); }
  .permisos input:hover:not(:disabled), .protocolo .casilla input:hover { border-color: var(--acento); }
  .permisos input:focus-visible, .protocolo .casilla input:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
  .permisos input:disabled { cursor: not-allowed; border-style: dashed; }
  .permisos tr:has(input:hover) { background: var(--tablero); }
  .permisos-form { display: block; }
  .guardar-permisos { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; margin-top: .75rem; }
  .protocolos-form { display: block; }
  .protocolos { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 4px; width: 100%; }
  .protocolo { margin: 0; padding: 1rem 1.125rem 1.125rem; border: 1px solid var(--linea); border-radius: var(--radio); background: var(--superficie); display: grid; gap: .875rem; align-content: start; min-width: 0; }
  .protocolo legend { float: left; width: 100%; padding: 0; margin: 0; display: flex; align-items: center; justify-content: space-between; gap: .75rem; font-family: var(--display); font-size: 1.0625rem; font-weight: 600; }
  .protocolo legend .chip { font-family: inherit; font-size: .75rem; font-weight: 500; }
  .protocolo > p { margin: 0; font-size: .875rem; color: var(--tinta-2); line-height: 1.5; }
  .protocolo .campo { display: grid; gap: .3125rem; font-size: .8125rem; font-weight: 600; color: var(--tinta-2); }
  .protocolo .campo input, .protocolo .campo textarea, .protocolo .campo select { width: 100%; font-weight: 400; color: var(--tinta); }
  .protocolo .campo textarea { min-height: 6.5rem; resize: vertical; font-family: var(--mono); }
  .protocolo .campo small { font-weight: 400; color: var(--tinta-3); }
  .protocolo .casilla { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .75rem; align-items: center; font-size: .875rem; cursor: pointer; }
  .protocolo .casilla input { flex: none; }
  .protocolo .resumen { margin: 0; padding: .625rem .75rem; border-left: 2px solid var(--acento); background: var(--acento-suave); font-size: .875rem; color: var(--tinta); }
  .salidas { min-width: 44rem; }
  .cambios { min-width: 40rem; }
`;

const MODO: Readonly<Record<Modo, readonly [string, string]>> = {
  demo: ["Demo", "3 edificios ficticios. Nada sale a terceros."],
  observacion: ["Observación", "Casos reales; todo aviso queda bloqueado."],
  piloto: ["Piloto", "Los avisos salen solo en los edificios habilitados."],
  produccion: ["Producción", "Tus edificios y departamentos, guardados en D1."],
};

/** Las dos tarjetas que se ofrecen; observación y piloto siguen en el dominio, sin tarjeta. */
const MODOS_VISIBLES: readonly Modo[] = ["demo", "produccion"];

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

function modo(g: EstadoGobernanza): string {
  const modos = MODOS_VISIBLES.map(
    (m) =>
      `<label><input type="radio" name="modo" value="${m}"${m === g.modo ? " checked" : ""}><b>${MODO[m][0]}</b><span>${MODO[m][1]}</span></label>`,
  ).join("");
  return formulario(
    API,
    "cambiar_modo",
    `<fieldset class="modos">${modos}</fieldset>
    ${MOTIVO}<button type="submit" class="primario">Cambiar modo</button>`,
  );
}

/** Los edificios del demo, de solo lectura: lo que se ve mientras no haya datos propios. */
function edificiosDemo(): string {
  const tarjetas = CATALOGO.proyectos
    .map((p) => {
      const deptos = (CATALOGO.unidades?.[p] ?? [])
        .map((n) => `<span class="depto"><span>${String(n)}</span></span>`)
        .join("");
      return `<article class="edificio"><h3>${escapar(p)}</h3><p class="gris">${escapar(CATALOGO.direcciones[p] ?? "")}</p><div class="deptos">${deptos}</div></article>`;
    })
    .join("");
  return `<p class="gris">Datos ficticios del demo. Cambia a Producción para cargar los tuyos.</p><div class="edificios">${tarjetas}</div>`;
}

/** El mantenedor de producción: crear y borrar edificios y departamentos, guardados en D1. */
function edificiosPropios(edificios: readonly Edificio[]): string {
  const crear = formulario(
    API_EDIFICIOS,
    "crear_edificio",
    `<input name="nombre" aria-label="Nombre del edificio" placeholder="Nombre del edificio" size="22" required><input name="direccion" aria-label="Dirección" placeholder="Dirección" size="30"><button type="submit" class="primario">Crear edificio</button>`,
  );
  if (!edificios.length)
    return `${crear}<p class="gris">Aún no hay edificios. Crea el primero.</p>`;
  const tarjetas = edificios
    .map((e) => {
      const deptos = e.departamentos
        .map(
          (d) =>
            `<span class="depto"><span title="${d.entrega ? `Entrega ${escapar(d.entrega)}` : "Sin fecha de entrega"}">${String(d.numero)}</span>${formulario(API_EDIFICIOS, "borrar_departamento", `<button type="submit" aria-label="Borrar el departamento ${String(d.numero)}">×</button>`, { id: d.id }, "")}</span>`,
        )
        .join("");
      const borrar = formulario(
        API_EDIFICIOS,
        "borrar_edificio",
        `<button type="submit" class="peligro">Borrar</button>`,
        { id: e.id },
        "",
      );
      const agregar = formulario(
        API_EDIFICIOS,
        "crear_departamentos",
        `<input name="numeros" aria-label="Departamentos" placeholder="101-104, 201" size="14" required><input type="date" name="entrega" aria-label="Fecha de entrega (opcional)"><button type="submit">Agregar</button>`,
        { edificio_id: e.id },
      );
      return `<article class="edificio"><header><div><h3>${escapar(e.nombre)}</h3><p class="gris">${escapar(e.direccion || "Sin dirección")}</p></div>${borrar}</header>
        <div class="deptos">${deptos || '<span class="gris">Sin departamentos</span>'}</div>${agregar}</article>`;
    })
    .join("");
  return `${crear}<div class="edificios">${tarjetas}</div>`;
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

/** La celda que nadie puede quitar: sin ella, nadie podría volver a cambiar los permisos. */
const CANDADO = { accion: "editar_permisos", actor: "jefatura" };

/** La tabla editable: cada casilla es un permiso; se guarda entera, con motivo (solo jefatura). */
function tablaPermisos(permisos: DatosGobernanza["permisos"]): string {
  const cab = ACTORES.map((a) => `<th scope="col">${escapar(NOMBRE_ACTOR[a])}</th>`).join("");
  const filas = Object.entries(permisos)
    .map(([accion, p]) => {
      const nombre = escapar(nombreParametro(accion));
      const fija = accion === CANDADO.accion;
      const celdas = ACTORES.map((a) => {
        const candado = fija && a === CANDADO.actor;
        return `<td><input type="checkbox" name="puede" value="${escapar(`${accion}:${a}`)}" aria-label="${escapar(NOMBRE_ACTOR[a])}: ${nombre}"${p.actores.includes(a) ? " checked" : ""}${candado ? ' disabled title="La jefatura siempre puede editar permisos"' : ""}></td>`;
      }).join("");
      const motivo = `<td><input type="checkbox" name="con_motivo" value="${escapar(accion)}" aria-label="${nombre} pide motivo"${p.motivo ? " checked" : ""}${fija ? ' disabled title="Cambiar permisos siempre pide motivo"' : ""}></td>`;
      return `<tr><th scope="row" title="${escapar(accion)}">${nombre}</th>${celdas}${motivo}</tr>`;
    })
    .join("");
  return formulario(
    API_PERMISOS,
    "editar_permisos",
    `<div class="recuadro"><table class="permisos"><tr><th scope="col">Acción</th>${cab}<th scope="col">Pide motivo</th></tr>${filas}</table></div>
    <div class="guardar-permisos">${MOTIVO}<button type="submit" class="primario">Guardar permisos</button></div>`,
    {},
    "permisos-form",
  );
}

/**
 * Los protocolos de la llamada: crisis y defensa contra troleo, loops y silencio, en un solo
 * formulario con motivo.
 * Motivo: los dos cortan la llamada, así que se guardan juntos y quedan juntos en el registro.
 */
function formularioProtocolos(p: Protocolos): string {
  const avisos = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<option value="${String(n)}"${n === p.avisos_max ? " selected" : ""}>${String(n)} ${n === 1 ? "aviso" : "avisos"}</option>`,
    )
    .join("");
  const veces = p.avisos_max === 1 ? "1 vez" : `${String(p.avisos_max)} veces`;
  const ordinal =
    ["", "segunda", "tercera", "cuarta", "quinta", "sexta"][p.avisos_max] ?? "siguiente";
  const crisis = `<fieldset class="protocolo">
      <legend>Crisis <span class="chip mal">siempre activo</span></legend>
      <p>Si quien llama habla de quitarse la vida, de un arma o de una persona herida, el agente le dice dónde llamar, corta y avisa de inmediato a esta persona.</p>
      <label class="campo">A quién se avisa<input name="responsable" value="${escapar(p.responsable)}" placeholder="Gerente de postventa" maxlength="80" required></label>
      <label class="campo">Teléfono<input name="destino" value="${escapar(p.destino)}" placeholder="+56 9 1234 5678" maxlength="120"><small>Por SMS. Sin teléfono, la alerta queda solo en la bandeja y en Operación, y el agente no promete que llamen de inmediato.</small></label>
      <label class="casilla"><input type="checkbox" name="cortar" value="si" aria-label="Cortar la llamada después de dar los números de emergencia"${p.cortar ? " checked" : ""}><span>Cortar la llamada después de dar los números de emergencia</span></label>
      <label class="campo">Frases propias que también lo activan<textarea name="frases" rows="4" placeholder="Una por línea">${escapar(p.frases.join("\n"))}</textarea><small>Se suman a las reglas fijas (suicidio, armas, heridos), que no se pueden quitar.</small></label>
    </fieldset>`;
  const loops = `<fieldset class="protocolo">
      <legend>Troleo, loops y silencio <span class="chip">siempre activo</span></legend>
      <p>El servidor cuenta los insultos dirigidos al agente, las bromas, los intentos de cambiarle las instrucciones, las frases que se repiten, las que se salen de postventa y los silencios de 25 s. Cada vez, el agente recibe un aviso.</p>
      <label class="campo">Avisos antes de cortar<select name="avisos_max">${avisos}</select></label>
      <p class="resumen">Avisa ${veces} y a la ${ordinal} corta la llamada, con el motivo en la traza. Los silencios llevan su propia cuenta.</p>
    </fieldset>`;
  return formulario(
    API_PROTOCOLOS,
    "editar_protocolos",
    `<div class="protocolos">${crisis}${loops}</div>
    <div class="guardar-permisos">${MOTIVO}<button type="submit" class="primario">Guardar protocolos</button></div>`,
    {},
    "protocolos-form",
  );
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
      g.modo === "produccion"
        ? "Salen avisos en tus edificios"
        : g.modo === "piloto"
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
    `${cabecera("Gobernanza", "Modo, pausas y reglas de ATALAYA.", g, "gobernanza", "jefatura")}
    ${resumen}
    ${seccion("modo", "Modo de operación", "", modo(g))}
    ${seccion("edificios", "Edificios y departamentos", "", g.modo === "demo" ? edificiosDemo() : edificiosPropios(d.edificios ?? []))}
    ${seccion("permisos", "Permisos por actor", "El servidor revisa cada acción contra esta tabla, guardada en D1. Solo la jefatura la cambia, con motivo, y queda en el registro.", tablaPermisos(d.permisos))}
    ${seccion("protocolos", "Protocolos de la llamada", "El servidor revisa cada frase de la llamada con estos protocolos. No se pueden apagar: la jefatura ajusta a quién se avisa y cuándo se corta, con motivo, y queda en el registro. Se guardan en D1.", formularioProtocolos(d.protocolos ?? PROTOCOLOS_INICIALES))}
    ${seccion("pausas", "Pausas", "Detienen también lo programado, que queda retenido hasta que la jefatura reanude.", pausas(g))}
    ${seccion("reglas", "Reglas versionadas", "Solo la jefatura publica. Cada versión guarda autor, fecha y motivo, y la anterior se puede restaurar.", d.reglas.map(regla).join(""))}
    ${seccion("salida", "Bandeja de salida", "Cada aviso se revisa otra vez justo antes de salir: modo, pausa, edificio y telefonía.", tablaBandeja(d.bandeja))}
    ${seccion("mensajeria", "Mensajería (SMS y WhatsApp)", "", mensajeria(g, d.proveedor ?? null))}
    ${seccion("cambios", "Registro de cambios", "", tablaCambios(g))}`,
  );
}
