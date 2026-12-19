import type { Bloque } from '../../agentes/fuentes.ts';
import {
  type Ficha,
  formaFicha,
  PEDIDO_FICHA,
  PEDIDO_REPARACION,
  REDACTOR,
} from '../../agentes/redactor.ts';
import { type Cantidad, cantidadPosible, enCantidad, enSuperficie, UNIDADES } from '../../dominio/costos.ts';
import { areaPoligono, murosDe } from '../../dominio/geometria.ts';
import { estaAbierto, ordenarHallazgos } from '../../dominio/hallazgos.ts';
import { NOMBRE_PARTIDA, NOMBRE_SEVERIDAD } from '../../dominio/nombres.ts';
import type { Captura, FilaCosto, Hallazgo, Recinto } from '../../dominio/tipos.ts';
import {
  bloqueMedicion,
  fuenteCaptura,
  fuenteCuadro,
  fuenteHallazgo,
  fuenteTurno,
  verImagen,
} from '../citables.ts';
import { proyectoDe } from '../datos.ts';
import { proponerCampos } from '../desenlaces.ts';
import { estimarHallazgo } from '../estimaciones.ts';
import { marcarParaRevisar, respaldar } from '../hallazgos.ts';
import { deAPocos, lugarDe, type Trabajo } from './trabajo.ts';

/** Lo que va en el expediente, en el orden en que se lee. */
export const hallazgosDe = ({ p, id }: Trabajo): Hallazgo[] =>
  ordenarHallazgos(p.almacen.buscar('hallazgos', { inspeccion: id }).filter(estaAbierto));

/** Si todavía tiene el texto con que se registró. */
export const sinFicha = (h: Pick<Hallazgo, 'redactadoPor'>) =>
  h.redactadoPor !== 'redactor' && h.redactadoPor !== 'responsable';

// ─── Lo que recibe el Redactor

const enMetros = (mm: number) => enCantidad(mm / 1000);

function medidasDe(r: Recinto): string {
  const muros = murosDe(r).map(enMetros).join(', ');
  const piso = enCantidad(areaPoligono(r.poligono) / 1e6);
  return `Medidas de ${r.nombre}: muros de ${muros} metros de largo y ${enMetros(r.alturaMm)} de alto; piso de ${piso} m².`;
}

/** En qué parte de la foto está el daño, para que el modelo mire ahí. */
function marcaDe({ marca, ancho, alto, areaM2 }: Captura): Bloque[] {
  if (!marca) return [];
  const entre = (valores: number[], total: number) => {
    const parte = (n: number) => Math.round((n / total) * 100);
    return `entre ${parte(Math.min(...valores))} y ${parte(Math.max(...valores))} %`;
  };
  const x = entre(marca.map((m) => m.x), ancho);
  const y = entre(marca.map((m) => m.y), alto);
  const mide = areaM2 ? ` Mide ${enSuperficie(areaM2)}.` : '';
  return [{ texto: `El inspector marcó el daño en esa foto, ${x} del ancho y ${y} del alto.${mide}` }];
}

const FOTOS = 3;

/** Cuánto de lo que se dijo alrededor del hallazgo se le muestra. */
const ANTES = 30_000;
const DESPUES = 20_000;

async function respaldoDe({ p, id, visita: v }: Trabajo, h: Hallazgo): Promise<Bloque[]> {
  const { almacen } = p;
  const evidencias = almacen.buscar('evidencias', { hallazgo: h.id });
  const de = (tipo: string) => evidencias.filter((e) => e.tipo === tipo).map((e) => e.ref);
  const punto = h.punto ? v.base.get(h.punto) : null;
  const fotos = de('captura').slice(0, FOTOS).map((ref) => almacen.exigir('capturas', ref));
  // Los cuadros del video se ven peor que una foto: van solo si no hay ninguna.
  const cuadros = fotos.length > 0 ? [] : de('cuadro').slice(0, FOTOS).map((ref) => almacen.exigir('cuadros', ref));
  const imagenes = await Promise.all([
    ...fotos.map(async (c) => [await verImagen(p, fuenteCaptura(c), c.clave), ...marcaDe(c)]),
    ...cuadros.map(async (c) => [await verImagen(p, fuenteCuadro(c), c.clave)]),
  ]);
  const dichos = almacen
    .buscar('turnos', { inspeccion: id })
    .filter((t) => t.quien === 'inspector' && h.ms !== null && t.ms >= h.ms - ANTES && t.ms <= h.ms + DESPUES);
  const datos = [
    `${lugarDe(v, h)}. ${NOMBRE_PARTIDA[h.partida]}, severidad ${NOMBRE_SEVERIDAD[h.severidad].toLowerCase()}.`,
    h.origen === 'segunda_pasada' ? 'Lo propuso el Revisor mirando el video.' : 'Se registró en la visita.',
    h.descripcion,
  ];
  const bloques: Bloque[] = [{ fuente: fuenteHallazgo(h), texto: datos.join(' ') }];
  if (punto) {
    bloques.push({
      fuente: { ref: punto.id, tipo: 'punto', detalle: punto.titulo },
      texto: `La base pide revisar: ${punto.queRevisar}.`,
    });
  }
  return [
    ...bloques,
    ...de('medicion').map((ref) => bloqueMedicion(almacen.exigir('mediciones', ref))),
    ...imagenes.flat(),
    ...dichos.map((t) => ({ fuente: fuenteTurno(t), texto: t.texto })),
    ...de('nota').map((texto) => ({ texto: `Nota del inspector: «${texto}»` })),
    { texto: medidasDe(v.planta.recintos.find((r) => r.id === h.recinto)!) },
  ];
}

/** Las reparaciones posibles, sin precios: que una sea más barata no es razón para elegirla. */
const reparaciones = (costos: FilaCosto[]): Bloque[] => [
  { texto: 'LAS REPARACIONES DE LA BASE DE COSTOS' },
  ...costos.map((c): Bloque => ({
    fuente: { ref: c.id, tipo: 'costo', detalle: c.reparacion },
    texto: [
      `${NOMBRE_PARTIDA[c.partida]}.`,
      `Se calcula por ${UNIDADES[c.unidad]}; lo habitual: ${enCantidad(c.cantidadTipica)}.`,
      c.nota,
    ]
      .filter(Boolean)
      .join(' '),
  })),
];

// ─── Lo que entrega

function cantidadDe(
  ficha: Ficha,
  fila: FilaCosto | null,
  recinto: Recinto,
): { cantidad: Cantidad | null; reparo: string[] } {
  if (!fila || ficha.cantidad === null) return { cantidad: null, reparo: [] };
  if (!cantidadPosible(ficha.cantidad, fila.unidad, recinto)) {
    const propuso = `${enCantidad(ficha.cantidad)} ${UNIDADES[fila.unidad]}`;
    return { cantidad: null, reparo: [`El agente calculó ${propuso}, y eso no cabe en el recinto`] };
  }
  const cantidad = Math.round(ficha.cantidad * 100) / 100;
  return { cantidad: { cantidad, unidadCantidad: fila.unidad, origenCantidad: 'agente' }, reparo: [] };
}

function aplicarFicha(t: Trabajo, id: string, ficha: Ficha, costos: FilaCosto[], decision: string): void {
  const { p, visita } = t;
  const h = p.almacen.exigir('hallazgos', id);
  // Mientras el agente escribía, el responsable pudo corregirlo a mano. Manda la persona.
  if (!sinFicha(h)) return;
  const fila = costos.find((c) => c.id === ficha.reparacion) ?? null;
  const recinto = visita.planta.recintos.find((r) => r.id === h.recinto)!;
  const { cantidad, reparo } = cantidadDe(ficha, fila, recinto);
  // Lo que escribió el inspector no se pierde: queda como nota junto al texto nuevo.
  if (h.redactadoPor === 'inspector') {
    respaldar(p, id, { tipo: 'nota', ref: h.descripcion, desdeMs: h.ms }, 'redactor');
  }
  const { descripcion, justificacion } = ficha;
  p.almacen.guardar(
    'hallazgos',
    {
      ...h,
      ...cantidad,
      descripcion,
      justificacion,
      redactadoPor: 'redactor',
      actualizado: p.almacen.ahora().toISOString(),
    },
    'redactor',
    'redactar',
  );
  const dudas = ficha.confianza === 'baja' ? [`El agente tiene dudas: ${ficha.fundamento}`] : [];
  marcarParaRevisar(p, id, [...reparo, ...dudas], 'redactor');
  const e = estimarHallazgo(p, id, { fila: fila?.id ?? null, elegidaPor: 'agente' }, 'redactor');
  proponerCampos(
    p,
    { hallazgo: id },
    decision,
    { descripcion, ...(costos.length > 0 && { reparacion: e.fila, cantidad: e.cantidad }) },
    'redactor',
  );
}

const resumir = (hayCostos: boolean) => (f: Ficha) => {
  const cuanto = f.cantidad === null ? 'en la cantidad habitual' : `cantidad ${enCantidad(f.cantidad)}`;
  const sin = hayCostos ? 'Ninguna reparación de la base es comparable.' : 'Dejó escrita la ficha.';
  return {
    conclusion: f.reparacion ? `Se repara con ${f.reparacion}, ${cuanto}.` : sin,
    fundamento: f.fundamento,
    confianza: f.confianza,
  };
};

const SIN_COSTOS = 'La organización no paga las reparaciones: deja nulas la reparación y la cantidad.';

/**
 * Escribe y estima cada hallazgo que todavía tiene el texto con que se registró. Si el agente no
 * puede, queda ese texto y la reparación habitual de la base.
 */
export async function escribirFichas(t: Trabajo): Promise<void> {
  const { almacen } = t.p;
  const costos = proyectoDe(t.p).pagaReparaciones ? almacen.buscar('costos') : [];
  const hayCostos = costos.length > 0;
  const forma = formaFicha(costos);
  const pedido = `${PEDIDO_FICHA}\n${hayCostos ? PEDIDO_REPARACION : SIN_COSTOS}`;
  const faltan = hallazgosDe(t).filter((h) => sinFicha(h) && !t.intentados.has(h.id));
  await deAPocos(faltan, async (h) => {
    t.intentados.add(h.id);
    const r = await t.pedir(REDACTOR, {
      paso: 'escribir la ficha',
      hallazgo: h.id,
      ...(hayCostos && { marco: reparaciones(costos) }),
      bloques: async () => [...(await respaldoDe(t, h)), { texto: pedido }],
      forma,
      resumir: resumir(hayCostos),
    });
    almacen.transaccion(() => {
      if (r) aplicarFicha(t, h.id, r.datos, costos, r.decision);
      else estimarHallazgo(t.p, h.id, null, 'sistema');
    });
  });
}
