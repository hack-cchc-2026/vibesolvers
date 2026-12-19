import type { Resolucion } from '../../src/casos/visita.ts';
import { enviado, SEGUNDO } from './caso.ts';
import { programada } from './visita.ts';

/**
 * El expediente de Casa 12 ya enviado, y cómo se vuelve a la vivienda. HAL-0001 (hoja rayada) es de
 * Terminaciones; HAL-0002 (llave suelta) y HAL-0003 (mancha, bloquea la entrega) son de Gasfitería.
 */
export async function enReparacion(opciones: Parameters<typeof enviado>[0] = {}) {
  const v = await enviado(opciones);

  /** La empresa avisa que reparó esos puntos. */
  async function reparan(...hallazgos: string[]) {
    for (const id of hallazgos) {
      const envio = v.envioA(v.hallazgo(id).contraparte!).id;
      const r = await v.pedir('POST', `/envios/${envio}/respuestas`, {
        mensaje: null,
        respuestas: [{ hallazgo: id, respuesta: 'reparado' }],
      });
      if (!r.ok) throw new Error(await r.text());
    }
  }

  /** Vuelven a la vivienda, con otro celular. */
  async function volver() {
    const visita = await programada(v, v.jefe, 'casa-12');
    await visita.operar({ tipo: 'iniciar' });
    const puntoDe = (hallazgo: string) =>
      v.almacen.buscar('plan', { inspeccion: visita.id }).find((x) => x.reparacion === hallazgo)!;
    const resolver = async (hallazgo: string, resolucion: Resolucion) => {
      v.tiempo.avanzar(20 * SEGUNDO);
      const r = await visita.operar({ tipo: 'resultado', puntoPlan: puntoDe(hallazgo).id, resolucion });
      if (!r.ok) throw new Error(await r.text());
      // El celular pide la foto de cómo quedó.
      const orden = v.almacen.exigir('inspecciones', visita.id).ordenes.find((o) => o.hallazgo === hallazgo);
      if (orden) await visita.fotografiar({ puntoPlan: puntoDe(hallazgo).id, hallazgo, orden: orden.id });
    };
    return {
      ...visita,
      puntoDe,
      quedoBien: (hallazgo: string) => resolver(hallazgo, { estado: 'conforme' }),
      sigueMal: (hallazgo: string, motivo: string) => resolver(hallazgo, { estado: 'hallazgo', motivo }),
      /** Se cierra, se sube todo y el servidor aplica lo que se vio. */
      async terminar(motivo: string | null = null) {
        const r = await visita.operar({ tipo: 'cerrar', aunqueFalte: motivo !== null, motivo });
        if (!r.ok) throw new Error(await r.text());
        await visita.operar({ tipo: 'subido' });
        await v.esperar(3 * SEGUNDO);
      },
    };
  }

  return { ...v, reparan, volver };
}
