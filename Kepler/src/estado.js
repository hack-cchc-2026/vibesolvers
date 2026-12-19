// Estado de la aplicación, con respaldo en disco, y bitácora de auditoría (solo se agrega).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import { HOY, OBRA, CONTACTOS, ORDENES, ACTIVIDADES } from './datos.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dirRuntime = path.join(raiz, 'data', 'runtime');
const archivoBitacora = path.join(dirRuntime, 'bitacora.jsonl');
const archivoEstado = path.join(dirRuntime, 'estado.json');
const PERSISTIR = process.env.HOLGURA_PERSISTENCIA !== '0';

export const cambiosEstado = new EventEmitter();
cambiosEstado.setMaxListeners(100);

const clonar = (x) => JSON.parse(JSON.stringify(x));

// Fallas que se pueden provocar desde la interfaz para mostrar cómo responde el sistema.
export const FALLAS = {
  whatsapp_caido: 'WhatsApp no entrega mensajes',
  sub_no_responde_whatsapp: 'Tabiques Maipo no contesta WhatsApp ni correo',
  sub_no_responde: 'Tabiques Maipo no contesta por ningún canal',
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
    bitacora: [],
    evaluacion: null,
    sec: {},
  };
}

export let estado = nuevoEstado();

/** Al arrancar: retoma lo que había. Un caso que quedó a medias no se da por bueno. */
export function recuperar() {
  if (!PERSISTIR || !fs.existsSync(archivoEstado)) return false;
  try {
    estado = { ...nuevoEstado(), ...JSON.parse(fs.readFileSync(archivoEstado, 'utf8')) };
    let interrumpidos = 0;
    for (const c of estado.casos) {
      if (c.estado === 'analizando') {
        c.estado = 'interrumpido';
        c.cierre = 'El servidor se reinició mientras el agente trabajaba. No se comunicó nada. Puedes volver a analizarlo.';
        interrumpidos++;
      }
    }
    registrar('sistema', 'Servidor reiniciado', `Se recuperó el estado desde disco${interrumpidos ? `; ${interrumpidos} caso(s) quedaron interrumpidos` : ''}.`);
    return true;
  } catch (e) {
    estado = nuevoEstado();
    registrar('sistema', 'No se pudo recuperar el estado', `${e.message} Se parte desde los datos base.`);
    return false;
  }
}

let escritura = null;
function guardar() {
  if (!PERSISTIR || escritura) return;
  escritura = setTimeout(() => {
    escritura = null;
    try {
      fs.mkdirSync(dirRuntime, { recursive: true });
      const tmp = archivoEstado + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(estado));
      fs.renameSync(tmp, archivoEstado); // escritura atómica: nunca queda un archivo a medias
    } catch {
      // Sin disco se sigue en memoria.
    }
  }, 150);
  escritura.unref?.();
}

export function reiniciar(datos) {
  estado = nuevoEstado(datos);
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

/** Bitácora: quién hizo qué, cuándo y sobre qué caso. */
export function registrar(actor, accion, detalle = '', casoId = null) {
  const fila = { ts: new Date().toISOString(), actor, accion, detalle, caso: casoId };
  estado.bitacora.push(fila);
  if (PERSISTIR) {
    try {
      fs.mkdirSync(dirRuntime, { recursive: true });
      fs.appendFileSync(archivoBitacora, JSON.stringify(fila) + '\n');
    } catch {
      // La bitácora en disco es un respaldo; se sigue con la copia en memoria.
    }
  }
  notificar();
  return fila;
}

export function mensaje(casoId, contactoId, direccion, texto, extra = {}) {
  const m = { id: siguienteId('M'), ts: new Date().toISOString(), caso: casoId, contacto: contactoId, direccion, texto, ...extra };
  estado.mensajes.push(m);
  notificar();
  return m;
}
