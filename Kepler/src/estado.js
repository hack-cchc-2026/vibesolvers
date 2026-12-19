// Estado de la aplicación y bitácora de auditoría.
//
// El estado vive en memoria y se respalda en un "almacén" enchufable: disco con Node
// (almacen-node.js) o el almacenamiento de un Durable Object en Cloudflare (worker/).
// La bitácora solo se agrega y cada fila encadena el hash de la anterior, de modo que
// una fila borrada o alterada se detecta (verificarCadena).

import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import { HOY, OBRA, CONTACTOS, ORDENES, ACTIVIDADES } from './datos.js';

export const cambiosEstado = new EventEmitter();
cambiosEstado.setMaxListeners(100);

const clonar = (x) => JSON.parse(JSON.stringify(x));

// Fallas que se pueden provocar desde la interfaz para mostrar cómo responde el sistema.
export const FALLAS = {
  whatsapp_caido: 'WhatsApp no entrega mensajes',
  sub_no_responde_whatsapp: 'Tabiques Maipo no contesta WhatsApp ni correo',
  sub_no_responde: 'Tabiques Maipo no contesta por ningún canal',
  sub_respuesta_ambigua: 'Tabiques Maipo contesta de forma ambigua',
  erp_caido: 'El sistema de compras no responde',
  modelo_caido: 'El modelo de lenguaje no responde',
};

export function nuevoEstado(datos = {}) {
  const actividades = clonar(datos.actividades ?? ACTIVIDADES);
  return {
    hoy: datos.hoy ?? HOY,
    obra: clonar(datos.obra ?? OBRA),
    contactos: clonar(datos.contactos ?? CONTACTOS),
    ordenes: clonar(datos.ordenes ?? ORDENES),
    actividades,
    origen_datos: datos.origen ?? 'Datos de demostración',
    version_programa: 1,
    pausado: false,
    fallas: Object.fromEntries(Object.keys(FALLAS).map((k) => [k, false])),
    erp_ultima_lectura: new Date().toISOString(),
    casos: [],
    mensajes: [],
    consultas: [], // conversaciones con proveedores y subcontratistas (src/canales.js)
    entradas: [], // todo lo que llega de afuera, ya normalizado (src/entrada.js)
    tareas: [], // tareas programadas persistentes (src/reloj.js)
    bitacora: [],
    cadena: { n: 0, hash: '' }, // última fila de la bitácora: sigue aunque se reinicie la demo
    evaluacion: null,
    sec: {},
  };
}

export let estado = nuevoEstado();

// ---------- Almacén ----------

let almacen = null;
/** @param a { leer(): objeto|null|Promise, guardar(estado): void|Promise, anexar?(fila): void } o null */
export function usarAlmacen(a) {
  almacen = a;
}

/** Al arrancar: retoma lo que había. Devuelve true si recuperó un estado previo. */
export async function recuperar() {
  if (!almacen) return false;
  try {
    const previo = await almacen.leer();
    if (!previo) return false;
    estado = { ...nuevoEstado(), ...previo }; // no se anota: en Cloudflare el servicio despierta muchas veces al día
    return true;
  } catch (e) {
    estado = nuevoEstado();
    registrar('sistema', 'No se pudo recuperar el estado', `${e.message} Se parte desde los datos base.`);
    return false;
  }
}

let escritura = null;
function guardar() {
  if (!almacen || escritura) return;
  escritura = setTimeout(() => {
    escritura = null;
    vaciar();
  }, 150);
  escritura.unref?.();
}

/** Guarda ahora, sin esperar. En Cloudflare se llama al final de cada solicitud. */
export async function vaciar() {
  if (!almacen) return;
  clearTimeout(escritura);
  escritura = null;
  try {
    await almacen.guardar(estado);
  } catch {
    // Sin almacén se sigue en memoria.
  }
}

export function reiniciar(datos) {
  const cadena = estado.cadena;
  estado = nuevoEstado(datos);
  estado.cadena = cadena;
  cambiosEstado.emit('reinicio');
  registrar('sistema', datos ? 'Datos cargados' : 'Demo reiniciada', datos ? `Origen: ${estado.origen_datos}.` : 'Se restauraron el programa y las órdenes de compra de la línea base.');
}

export const notificar = () => {
  guardar();
  cambiosEstado.emit('cambio');
};
export const contacto = (id) => estado.contactos.find((c) => c.id === id);
export const nombreDe = (id) => contacto(id)?.nombre ?? id;
export const caso = (id) => estado.casos.find((c) => c.id === id);
export function siguienteId(prefijo) {
  if (typeof estado.sec !== 'object') estado.sec = {};
  estado.sec[prefijo] = (estado.sec[prefijo] ?? 0) + 1;
  return `${prefijo}-${String(estado.sec[prefijo]).padStart(3, '0')}`;
}

// ---------- Bitácora ----------

const sello = (prev, f) => createHash('sha256').update(prev + JSON.stringify([f.n, f.ts, f.actor, f.accion, f.detalle, f.caso, f.etapa ?? null, f.datos ?? null])).digest('hex');

/**
 * Bitácora: quién hizo qué, cuándo y sobre qué caso.
 * @param extra { etapa?: 'E0'..'E9', datos?: objeto con los valores estructurados de la decisión }
 */
export function registrar(actor, accion, detalle = '', casoId = null, extra = {}) {
  if (!estado.cadena) estado.cadena = { n: 0, hash: '' };
  const fila = { n: estado.cadena.n + 1, ts: new Date().toISOString(), actor, accion, detalle, caso: casoId };
  if (extra.etapa) fila.etapa = extra.etapa;
  if (extra.datos) fila.datos = clonar(extra.datos);
  fila.prev = estado.cadena.hash;
  fila.hash = sello(fila.prev, fila);
  estado.cadena = { n: fila.n, hash: fila.hash };
  estado.bitacora.push(fila);
  try {
    almacen?.anexar?.(fila);
  } catch {
    // La copia en el almacén es un respaldo; se sigue con la de memoria.
  }
  notificar();
  return fila;
}

/** Revisa que ninguna fila fue alterada ni quitada. Devuelve { ok, filas, rota_en? }. */
export function verificarCadena(filas = estado.bitacora) {
  let prev = null;
  for (const f of filas) {
    if (f.hash === undefined) continue; // filas anteriores a la cadena
    if (prev !== null && f.prev !== prev) return { ok: false, filas: filas.length, rota_en: f.n, motivo: 'Falta una fila anterior.' };
    if (sello(f.prev, f) !== f.hash) return { ok: false, filas: filas.length, rota_en: f.n, motivo: 'El contenido no coincide con su sello.' };
    prev = f.hash;
  }
  return { ok: true, filas: filas.length };
}

export function mensaje(casoId, contactoId, direccion, texto, extra = {}) {
  const m = { id: siguienteId('M'), ts: new Date().toISOString(), caso: casoId, contacto: contactoId, direccion, texto, ...extra };
  estado.mensajes.push(m);
  notificar();
  return m;
}
