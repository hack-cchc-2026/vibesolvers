import type { Manejador } from '../almacen/tareas.ts';
import type { Tarea } from '../dominio/tipos.ts';
import { avisar } from './avisos.ts';
import { consolidar } from './consolidacion/consolidar.ts';
import { leer, leerAMano } from './coordinacion/lectura.ts';
import type { Pedido } from './coordinacion/redaccion.ts';
import { repartir } from './coordinacion/reparto.ts';
import { mandar, noSePudoMandar } from './coordinacion/salida.ts';
import { escribirEncargo, insistir, preguntarPorAtraso, recordar } from './coordinacion/seguimiento.ts';
import { cobrarVoz } from './cuenta-voz.ts';
import type { Puertos } from './puertos.ts';

/** Lo que el servidor hace solo, cuando llega la hora. */
export const manejadores = (p: Puertos): Record<string, Manejador> => ({
  consolidar: (_, tarea) => consolidar(p, tarea),
  cuenta_voz: ({ inspeccion }, tarea) => cobrarVoz(p, tarea.clave, String(inspeccion)),
  repartir: (_, { clave }) => repartir(p, clave),
  escribir: (pedido) => escribirEncargo(p, pedido as unknown as Pedido),
  mandar: (_, { clave }) => mandar(p, clave),
  leer: (_, tarea) => leer(p, tarea.clave, tarea),
  insistir: (_, { clave }) => insistir(p, clave),
  recordar: ({ envio, fecha }) => recordar(p, String(envio), String(fecha)),
  atraso: ({ envio, fecha }) => preguntarPorAtraso(p, String(envio), String(fecha)),
});

type AlFallar = (p: Puertos, tarea: Tarea, error: string) => void;

const sinExpediente: AlFallar = (p, { clave }, error) => {
  const { unidad } = p.almacen.exigir('inspecciones', clave);
  avisar(p, {
    tipo: 'agente_fallo',
    titulo: `No se pudo armar el expediente de ${p.almacen.exigir('unidades', unidad).nombre}`,
    detalle: error,
    caso: { inspeccion: clave },
  });
};

const sinReparto: AlFallar = (p, { clave }, error) => {
  const { unidad } = p.almacen.exigir('expedientes', clave);
  avisar(p, {
    tipo: 'agente_fallo',
    titulo: `No se pudo enviar el expediente de ${p.almacen.exigir('unidades', unidad).nombre}`,
    detalle: error,
    caso: { unidad },
  });
};

/** Insistir, recordar, preguntar o escribir algo que se había encargado. */
const sinEscribir: AlFallar = (p, { clave, datos }, error) => {
  const envio = String(datos.envio ?? clave);
  const { contraparte, unidad } = p.almacen.exigir('envios', envio);
  avisar(p, {
    tipo: 'agente_fallo',
    titulo: `No se le pudo escribir a ${p.almacen.exigir('contrapartes', contraparte).nombre}`,
    detalle: error,
    caso: { unidad, envio },
  });
};

const AL_FALLAR: Record<string, AlFallar> = {
  consolidar: sinExpediente,
  repartir: sinReparto,
  escribir: sinEscribir,
  insistir: sinEscribir,
  recordar: sinEscribir,
  atraso: sinEscribir,
  mandar: (p, { clave }, error) => noSePudoMandar(p, clave, error),
  leer: (p, { clave }, error) => leerAMano(p, clave, error),
};

/** Se agotaron los intentos. Si alguien tiene que hacer algo al respecto, se le avisa. */
export const alFallar =
  (p: Puertos) =>
  (tarea: Tarea, error: string): void =>
    AL_FALLAR[tarea.tipo]?.(p, tarea, error);
