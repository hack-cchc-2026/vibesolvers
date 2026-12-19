import { comoQueda, COORDINADOR, type ContextoCoordinador } from '../../agentes/coordinador.ts';
import type { Bloque } from '../../agentes/fuentes.ts';
import { cancelar, INTENTOS } from '../../almacen/tareas.ts';
import { sinContestar } from '../../dominio/mensajes.ts';
import { diaDe, diaEnPalabras, esHabil, sumarDias } from '../../dominio/tiempo.ts';
import type { Mensaje, Tarea } from '../../dominio/tipos.ts';
import { avisar, avisarFallo, resolverAvisosDe } from '../avisos.ts';
import type { Puertos } from '../puertos.ts';
import { bloqueAdjunto, esImagen, traerAdjuntos } from './adjuntos.ts';
import { nombrarPuntos } from './cartas.ts';
import { type CasoEnvio, casoDe } from './caso.ts';
import { bloqueMensaje, bloquesDelCaso, bloquesDeRespaldo, conversacion } from './contexto.ts';
import { ponerAlDia } from './respuestas.ts';

/** Leer lo que contestó una contraparte: anotar qué respondió por cada punto y contestarle. */

const DIAS = 28;

/** Los días que vienen, para que el agente no tenga que sacar cuentas con el calendario. */
function calendario(hoy: string): string {
  return Array.from({ length: DIAS }, (_, i) => {
    const dia = sumarDias(hoy, i);
    return `${dia} es ${diaEnPalabras(dia)}${i === 0 ? ' (hoy)' : ''}${esHabil(dia) ? '' : ', no es hábil'}`;
  }).join('\n');
}

function estadoPara(p: Puertos, caso: CasoEnvio): string {
  const { envio, contraparte, puntos } = caso;
  const hoy = diaDe(p.almacen.ahora());
  const { propuesta } = envio;
  const esperan = puntos.filter((x) => propuesta?.hallazgos.includes(x.hallazgo.id));
  const otras = p.almacen
    .buscar('envios', { contraparte: contraparte.id })
    .filter((e) => e.id !== envio.id && e.unidad !== envio.unidad && e.estado !== 'completo')
    .map((e) => p.almacen.exigir('unidades', e.unidad).nombre);
  return [
    comoQueda(p, envio.id),
    propuesta && `Le propusimos ir el ${diaEnPalabras(propuesta.fecha)} por ${nombrarPuntos(esperan)} y falta que conteste.`,
    envio.aclaraciones > 0 && 'Ya se le pidió aclarar una vez.',
    otras.length > 0 &&
      `También le pedimos reparaciones en ${[...new Set(otras)].join(' y ')}: si el mensaje es por esa vivienda, usa escalar.`,
    `Hoy es ${diaEnPalabras(hoy)}. Días que vienen:\n${calendario(hoy)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Con fotos nuevas hay que tener al lado las originales. Con muchos puntos, las pide el agente. */
const COMPARAR = 4;

async function bloquesPara(p: Puertos, caso: CasoEnvio, mensajes: Mensaje[]): Promise<Bloque[]> {
  const empresa = caso.contraparte.nombre;
  const nuevos: Bloque[] = [];
  for (const m of mensajes) {
    nuevos.push(bloqueMensaje(m, empresa));
    for (let i = 0; i < m.adjuntos.length; i++) nuevos.push(await bloqueAdjunto(p, m, i));
  }
  const conFotos = mensajes.some((m) => m.adjuntos.some((a) => a.clave && esImagen(a.tipo)));
  const abiertos = caso.puntos.filter((x) => ['enviado', 'comprometido'].includes(x.hallazgo.estado));
  const originales =
    conFotos && abiertos.length <= COMPARAR
      ? (await Promise.all(abiertos.map((x) => bloquesDeRespaldo(p, x)))).flat()
      : [];
  return [
    ...bloquesDelCaso(caso, caso.puntos),
    ...originales,
    ...conversacion(p, caso, mensajes.map((m) => m.id)),
    { texto: 'LO QUE ACABA DE LLEGAR' },
    ...nuevos,
  ];
}

/** Quedan leídos, con lo que el agente entendió, o esperando a una persona. */
function dejar(
  p: Puertos,
  mensajes: Mensaje[],
  como: { estado: 'leido' | 'ambiguo'; entendido: string; decision: string | null },
): void {
  for (const { id } of mensajes) p.almacen.cambiar('mensajes', id, como, 'coordinador', 'leer');
}

/** No hay certeza: lo resuelve una persona, con el mensaje original a la vista. */
export function pasarAPersona(
  p: Puertos,
  envio: string,
  mensajes: Mensaje[],
  motivo: string,
  decision: string | null = null,
): void {
  const { almacen } = p;
  almacen.transaccion(() => {
    const { unidad, contraparte } = casoDe(p, envio);
    dejar(p, mensajes, { estado: 'ambiguo', entendido: motivo, decision });
    const actual = almacen.exigir('envios', envio);
    almacen.guardar('envios', { ...actual, estado: 'respondido', insistencias: 0 }, 'coordinador', 'recibir');
    // Mientras lo ve una persona, no se le insiste a alguien que ya contestó.
    cancelar(almacen, 'insistir', envio);
    resolverAvisosDe(p, { unidad: unidad.id, envio }, ['sin_respuesta'], 'sistema', 'Respondió');
    avisar(p, {
      tipo: 'ambiguo',
      titulo: `Hay que leer la respuesta de ${contraparte.nombre} por ${unidad.nombre}`,
      detalle: motivo,
      caso: { unidad: unidad.id, envio, mensaje: mensajes.at(-1)!.id },
    });
  });
}

export async function leer(p: Puertos, envio: string, tarea: Pick<Tarea, 'intentos'>): Promise<void> {
  const { almacen } = p;
  const llegados = almacen.buscar('mensajes', { envio, estado: 'por_leer' }, { orden: 'id' });
  if (llegados.length === 0) return;
  const ultimo = tarea.intentos >= INTENTOS;
  const mensajes: Mensaje[] = [];
  for (const m of llegados) mensajes.push(await traerAdjuntos(p, m, ultimo));
  if (p.arnes.falta) {
    const { message, falta } = p.arnes.falta;
    avisarFallo(p, { error: message, falta }, '', {});
    return pasarAPersona(p, envio, mensajes, 'El agente no está disponible. Léela y anota qué respondió');
  }

  const caso = casoDe(p, envio);
  const hecho: ContextoCoordinador['hecho'] = {
    anotados: new Set(),
    escribio: null,
    escalo: null,
    sinNovedad: false,
  };
  const r = await p.arnes.correr(COORDINADOR, {
    paso: 'leer la respuesta',
    caso: { unidad: caso.unidad.id, envio, mensaje: mensajes.at(-1)!.id },
    bloques: await bloquesPara(p, caso, mensajes),
    estado: estadoPara(p, caso),
    contexto: { p, envio, mensajes, hecho, verPunto: (x) => bloquesDeRespaldo(p, x) },
  });
  const { id: decision, conclusion } = r.decision;
  const hizoAlgo = hecho.anotados.size > 0 || hecho.escribio !== null;

  if (r.fin !== 'ok' && !hizoAlgo) {
    if (r.falta) {
      avisarFallo(p, r, '', {});
      return pasarAPersona(p, envio, mensajes, 'El agente no está disponible. Léela y anota qué respondió', decision);
    }
    throw new Error(r.error ?? 'El agente no terminó de leer la respuesta');
  }
  if (hecho.escalo || (!hizoAlgo && !hecho.sinNovedad)) {
    return pasarAPersona(p, envio, mensajes, hecho.escalo ?? 'El agente no supo qué hacer con este mensaje', decision);
  }
  almacen.transaccion(() => {
    dejar(p, mensajes, { estado: 'leido', entendido: conclusion, decision });
    // Se entendió: si más adelante hay otra duda, se le puede volver a preguntar.
    if (hecho.escribio !== 'aclarar') almacen.cambiar('envios', envio, { aclaraciones: 0 }, 'coordinador', 'entender');
    ponerAlDia(p, envio, 'coordinador');
    if (!hecho.escribio && !hecho.sinNovedad) {
      const { contraparte, unidad, puntos } = casoDe(p, envio);
      const faltan = puntos.filter(sinContestar);
      avisar(p, {
        tipo: 'agente_fallo',
        titulo: `El agente anotó la respuesta de ${contraparte.nombre}, pero no le contestó`,
        detalle: r.error ?? (faltan.length > 0 ? `Falta saber qué día va por ${nombrarPuntos(faltan)}` : conclusion),
        caso: { unidad: unidad.id, envio },
      });
    }
  });
}

/** Se agotaron los intentos de leerla. */
export function leerAMano(p: Puertos, envio: string, error: string): void {
  const mensajes = p.almacen.buscar('mensajes', { envio, estado: 'por_leer' }, { orden: 'id' });
  if (mensajes.length > 0) pasarAPersona(p, envio, mensajes, `El agente no pudo leerla: ${error}`);
}

