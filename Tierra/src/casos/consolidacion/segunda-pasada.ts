import type { Bloque } from '../../agentes/fuentes.ts';
import { marcoDe } from '../../agentes/guia.ts';
import { type Candidato, formaCandidatos, REVISOR } from '../../agentes/revisor.ts';
import { pareceElMismo } from '../../dominio/hallazgos.ts';
import { enLotes, muestrearCuadros } from '../../dominio/muestreo.ts';
import { NOMBRE_PARTIDA } from '../../dominio/nombres.ts';
import { minutoSegundo } from '../../dominio/tiempo.ts';
import type { Cuadro } from '../../dominio/tipos.ts';
import { fuenteCuadro, fuenteHallazgo, fuenteTurno, verImagen } from '../citables.ts';
import { proponerCampos } from '../desenlaces.ts';
import { anotarHallazgo, marcarParaRevisar, respaldar, respaldarConLaVisita } from '../hallazgos.ts';
import { deAPocos, lugarDe, type Trabajo } from './trabajo.ts';

/** Con más de 20 imágenes por pedido, la API les exige un tamaño menor. */
const POR_TRAMO = 20;

/** Lo dicho un poco antes y un poco después ayuda a entender lo que se ve. */
const MARGEN = 4000;

/** Un tramo del recorrido: los cuadros y lo que se dijo, en el orden en que ocurrió. */
function recorridoDe({ p, id, visita }: Trabajo, cuadros: Cuadro[]): Promise<Bloque[]> {
  const desde = cuadros[0]!.ms - MARGEN;
  const hasta = cuadros.at(-1)!.ms + MARGEN;
  const nombre = (recinto: string | null) => visita.planta.recintos.find((r) => r.id === recinto)?.nombre;
  const dichos = p.almacen
    .buscar('turnos', { inspeccion: id })
    .filter((t) => t.ms >= desde && t.ms <= hasta && t.quien !== 'sistema');
  const partes = [
    ...cuadros.map((c) => ({ ms: c.ms, bloque: verImagen(p, fuenteCuadro(c, nombre(c.recinto)), c.clave) })),
    ...dichos.map((t) => ({
      ms: t.ms,
      bloque: Promise.resolve<Bloque>(
        t.quien === 'agente'
          ? { texto: `(El Guía le dijo: «${t.texto}»)` }
          : { fuente: fuenteTurno(t), texto: t.texto },
      ),
    })),
  ];
  return Promise.all(partes.sort((a, b) => a.ms - b.ms).map((x) => x.bloque));
}

function yaRegistrado({ p, id, visita }: Trabajo): Bloque[] {
  const hallazgos = p.almacen.buscar('hallazgos', { inspeccion: id });
  if (hallazgos.length === 0) return [{ texto: 'EN LA VISITA NO SE REGISTRÓ NINGÚN HALLAZGO' }];
  return [
    { texto: 'LO QUE YA SE REGISTRÓ O SE DESCARTÓ' },
    ...hallazgos.map((h) => {
      const estado =
        h.estado === 'descartado' ? `Se descartó: ${h.motivoDescarte ?? 'sin motivo'}.` : 'Registrado.';
      return {
        fuente: fuenteHallazgo(h),
        texto: `${lugarDe(visita, h)}. ${NOMBRE_PARTIDA[h.partida]}. ${estado} ${h.descripcion}`,
      };
    }),
  ];
}

const SE_VE = 'En el video también se ve';

/**
 * Lo que vio el Revisor. Si es un daño ya registrado, le suma el respaldo; si alguien lo había
 * descartado, no vuelve a aparecer. Lo nuevo queda por confirmar.
 */
function anotarCandidato({ p, id, visita: v }: Trabajo, c: Candidato, decision: string): void {
  const { almacen } = p;
  const cuadros = c.citas
    .map((ref) => almacen.leer('cuadros', ref))
    .filter((x) => x !== null)
    .sort((a, b) => a.ms - b.ms);
  const [primero] = cuadros;
  // Sin un cuadro que lo muestre no hay candidato.
  if (!primero) return;

  const elemento = v.planta.elementos.find((e) => e.id === c.elemento)!;
  const punto = v.plan.find((x) => x.punto === c.punto && x.elemento === c.elemento) ?? null;
  const propio = { puntoPlan: punto?.id ?? null, elemento: c.elemento, partida: c.partida };
  const parecidos = almacen.buscar('hallazgos', { inspeccion: id }).filter((h) => pareceElMismo(h, propio));
  if (parecidos.some((h) => h.estado === 'descartado')) return;
  const mismo = parecidos[0];
  if (mismo) {
    for (const x of cuadros) respaldar(p, mismo.id, { tipo: 'cuadro', ref: x.id }, 'revisor');
    if (mismo.origen !== 'segunda_pasada' && !mismo.revisar.some((m) => m.startsWith(SE_VE))) {
      const visto = `${SE_VE}: ${c.titulo.toLowerCase()}, minuto ${minutoSegundo(primero.ms)}`;
      marcarParaRevisar(p, mismo.id, [visto], 'revisor');
    }
    return;
  }

  const h = anotarHallazgo(
    p,
    v.inspeccion,
    {
      ...propio,
      recinto: elemento.recinto,
      titulo: c.titulo,
      descripcion: c.descripcion,
      justificacion: c.fundamento,
      severidad: c.severidad,
      lugar: null,
      ms: primero.ms,
    },
    { origen: 'segunda_pasada', estado: 'por_confirmar', quien: 'revisor' },
  );
  respaldarConLaVisita(p, h, primero.id, 'revisor');
  for (const x of cuadros) respaldar(p, h.id, { tipo: 'cuadro', ref: x.id }, 'revisor');
  const motivos: string[] = [];
  if (punto?.estado === 'conforme') motivos.push('En la visita este punto se marcó conforme');
  if (primero.recinto && primero.recinto !== elemento.recinto) {
    const nombre = (r: string) => v.planta.recintos.find((x) => x.id === r)?.nombre ?? r;
    motivos.push(
      `El cuadro se tomó en ${nombre(primero.recinto)} y el hallazgo quedó en ${nombre(elemento.recinto)}`,
    );
  }
  marcarParaRevisar(p, h.id, motivos, 'revisor');
  proponerCampos(
    p,
    { hallazgo: h.id },
    decision,
    { hallazgo: 'sí', elemento: c.elemento, partida: c.partida, severidad: c.severidad },
    'revisor',
  );
}

const PESO = { alta: 2, media: 1, baja: 0 };

function resumir({ candidatos }: { candidatos: Candidato[] }) {
  if (candidatos.length === 0) return { conclusion: 'No vio nada nuevo en este tramo.' };
  const cuantas = candidatos.length === 1 ? 'una posible falla' : `${candidatos.length} posibles fallas`;
  return {
    conclusion: `Vio ${cuantas}: ${candidatos.map((c) => c.titulo).join('; ')}.`,
    fundamento: candidatos.map((c) => c.fundamento).join(' '),
    confianza: candidatos.map((c) => c.confianza).sort((a, b) => PESO[a] - PESO[b])[0]!,
  };
}

/** El Revisor mira el video completo, por tramos, y propone lo que nadie registró. */
export async function segundaPasada(t: Trabajo): Promise<void> {
  const { almacen } = t.p;
  if (!t.avance.tramos) {
    const propios = { inspeccion: t.id };
    const muestra = muestrearCuadros(almacen.buscar('cuadros', propios), almacen.buscar('turnos', propios));
    t.anotar({ tramos: enLotes(muestra.map((c) => c.id), POR_TRAMO) });
  }
  const tramos = t.avance.tramos!;
  const faltan = tramos.map((_, n) => n).filter((n) => !t.avance.revisados.includes(n));
  const forma = formaCandidatos(t.visita);
  await deAPocos(faltan, async (n) => {
    const cual = `tramo ${n + 1} de ${tramos.length}`;
    const r = await t.pedir(REVISOR, {
      paso: `segunda pasada, ${cual}`,
      marco: marcoDe(t.visita),
      bloques: async () => [
        ...yaRegistrado(t),
        { texto: `EL RECORRIDO, ${cual.toUpperCase()}` },
        ...(await recorridoDe(t, tramos[n]!.map((id) => almacen.exigir('cuadros', id)))),
        { texto: 'Entrega las fallas visibles de este tramo que nadie registró, o la lista vacía.' },
      ],
      forma,
      resumir,
    });
    if (!r) return;
    almacen.transaccion(() => {
      for (const c of r.datos.candidatos) anotarCandidato(t, c, r.decision);
      t.anotar({ revisados: [...t.avance.revisados, n] });
    });
  });
}
