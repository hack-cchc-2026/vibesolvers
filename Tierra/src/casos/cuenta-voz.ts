import { programar } from '../almacen/tareas.ts';
import type { Puertos } from './puertos.ts';

/**
 * Lo que costó conversar. El servicio de voz entrega la cuenta de cada conversación un rato después
 * de que termina; se reparte entre los turnos del agente, para saber cuánto cuesta una inspección.
 */

const ESPERA = 60_000;

/** Así empiezan los identificadores del servicio. Lo hablado por otra vía no tiene cuenta que pedir. */
const DEL_SERVICIO = /^conv_/;

export function programarCuentas(p: Puertos, inspeccion: string): void {
  if (p.voz.falta) return;
  const cuando = new Date(p.almacen.ahora().getTime() + ESPERA);
  const turnos = p.almacen.buscar('turnos', { inspeccion });
  for (const conversacion of new Set(turnos.map((t) => t.conversacion))) {
    if (conversacion && DEL_SERVICIO.test(conversacion)) {
      programar(p.almacen, 'cuenta_voz', conversacion, cuando, { inspeccion });
    }
  }
}

export async function cobrarVoz(p: Puertos, conversacion: string, inspeccion: string): Promise<void> {
  const dolares = await p.voz.cuenta(conversacion);
  const decisiones = p.almacen
    .buscar('turnos', { inspeccion })
    .filter((t) => t.conversacion === conversacion)
    .map((t) => t.decision)
    .filter((d) => d !== null);
  const costoServicios = dolares / decisiones.length;
  p.almacen.transaccion(() => {
    for (const id of decisiones) {
      p.almacen.cambiar('decisiones', id, { costoServicios }, 'sistema', 'sumar costo de la voz');
    }
  });
}
