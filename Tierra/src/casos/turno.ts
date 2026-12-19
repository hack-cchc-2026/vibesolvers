import type { Accion, Cuadro, Inspeccion, LlamadaHerramienta, Turno } from '../dominio/tipos.ts';
import type { Previo } from '../agentes/arnes.ts';
import type { Bloque } from '../agentes/fuentes.ts';
import { type ContextoGuia, estadoDe, guiaPara, marcoDe } from '../agentes/guia.ts';
import { filtroDeHabla } from '../agentes/habla.ts';
import type { Almacen } from '../almacen/almacen.ts';
import { convieneMirar } from '../dominio/muestreo.ts';
import { recintoNombrado } from '../dominio/plan.ts';
import { avisarFallo } from './avisos.ts';
import { fuenteCaptura, fuenteCuadro, fuenteTurno, verImagen } from './citables.ts';
import { respaldoOriginal } from './coordinacion/respaldo.ts';
import type { Puertos } from './puertos.ts';
import { enCurso, indicacionEn, msDeSesion, type Visita, visitaDe } from './visita.ts';

/**
 * Un turno de la conversación: llega lo que dijo el inspector, sale lo que contesta el Guía. Es el
 * mismo camino para el servicio de voz, la voz del navegador, el texto y la repetición de una visita.
 */

export interface Dicho {
  texto: string;
  /** Segundo de la sesión en que lo dijo, si quien manda el turno lo sabe. */
  ms?: number;
  conversacion: string | null;
  /** Si llega dos veces, la segunda repite la misma respuesta en vez de hacer todo de nuevo. */
  clave: string;
}

export interface Contestado {
  texto: string;
  turno: string;
  /** Punto de FALTA.md, si el agente no puede trabajar. */
  falta: string | null;
  /** Si el agente falló, para que la pantalla ofrezca marcar a mano. */
  fallo: boolean;
}

const REPITE = 'Se me cortó, repite por favor.';
const A_MANO = 'No logro responder. Marca este punto en la pantalla y seguimos.';
const SIN_AGENTE = 'El agente no está disponible. Sigue con la lista de la pantalla.';

/** Un cuadro más viejo que esto ya no muestra lo que la persona está mostrando. */
const VIGENCIA_CUADRO = 15_000;

/** Cuánta conversación se le recuerda. La ventana avanza de a tramos, para no perder la caché en cada turno. */
const VENTANA = 80;
const SALTO = 40;

// ─── De a un turno por visita

const filas = new WeakMap<Almacen, Map<string, Promise<unknown>>>();

async function enFila<R>(almacen: Almacen, visita: string, f: () => Promise<R>): Promise<R> {
  const deEste = filas.get(almacen) ?? new Map<string, Promise<unknown>>();
  filas.set(almacen, deEste);
  const anterior = deEste.get(visita) ?? Promise.resolve();
  const propio = anterior.then(f, f);
  const cola = propio.catch(() => {});
  deEste.set(visita, cola);
  try {
    return await propio;
  } finally {
    if (deEste.get(visita) === cola) deEste.delete(visita);
  }
}

// ─── La conversación, como la lee el modelo

const bloqueDeAccion = (a: Accion): Bloque =>
  a.fuente ? { fuente: a.fuente, texto: a.resumen } : { texto: `(En la pantalla: ${a.resumen})` };

/** Las imágenes no se quedan en el historial: después de usarlas queda su referencia. */
function previosDe(p: Puertos, inspeccion: string): Previo[] {
  const { almacen } = p;
  const turnos = almacen.buscar('turnos', { inspeccion });
  const desde = turnos.length > VENTANA ? Math.ceil((turnos.length - VENTANA) / SALTO) * SALTO : 0;
  return turnos.slice(desde).map((t) => {
    if (t.quien === 'agente') {
      const herramientas: LlamadaHerramienta[] =
        (t.decision && almacen.leer('decisiones', t.decision)?.herramientas) || [];
      return { id: t.id, quien: 'agente', bloques: [{ texto: t.texto }], herramientas };
    }
    return {
      id: t.id,
      quien: 'persona',
      bloques: [
        ...t.acciones.map((id) => bloqueDeAccion(almacen.exigir('acciones', id))),
        ...t.cuadros.map((id) => ({
          fuente: fuenteCuadro(almacen.exigir('cuadros', id)),
          texto: '(ya visto)',
        })),
        { fuente: fuenteTurno(t), texto: t.texto },
      ],
    };
  });
}

/** Lo que hizo en la pantalla y todavía no se le cuenta al agente. */
function accionesNuevas(p: Puertos, inspeccion: string): Accion[] {
  const contadas = new Set(p.almacen.buscar('turnos', { inspeccion }).flatMap((t) => t.acciones));
  return p.almacen.buscar('acciones', { inspeccion }).filter((a) => !contadas.has(a.id));
}

/** Lo que muestra la cámara. Si se comprueba una reparación, antes va cómo estaba, para compararlas. */
async function ver(p: Puertos, inspeccion: string, cuadro: Cuadro): Promise<Bloque[]> {
  const ahora = verImagen(p, fuenteCuadro(cuadro), cuadro.clave);
  const { puntoActual } = p.almacen.exigir('inspecciones', inspeccion);
  const reparacion = puntoActual && p.almacen.exigir('plan', puntoActual).reparacion;
  const [foto] = reparacion ? respaldoOriginal(p, reparacion).fotos : [];
  if (!foto) return [await ahora];
  const fuente = foto.de === 'captura' ? fuenteCaptura(foto.fila) : fuenteCuadro(foto.fila);
  return [
    { texto: `Así estaba ${reparacion}:` },
    await verImagen(p, fuente, foto.fila.clave),
    { texto: 'Así se ve ahora:' },
    await ahora,
  ];
}

function ultimoCuadro(p: Puertos, inspeccion: string, ms: number): Cuadro | null {
  const cuadro = p.almacen.uno('cuadros', { inspeccion }, { orden: 'ms', descendente: true });
  return cuadro && ms - cuadro.ms <= VIGENCIA_CUADRO ? cuadro : null;
}

/** Si vale la pena mandarle el cuadro junto con lo que dijo la persona. */
function convieneVer(p: Puertos, v: Visita, texto: string, cuadro: Cuadro): boolean {
  const { id: inspeccion, puntoActual } = v.inspeccion;
  const visto = p.almacen.buscar('turnos', { inspeccion }).some((t) => t.cuadros.includes(cuadro.id));
  if (visto) return false;
  // Si está respondiendo «sí» o «no» a un hallazgo, no está mostrando el punto.
  const responde = p.almacen.uno('hallazgos', { inspeccion, estado: 'propuesto' }) !== null;
  const punto = responde ? undefined : v.plan.find((x) => x.id === puntoActual);
  return convieneMirar(texto, punto ? indicacionEn(v, punto) : null);
}

// ─── El turno

function anotarTurno(
  p: Puertos,
  i: Inspeccion,
  t: Pick<Turno, 'quien' | 'texto' | 'conversacion' | 'clave'> & Partial<Turno>,
): Turno {
  return p.almacen.guardar(
    'turnos',
    {
      id: p.almacen.siguienteId('TUR', 6),
      inspeccion: i.id,
      ms: msDeSesion(p, i),
      cuando: p.almacen.ahora().toISOString(),
      decision: null,
      cuadros: [],
      acciones: [],
      ...t,
    },
    t.quien === 'agente' ? 'guia' : i.inspector.nombre,
    'hablar',
  );
}

/** Si el turno anterior del agente también falló. */
function veniaFallando(p: Puertos, inspeccion: string): boolean {
  const ultimo = p.almacen.buscar('turnos', { inspeccion }).findLast((t) => t.quien === 'agente');
  const decision = ultimo?.decision && p.almacen.leer('decisiones', ultimo.decision);
  return Boolean(decision && decision.fin !== 'ok');
}

export function contestar(
  p: Puertos,
  inspeccion: string,
  dicho: Dicho,
  quien: string,
  alDecir: (trozo: string) => void,
): Promise<Contestado> {
  return enFila(p.almacen, inspeccion, async () => {
    const ya = p.almacen.uno('turnos', { inspeccion, clave: dicho.clave, quien: 'agente' });
    if (ya) {
      alDecir(ya.texto);
      return { texto: ya.texto, turno: ya.id, falta: null, fallo: false };
    }
    const i = enCurso(p, inspeccion);
    const texto = dicho.texto.trim();
    // La aplicación avisa lo suyo entre paréntesis; una transcripción de voz nunca viene así.
    const esAviso = /^\([^()]*\)$/.test(texto);
    const ms = Math.min(dicho.ms ?? Number.POSITIVE_INFINITY, msDeSesion(p, i));
    const { conversacion, clave } = dicho;
    const previos = previosDe(p, inspeccion);
    const acciones = accionesNuevas(p, inspeccion);

    const v = visitaDe(p, inspeccion);
    const cuadro = ultimoCuadro(p, inspeccion, ms);
    const mira = cuadro !== null && !esAviso && convieneVer(p, v, texto, cuadro);
    const turno = anotarTurno(p, i, {
      quien: esAviso ? 'sistema' : 'inspector',
      texto,
      ms,
      conversacion,
      clave,
      acciones: acciones.map((a) => a.id),
      cuadros: mira ? [cuadro.id] : [],
    });

    if (p.arnes.falta) {
      const { message: error, falta } = p.arnes.falta;
      avisarFallo(p, { error, falta }, '', {});
      alDecir(SIN_AGENTE);
      const dijo = anotarTurno(p, i, { quien: 'agente', texto: SIN_AGENTE, conversacion, clave });
      return { texto: SIN_AGENTE, turno: dijo.id, falta, fallo: true };
    }

    const contexto: ContextoGuia = {
      p,
      inspeccion,
      ms,
      inspector: quien,
      hablaPersona: !esAviso,
      cuadro,
      ver: (cual) => ver(p, inspeccion, cual),
    };
    const nombrado = esAviso ? null : recintoNombrado(texto, v.planta);
    const habla = filtroDeHabla(alDecir);
    const r = await p.arnes.correr(guiaPara(i), {
      paso: 'turno',
      caso: { unidad: i.unidad, inspeccion },
      marco: marcoDe(v),
      previos,
      bloques: [
        ...acciones.map(bloqueDeAccion),
        ...(mira ? await ver(p, inspeccion, cuadro) : []),
        { fuente: fuenteTurno(turno), texto },
      ],
      estado: `${estadoDe(contexto)}${nombrado ? `\nEl recinto que nombró la persona es ${nombrado}.` : ''}`,
      contexto,
      alDecir: habla.recibir,
    });
    let dijo = habla.terminar();
    const fallo = r.fin !== 'ok';
    if (fallo) {
      const segundo = veniaFallando(p, inspeccion);
      if (segundo || r.falta) {
        avisarFallo(p, r, 'El agente no pudo responder durante una visita', { inspeccion });
      }
      if (!dijo) {
        dijo = r.falta ? SIN_AGENTE : segundo ? A_MANO : REPITE;
        alDecir(dijo);
      }
    }
    const respuesta = anotarTurno(p, i, {
      quien: 'agente',
      texto: dijo,
      conversacion,
      clave,
      decision: r.decision.id,
    });
    return { texto: dijo, turno: respuesta.id, falta: r.falta, fallo };
  });
}
