import { llevaMontos } from './costos.ts';
import type { Compromiso, Envio, Hallazgo, Mensaje, Unidad } from './tipos.ts';

/** Reglas sobre lo que se conversa con quien repara: de qué caso es un mensaje y qué puede decir uno nuestro. */

// ─── De qué caso es un mensaje que llegó

export interface Asociacion {
  /** El envío que contesta. Si hay un motivo, es solo una sugerencia. */
  envio: Envio | null;
  /** Por qué no se puede dar por asociado. */
  motivo: string | null;
}

/** Los servicios ponen o quitan los signos de un mismo identificador. */
export const mismoId = (a: string, b: string) => {
  const limpio = (x: string) => x.replace(/^<|>$/g, '').toLowerCase();
  return limpio(a) === limpio(b);
};

const llano = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');

const porContacto = (a: Envio, b: Envio) => (b.ultimoContacto ?? '').localeCompare(a.ultimoContacto ?? '');

/**
 * Por el hilo, por el código y, si no trae ninguno, por la unidad que nombra o por el último caso en
 * que se le escribió. Solo vale si lo mandó quien tiene ese caso.
 */
export function asociar(
  llego: { codigo: string | null; enRespuestaA: string[]; asunto: string | null; texto: string },
  /** A quiénes corresponde la dirección que escribe. Un mismo teléfono puede atender por dos empresas. */
  contrapartes: string[],
  envios: Envio[],
  mandados: Pick<Mensaje, 'envio' | 'externo'>[],
  unidades: Pick<Unidad, 'id' | 'nombre'>[],
): Asociacion {
  const hilo = mandados.find((m) => m.externo && llego.enRespuestaA.some((id) => mismoId(id, m.externo!)));
  const citado =
    envios.find((e) => e.id === hilo?.envio) ?? envios.find((e) => e.codigo === llego.codigo) ?? null;
  if (contrapartes.length === 0) {
    const motivo = citado
      ? 'Trae el código de un caso, pero lo mandó una dirección que no está registrada'
      : 'No se sabe de quién es ni de qué caso';
    return { envio: citado, motivo };
  }
  if (citado) {
    const suyo = contrapartes.includes(citado.contraparte);
    return { envio: citado, motivo: suyo ? null : 'Trae el código de un caso que tiene otra empresa' };
  }
  const suyos = envios
    .filter((e) => contrapartes.includes(e.contraparte) && e.ultimoContacto)
    .sort(porContacto);
  const dicho = llano(`${llego.asunto ?? ''} ${llego.texto}`);
  const nombradas = unidades.filter((u) => new RegExp(`\\b${llano(u.nombre)}\\b`).test(dicho)).map((u) => u.id);
  const envio = suyos.find((e) => nombradas.includes(e.unidad)) ?? suyos[0] ?? null;
  return { envio, motivo: envio ? null : 'No tiene ningún caso enviado' };
}

// ─── Lo nuevo de un correo

const CITA =
  /^[ \t]*(?:(?:El|On)\s[^\n]{4,160}(?:\n[^\n]{0,120})?(?:escribió|wrote):|-{2,}\s*(?:Mensaje original|Original message|Mensaje reenviado|Forwarded message)\s*-{2,}|_{10,}|De:\s[^\n]+\n(?:Enviado|Fecha|Para):)[ \t]*/im;

/**
 * Quita el mensaje anterior que los correos traen copiado abajo: son nuestras propias palabras, y no
 * tienen que leerse como una respuesta. Si contestaron entre las líneas citadas, se deja todo.
 */
export function soloLoNuevo(texto: string): string {
  const corte = texto.match(CITA);
  if (!corte?.index) return texto.trim();
  const abajo = texto.slice(corte.index + corte[0].length).split('\n');
  const citadas = abajo.filter((l) => /^\s*>/.test(l)).length;
  const entreLineas = citadas > 0 && abajo.some((l) => l.trim() && !/^\s*>/.test(l));
  const arriba = texto.slice(0, corte.index).trim();
  return arriba && !entreLineas ? arriba : texto.trim();
}

// ─── Lo que puede decir un mensaje nuestro

const LARGO = 1200;

/** Por qué no puede salir un texto que escribió el agente. `null` si está bien. */
export function reparoDeTexto(texto: string, conMontos: boolean): string | null {
  if (!texto.trim()) return 'El mensaje está vacío';
  if (texto.length > LARGO) return `El mensaje tiene ${texto.length} caracteres, y caben ${LARGO}`;
  if (/https?:|www\./i.test(texto)) return 'El mensaje trae un enlace. El servidor ya agrega el del caso';
  if (/\b[A-Z]{3}-\d{2,}/.test(texto)) return 'El mensaje nombra un código interno. Usa el número del punto';
  if (!conMontos && llevaMontos(texto)) return 'El mensaje habla de plata, y eso no se envía';
  return null;
}

// ─── En qué está lo que se le pidió a una contraparte

interface Pedido {
  hallazgo: Pick<Hallazgo, 'estado'>;
  compromiso: Pick<Compromiso, 'estado'> | null;
}

/** Se le pidió y no ha dicho qué día va, o se pasó del día que dijo. */
export const sinContestar = ({ hallazgo, compromiso }: Pedido) =>
  hallazgo.estado === 'enviado' ||
  (hallazgo.estado === 'comprometido' && compromiso?.estado === 'atrasado');

/** Si todavía se espera que diga algo. */
export const esperaRespuesta = (envio: Pick<Envio, 'propuesta'>, pedidos: Pedido[]) =>
  envio.propuesta !== null || pedidos.some(sinContestar);
