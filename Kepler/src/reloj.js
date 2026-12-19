// Tareas programadas persistentes: plazos de espera, recordatorios y revisiones periódicas.
//
// Las tareas viven en el estado (estado.tareas), así que sobreviven a un reinicio. Mientras
// el proceso está vivo las despierta un temporizador; en Cloudflare, además, una alarma del
// Durable Object (usarDespertador) lo despierta aunque haya sido descargado de memoria.

import { estado, notificar, siguienteId, registrar, cambiosEstado } from './estado.js';

const manejadores = new Map();
let despertador = null;
let temporizador = null;
const UN_DIA = 86400000;

/** Registra qué hacer cuando vence una tarea de este tipo: fn(datos, tarea). */
export function alVencer(tipo, fn) {
  manejadores.set(tipo, fn);
}

/** El transporte (Cloudflare) recibe aquí la hora de la próxima tarea, en ms, o null. */
export function usarDespertador(fn) {
  despertador = fn;
  armar();
}

export const proxima = () => (estado.tareas?.length ? Math.min(...estado.tareas.map((t) => t.en)) : null);

function armar() {
  clearTimeout(temporizador);
  const p = proxima();
  try {
    despertador?.(p);
  } catch {
    // El despertador externo es un respaldo del temporizador.
  }
  if (p == null) return;
  const falta = Math.max(0, p - Date.now());
  temporizador = setTimeout(() => tic(), Math.min(falta, UN_DIA));
  if (falta >= 30000) temporizador.unref?.(); // un plazo largo no mantiene vivo el proceso
}

/** Programa una tarea para el instante `en` (ms). Devuelve su id. */
export function programar(tipo, en, datos = {}) {
  const t = { id: siguienteId('T'), tipo, en, datos };
  (estado.tareas ??= []).push(t);
  armar();
  notificar();
  return t.id;
}

/** Cancela las tareas que cumplan el criterio. */
export function cancelar(criterio) {
  const antes = estado.tareas?.length ?? 0;
  estado.tareas = (estado.tareas ?? []).filter((t) => !criterio(t));
  if (estado.tareas.length !== antes) {
    armar();
    notificar();
  }
}

/** Ejecuta las tareas vencidas. Lo llaman el temporizador, la alarma de Cloudflare y el arranque. */
export async function tic(ahora = Date.now()) {
  const vencidas = (estado.tareas ?? []).filter((t) => t.en <= ahora).sort((a, b) => a.en - b.en);
  if (vencidas.length) {
    estado.tareas = estado.tareas.filter((t) => t.en > ahora);
    for (const t of vencidas) {
      try {
        await manejadores.get(t.tipo)?.(t.datos, t);
      } catch (e) {
        registrar('sistema', 'Falló una tarea programada', `${t.tipo}: ${e.message}`);
      }
    }
    notificar();
  }
  armar();
  return vencidas.length;
}

cambiosEstado.on('reinicio', armar);
