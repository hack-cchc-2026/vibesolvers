import type { Contraparte, Hallazgo } from '../../src/dominio/tipos.ts';
import { agentes, cerrada } from './expediente.ts';
import type { Paso, Pedido } from './modelo.ts';
import { llegaCorreo, llegaWhatsapp } from './canales.ts';

export const GASFITERIA = { correo: 'gasfiteria@ejemplo.test', whatsapp: '+56911111111' };
export const TERMINACIONES = { correo: 'terminaciones@ejemplo.test', whatsapp: '+56922222222' };
export const CARPINTERIA = { correo: 'carpinteria@ejemplo.test', whatsapp: null };

export const SEGUNDO = 1000;
export const MINUTO = 60 * SEGUNDO;
export const HORA = 60 * MINUTO;

/** El último mensaje que llegó: cuál es se sabe recién cuando el agente lo lee. */
const EL_MENSAJE = 'EL-MENSAJE';

/** Una herramienta que usa el Coordinador, con lo que el arnés exige al decidir. */
export const anota = (
  nombre: 'registrar_respuesta' | 'revisar_evidencia',
  entrada: Record<string, unknown>,
): NonNullable<Paso['usar']>[number] => ({
  nombre,
  entrada: { fundamento: 'Lo dice el mensaje.', citas: [EL_MENSAJE], confianza: 'alta', ...entrada },
});

interface Opciones {
  /** Qué hace el Coordinador al leer, paso a paso desde 1. */
  lee?(pedido: Pedido, paso: number): Paso;
  escribe?(pedido: Pedido): string | Paso;
  guia?(pedido: Pedido): Paso;
  /** Algo más que se encuentra en la visita: queda como HAL-0003, y la mancha del Revisor como HAL-0004. */
  ademas?: Parameters<typeof cerrada>[2];
  contactos?: Partial<Record<'CON-01' | 'CON-02' | 'CON-03', Pick<Contraparte, 'correo' | 'whatsapp'>>>;
  incluirCostos?: boolean;
  /** Como sin la clave de Anthropic, una vez aprobado. */
  sinAgente?: boolean;
}

/**
 * El expediente de Casa 12 aprobado. Gasfitería (WhatsApp) tiene HAL-0003, que es grave, y HAL-0002;
 * Terminaciones (correo) tiene HAL-0001. Los últimos dos son del baño.
 */
export async function aprobado(opciones: Opciones = {}) {
  const { lee, escribe, guia, ademas, contactos, incluirCostos = false, sinAgente } = opciones;
  const citando = (paso: Paso): Paso => {
    const ultimo = v.almacen.buscar('mensajes', { direccion: 'entrante' }, { orden: 'id' }).at(-1)?.id ?? '';
    return JSON.parse(JSON.stringify(paso).replaceAll(EL_MENSAJE, ultimo));
  };
  const { modelo, hechos } = agentes({
    revisor: (tramo) => (tramo === 1 ? [{}] : []),
    lee: lee && ((pedido, paso) => citando(lee(pedido, paso))),
    escribe,
    guia,
  });
  const v = await cerrada(modelo, undefined, ademas);
  const suyos = { 'CON-01': GASFITERIA, 'CON-02': TERMINACIONES, 'CON-03': CARPINTERIA, ...contactos };
  for (const [id, { correo, whatsapp }] of Object.entries(suyos)) {
    v.almacen.cambiar('contrapartes', id, { correo, whatsapp }, 'prueba', 'crear');
    const direcciones = [correo, whatsapp].filter((x) => x !== null);
    await v.directorio.anotarContraparte('los-boldos', id, direcciones);
  }
  await v.esperar(3000);
  const pedir = (metodo: string, camino: string, datos?: unknown) => v.jefe.enProyecto(metodo, camino, datos);
  for (const { id } of v.almacen.buscar('hallazgos', { estado: 'por_confirmar' })) {
    await pedir('POST', `/hallazgos/${id}/decision`, { accion: 'confirmar' });
  }
  if (sinAgente) v.quitarAgente();
  const r = await pedir('POST', '/expedientes/EXP-0001/aprobar', { incluirCostos });
  if (!r.ok) throw new Error(await r.text());
  const hallazgo = (id: string): Hallazgo => v.almacen.exigir('hallazgos', id);
  const envioA = (contraparte: string) => v.almacen.uno('envios', { contraparte }, { orden: 'id', descendente: true })!;
  const mensajes = (envio?: string) => v.almacen.buscar('mensajes', envio ? { envio } : {}, { orden: 'id' });
  const avisos = () => v.almacen.buscar('avisos', { resuelto: null });
  const compromiso = (id: string) => v.almacen.uno('compromisos', { hallazgo: id }, { orden: 'id', descendente: true });
  const tarea = (id: string) => v.almacen.leer('tareas', id);
  /** Deja pasar los tres reintentos de una tarea que falla. */
  const agotarIntentos = async () => {
    for (const espera of [10, 40, 160]) await v.esperar(espera * SEGUNDO);
  };
  return { ...v, hechos, pedir, hallazgo, envioA, mensajes, avisos, compromiso, tarea, agotarIntentos };
}

/** Lo mismo, con los dos primeros mensajes ya enviados. `v.enviados` parte vacío. */
export async function enviado(opciones: Opciones = {}) {
  const v = await aprobado(opciones);
  await v.esperar(SEGUNDO);
  const primeros = v.enviados.splice(0);
  /** Llega un mensaje de gasfitería por WhatsApp y el agente lo lee. */
  const porWhatsapp = async (texto: string, mas: Partial<Parameters<typeof llegaWhatsapp>[1]> = {}) => {
    await llegaWhatsapp(v.mundo, { de: GASFITERIA.whatsapp, texto, ...mas });
    await v.esperar(10 * SEGUNDO);
  };
  /** Llega un correo de terminaciones y el agente lo lee. */
  const porCorreo = async (texto: string, mas: Partial<Parameters<typeof llegaCorreo>[1]> = {}) => {
    await llegaCorreo(v.mundo, { de: TERMINACIONES.correo, texto, ...mas });
    await v.esperar(10 * SEGUNDO);
  };
  return { ...v, primeros, porWhatsapp, porCorreo };
}
