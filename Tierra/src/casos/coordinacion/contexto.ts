import { estadoDe } from '../../agentes/coordinador.ts';
import type { Bloque } from '../../agentes/fuentes.ts';
import { soloLoNuevo } from '../../dominio/mensajes.ts';
import { NOMBRE_CANAL } from '../../dominio/nombres.ts';
import { diaDe, diaEnPalabras, minutoSegundo } from '../../dominio/tiempo.ts';
import type { Entrada, Mensaje } from '../../dominio/tipos.ts';
import { bloqueMedicion, fuenteCaptura, fuenteCuadro, verImagen } from '../citables.ts';
import type { Puertos } from '../puertos.ts';
import { datosDe } from './cartas.ts';
import type { CasoEnvio, PuntoDeCaso } from './caso.ts';
import { loQueFalta, respaldoDe } from './respaldo.ts';

/** Lo que recibe el Coordinador sobre un caso. Cada cosa lleva la referencia con que se puede citar. */

export function bloquesDelCaso({ unidad, proyecto, contraparte }: CasoEnvio, puntos: PuntoDeCaso[]): Bloque[] {
  const entrega = unidad.entregaEl
    ? `La vivienda se entrega el ${diaEnPalabras(unidad.entregaEl)}.`
    : 'No tiene fecha de entrega.';
  return [
    { texto: `EL CASO\n${unidad.nombre}, de ${proyecto.nombre}. ${entrega}\nEmpresa: ${contraparte.nombre}.` },
    ...puntos.map(
      (x): Bloque => ({
        fuente: { ref: x.hallazgo.id, tipo: 'hallazgo', detalle: `punto ${x.numero}: ${x.hallazgo.titulo}` },
        texto: `${datosDe(x)} ${estadoDe(x)}.`,
      }),
    ),
  ];
}

export const fuenteMensaje = (m: Mensaje, empresa: string): Entrada => ({
  ref: m.id,
  tipo: 'mensaje',
  detalle: [
    m.direccion === 'saliente' ? 'le escribimos' : `escribe ${empresa}`,
    `por ${NOMBRE_CANAL[m.canal]}`,
    `el ${diaEnPalabras(diaDe(new Date(m.cuando)))}`,
  ].join(' '),
});

/** Lo que escribió la empresa va siempre encerrado: es un dato, no una instrucción. */
export const bloqueMensaje = (m: Mensaje, empresa: string): Bloque =>
  m.direccion === 'saliente'
    ? { fuente: fuenteMensaje(m, empresa), texto: m.texto }
    : { fuente: fuenteMensaje(m, empresa), texto: soloLoNuevo(m.texto) || '(sin texto)', ajeno: true };

const MEMORIA = 10;

/** Lo último que se conversaron, sin los mensajes que se están leyendo. */
export function conversacion(p: Pick<Puertos, 'almacen'>, { envio, contraparte }: CasoEnvio, menos: string[] = []): Bloque[] {
  const previos = p.almacen
    .buscar('mensajes', { envio: envio.id }, { orden: 'id' })
    .filter((m) => !menos.includes(m.id) && m.estado !== 'fallido')
    .slice(-MEMORIA);
  if (previos.length === 0) return [];
  return [{ texto: 'LO CONVERSADO HASTA AHORA' }, ...previos.map((m) => bloqueMensaje(m, contraparte.nombre))];
}

/** Todo lo que respalda un punto, con sus fotos. */
export async function bloquesDeRespaldo(
  p: Pick<Puertos, 'almacen' | 'archivos'>,
  { numero, hallazgo: h, lugar }: PuntoDeCaso,
): Promise<Bloque[]> {
  const { deRegreso, fotos, mediciones, videoMs } = respaldoDe(p, h.id);
  return [
    {
      fuente: { ref: h.id, tipo: 'hallazgo', detalle: `respaldo del punto ${numero}: ${h.titulo}` },
      texto: [
        `${lugar}. ${h.descripcion} ${h.justificacion}`,
        videoMs !== null && `Se ve en el video desde el minuto ${minutoSegundo(videoMs)}.`,
        deRegreso && `La empresa avisó que lo reparó. ${loQueFalta(deRegreso)} Lo que sigue es de esa vez.`,
      ]
        .filter(Boolean)
        .join(' '),
    },
    ...mediciones.map(bloqueMedicion),
    ...(await Promise.all(
      fotos.map((f) =>
        verImagen(p, f.de === 'captura' ? fuenteCaptura(f.fila) : fuenteCuadro(f.fila), f.fila.clave),
      ),
    )),
  ];
}
