import { enPesos } from '../../dominio/costos.ts';
import { NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../dominio/nombres.ts';
import { diaEnPalabras } from '../../dominio/tiempo.ts';
import type { Compromiso, MotivoMensaje, NombreCanal } from '../../dominio/tipos.ts';
import type { Puertos } from '../puertos.ts';
import { type CasoEnvio, type PuntoDeCaso, puntosDe } from './caso.ts';
import { enPalabras, respaldoDe } from './respaldo.ts';

/**
 * Cómo queda escrito un mensaje. El agente pone el párrafo inicial; la lista de puntos, el respaldo,
 * el enlace y el código los pone el servidor, para que nunca falten ni cambien un dato.
 */

type P = Pick<Puertos, 'almacen'>;

// ─── Piezas

const BLOQUE: Record<Compromiso['bloque'], string> = {
  manana: 'en la mañana',
  tarde: 'en la tarde',
  dia: 'durante el día',
};

export const cuandoVa = (c: Pick<Compromiso, 'fecha' | 'bloque'>) =>
  `${diaEnPalabras(c.fecha)}${c.bloque === 'dia' ? '' : `, ${BLOQUE[c.bloque]}`}`;

export const enLista = (cosas: (string | number)[]) =>
  cosas.length < 2 ? cosas.join('') : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`;

/** «el punto 2», «los puntos 2 y 5» */
export const nombrarPuntos = (puntos: Pick<PuntoDeCaso, 'numero'>[]) =>
  `${puntos.length === 1 ? 'el punto' : 'los puntos'} ${enLista(puntos.map((x) => x.numero))}`;

/** Dónde está un punto, qué tan grave es y hasta cuándo hay para repararlo. */
export const datosDe = ({ hallazgo: h, lugar }: PuntoDeCaso): string =>
  [
    `${lugar}.`,
    `${NOMBRE_PARTIDA[h.partida]}, ${NOMBRE_SEVERIDAD[h.severidad].toLowerCase()}${h.bloqueaEntrega ? ': impide entregar' : ''}.`,
    h.plazoObjetivo && `A más tardar el ${diaEnPalabras(h.plazoObjetivo)}.`,
  ]
    .filter(Boolean)
    .join(' ');

/** Lo que se lista de un punto en un mensaje. El costo va solo si el responsable lo decidió. */
function detalleDe(p: P, { expediente }: CasoEnvio, punto: PuntoDeCaso): string {
  const { hallazgo, compromiso } = punto;
  const estimacion = expediente.incluirCostos ? p.almacen.uno('estimaciones', { hallazgo: hallazgo.id }) : null;
  return [
    datosDe(punto),
    compromiso?.estado === 'vigente' && `Agendado para el ${cuandoVa(compromiso)}.`,
    estimacion?.total && `Costo estimado: ${enPesos(estimacion.total)}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

// ─── La carta completa

export interface Contenido {
  motivo: MotivoMensaje;
  cuerpo: string;
  /** Hallazgos que se listan debajo. */
  lista?: string[];
  /** Hallazgos de los que va el respaldo, con sus fotos. */
  fotosDe?: string[];
}

export interface Carta {
  asunto: string;
  texto: string;
  html: string;
}

const PIDE: Partial<Record<MotivoMensaje, string>> = {
  primero:
    'Respondan este mensaje con lo que van a hacer en cada punto y qué día van. Si algo no les corresponde o necesitan más información, díganlo aquí mismo.',
  insistir: 'Respondan este mensaje con el día que van a cada punto.',
};

const escapar = (texto: string) =>
  texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const parrafos = (texto: string) =>
  texto
    .split(/\n{2,}/)
    .map((x) => `<p style="margin:0 0 14px">${escapar(x.trim()).replaceAll('\n', '<br>')}</p>`)
    .join('');

const filaHtml = ({ numero, hallazgo }: PuntoDeCaso, detalle: string) =>
  `<tr><td style="vertical-align:top;padding:10px 12px 10px 0;font-weight:bold;color:#0d6b5c">${numero}</td>` +
  `<td style="padding:10px 0;border-bottom:1px solid #d3dbd9"><b>${escapar(hallazgo.titulo)}</b><br>` +
  `<span style="color:#556663">${escapar(detalle)}</span></td></tr>`;

export function armarCarta(p: P, caso: CasoEnvio, c: Contenido, url: string, canal: NombreCanal): Carta {
  const { envio, unidad, proyecto } = caso;
  const lista = puntosDe(p, caso, c.lista ?? []).map((x) => ({ x, detalle: detalleDe(p, caso, x) }));
  const respaldo = puntosDe(p, caso, c.fotosDe ?? []).flatMap((x) => {
    const dicho = enPalabras(respaldoDe(p, x.hallazgo.id));
    return dicho ? [`Punto ${x.numero}: ${dicho}`] : [];
  });
  const pide = PIDE[c.motivo];
  const firma = `Caso ${envio.codigo}. Mensaje del asistente de ${proyecto.organizacion}.`;
  // El mismo asunto siempre: así el correo lo deja todo en una sola conversación.
  const asunto = `${unidad.nombre}, ${proyecto.nombre}: reparaciones [${envio.codigo}]`;
  // En un chat, contestar no es mandar otra carta: la firma ya la tiene más arriba, y el enlace
  // también, salvo que haya pedido ver el problema.
  const charla = canal === 'whatsapp' && ['responder', 'aclarar'].includes(c.motivo);
  const conEnlace = !charla || (c.fotosDe ?? []).length > 0;
  return {
    asunto: c.motivo === 'primero' ? asunto : `Re: ${asunto}`,
    texto: [
      c.cuerpo.trim(),
      lista.map(({ x, detalle }) => `${x.numero}. ${x.hallazgo.titulo}\n${detalle}`).join('\n\n'),
      respaldo.join('\n'),
      pide,
      conEnlace && `Fotos, video y mediciones: ${url}`,
      !charla && firma,
    ]
      .filter(Boolean)
      .join('\n\n'),
    html: [
      '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#14211f">',
      parrafos(c.cuerpo),
      lista.length > 0 &&
        `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;margin:0 0 18px;font-size:15px;line-height:1.45">${lista.map(({ x, detalle }) => filaHtml(x, detalle)).join('')}</table>`,
      respaldo.length > 0 && parrafos(respaldo.join('\n')),
      pide && parrafos(pide),
      `<p style="margin:0 0 20px"><a href="${escapar(url)}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#0d6b5c;color:#ffffff;text-decoration:none">Ver fotos, video y mediciones</a></p>`,
      `<p style="margin:0;color:#556663;font-size:13px">${escapar(firma)}</p></div>`,
    ]
      .filter(Boolean)
      .join(''),
  };
}

// ─── Qué dice cada mensaje, si el agente no puede escribirlo

/** Lo que se sabe al escribir, además del caso. */
export interface Detalles {
  /** Puntos de los que trata. */
  puntos: PuntoDeCaso[];
  fecha?: string | null;
  /** Por qué, en palabras de la regla o del responsable. */
  nota?: string | null;
  /** Ya se les había escrito por esta vivienda. */
  seguido?: boolean;
}

/** Los mensajes que parten del servidor. Los otros dos los escribe el agente al leer una respuesta. */
export type Iniciativa = Exclude<MotivoMensaje, 'responder' | 'aclarar'>;

export function plantilla(caso: CasoEnvio, motivo: Iniciativa, { puntos, fecha, nota, seguido }: Detalles): string {
  const { unidad, proyecto, contraparte } = caso;
  const cuales = nombrarPuntos(puntos);
  const uno = puntos.length === 1;
  const detienen = puntos.filter((x) => x.hallazgo.bloqueaEntrega).length;
  const dia = fecha ? diaEnPalabras(fecha) : '';
  switch (motivo) {
    case 'primero':
      return [
        seguido
          ? `Se ${uno ? 'suma un punto' : `suman ${puntos.length} puntos`} a lo que tienen en ${unidad.nombre}.`
          : `Hola, ${contraparte.nombre}. Revisamos ${unidad.nombre} de ${proyecto.nombre} y hay ${uno ? 'un punto que les corresponde' : `${puntos.length} puntos que les corresponden`}.`,
        detienen > 0 &&
          (detienen === puntos.length
            ? `Hay que ${uno ? 'resolverlo' : 'resolverlos'} antes de entregar la vivienda.`
            : `${detienen === 1 ? 'Uno impide' : `${detienen} impiden`} entregar la vivienda.`),
        '¿Pueden confirmar que lo recibieron y decirnos qué día van?',
      ]
        .filter(Boolean)
        .join(' ');
    case 'insistir':
      return `Hola de nuevo. Seguimos esperando su respuesta por ${cuales} de ${unidad.nombre}. ¿Qué día pueden ir?`;
    case 'sostener':
      return `Revisamos ${cuales} de ${unidad.nombre} y se ${uno ? 'mantiene' : 'mantienen'}. Abajo va el respaldo. ${nota ? `${nota} ` : ''}¿Qué día pueden ir?`;
    case 'retirar':
      return `En ${unidad.nombre}, ${cuales} (${enLista(puntos.map((x) => x.hallazgo.titulo.toLowerCase()))}) ya no ${uno ? 'queda' : 'quedan'} a cargo de ustedes. No tienen que hacer nada más con ${uno ? 'él' : 'ellos'}.`;
    case 'proponer':
      return `Necesitamos mover una fecha en ${unidad.nombre}${nota ? `: ${nota}` : ''}. ¿Pueden ir el ${dia} por ${cuales}?`;
    case 'recordar':
      return `Les recordamos que el ${dia} tienen agendado ${unidad.nombre}. Cuando terminen, mándennos una foto de cada punto.`;
    case 'atraso':
      return `El ${dia} tenían agendado ${cuales} de ${unidad.nombre} y no supimos si quedó listo. Si ya lo repararon, mándennos una foto. Si no, ¿qué día van?`;
    case 'reabrir':
      return `Volvimos a revisar ${unidad.nombre} y ${cuales} no ${uno ? 'quedó' : 'quedaron'} bien${nota ? `: ${nota}` : ''}. ¿Qué día pueden volver?`;
  }
}
