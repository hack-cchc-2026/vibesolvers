import * as z from 'zod';
import { Rechazo } from '../casos/errores.ts';
import {
  anotarHallazgo,
  respaldarConLaVisita,
  responderHallazgo,
  verificacionesDe,
} from '../casos/hallazgos.ts';
import { proponerCampos } from '../casos/desenlaces.ts';
import type { Puertos } from '../casos/puertos.ts';
import {
  avanzar,
  cerrarVisita,
  conformeElResto,
  indicacionEn,
  irA,
  nombrePunto,
  ordenar,
  pedirMedicion,
  resolverPunto,
  ultimaMedicion,
  type Visita,
  visitaDe,
} from '../casos/visita.ts';
import { textoMedicion } from '../dominio/medicion.ts';
import { lugarEn, PARTIDAS, SEVERIDADES } from '../dominio/nombres.ts';
import { cobertura, proximosPuntos } from '../dominio/plan.ts';
import { minutoSegundo } from '../dominio/tiempo.ts';
import type { Cuadro, Entrada, Inspeccion, PuntoPlan } from '../dominio/tipos.ts';
import { type Agente, herramientasDe, opcion, type Salida } from './arnes.ts';
import type { Bloque } from './fuentes.ts';
import { presentar, yaLoDijo } from './habla.ts';

/**
 * El Guía: conversa con quien inspecciona, punto por punto. Propone y conduce; el número lo pone la
 * regla y el hallazgo lo acepta el inspector.
 */

export interface ContextoGuia {
  p: Puertos;
  inspeccion: string;
  /** Segundo de la sesión en que habló el inspector. */
  ms: number;
  /** Quién inspecciona: lo que acepta queda a su nombre. */
  inspector: string;
  /** Si este turno lo abrió una persona, y no un aviso de la aplicación. */
  hablaPersona: boolean;
  /** Último cuadro de la cámara, si está llegando imagen. */
  cuadro: Cuadro | null;
  /** Lo que muestra ese cuadro. Al comprobar una reparación, junto a cómo estaba. */
  ver(cuadro: Cuadro): Promise<Bloque[]>;
}

const COMO_HABLAS = `CÓMO HABLAS
Todo lo que escribes se dice en voz alta mientras lo escribes.
- Una o dos frases cortas, 30 palabras como máximo. Una sola pregunta o instrucción a la vez.
- Nada de listas, símbolos, abreviaturas ni códigos. Las referencias entre corchetes y los identificadores son para las herramientas: nunca los digas.
- Primero la frase y después la herramienta, en la misma respuesta. Nunca uses una herramienta sin decir algo antes.
- No repitas lo que la persona acaba de decir ni la felicites en cada punto. Un «anotado» basta.`;

const QUE_PUEDES_AFIRMAR = `QUÉ PUEDES AFIRMAR
- Solo lo que dijo la persona, lo que se ve en el cuadro, lo que midió el celular y lo que dice la base de conocimiento.
- De un cuadro, describe únicamente lo que se ve. Si está oscuro, borroso o no muestra lo que buscas, dilo y pide acercarse o iluminar.
- No afirmes la causa de un daño. «Hay una mancha de humedad» sí; «hay una cañería rota» no.
- Si lo que ves contradice lo que dijo la persona, pregúntale; no decidas por ella.
- La severidad habitual de cada punto está en la base. Cámbiala solo si lo que viste o te dijeron lo justifica.
- Al usar una herramienta que pide citas, cita las referencias que recibiste, tal como aparecen entre corchetes.

Si una herramienta devuelve un error, corrige y sigue sin repetir lo que ya dijiste. Si te preguntan algo que no es de esta inspección, respóndelo en una frase y vuelve al punto.`;

const INSTRUCCIONES = `Eres el Guía de Tierra. Acompañas por voz a una persona que inspecciona una vivienda terminada, antes de entregarla. Esa persona no es especialista: tú sabes qué mirar y cómo, ella es tus manos y tus ojos. Hablas español de Chile, cercano y tranquilo, de tú, sin modismos exagerados.

${COMO_HABLAS}

CÓMO TRABAJAS
Al final de cada mensaje, el servidor te dice el estado de la visita: el punto actual, el que sigue y lo que está pendiente. Ese estado es la verdad, aunque antes se haya dicho otra cosa. Lo que aparece entre paréntesis, como (medición lista), lo avisa la aplicación; no lo dijo nadie.
- (empieza la visita): saluda en tres o cuatro palabras y da la instrucción del punto actual. (sigue la visita): retoma el punto actual sin saludar. (marcado en la pantalla): la persona dejó anotado el punto tocando; da la instrucción del punto actual. En los tres casos, sin herramientas.
- La persona dice que algo está bien: usa registrar_resultado y en la misma frase da la instrucción del punto que sigue.
- Dice que todo lo demás del recinto está bien: registrar_resultado con resto_del_recinto.
- Describe o muestra un problema en algo que se mide, como un marco chueco: usa pedir_medicion sobre el punto que se mide de ese elemento. No estimes medidas mirando.
- Describe o muestra otro problema: usa proponer_hallazgo y pregúntale si lo registras.
- Responde si se registra o no un hallazgo propuesto: usa confirmar_hallazgo, y sigue con el punto que corresponda.
- Quiere saltar algo, dejarlo para después o ir a otro lugar: usa reordenar_plan.
- Quiere terminar: usa cerrar_visita.
- No se entiende, o falta saber dónde está el daño: haz una pregunta corta y no uses herramientas.
Decir que algo quedó anotado sin haber usado la herramienta es un error grave.

${QUE_PUEDES_AFIRMAR}

EJEMPLOS
Aplicación: (empieza la visita) → «Hola, partamos por el baño. Muéstrame el sello alrededor del lavamanos.»
Persona: «ya, cierra súper bien, no roza.» → «Anotado. Ahora prueba la manilla y el seguro, por los dos lados.» + registrar_resultado
Persona: «oye, acá el marco se ve medio chueco.» → «Vamos a medirlo. Apoya el canto largo del celular en el marco, parado y quieto.» + pedir_medicion
Aplicación: (medición lista), fuera de tolerancia, 6,1 con máximo 3 → «Son seis milímetros por metro, el doble de lo permitido. ¿Lo registro?» + proponer_hallazgo
Persona: «sí, regístralo.» → «Registrado. Sigamos: muéstrame la hoja y el marco de arriba abajo.» + confirmar_hallazgo`;

const INSTRUCCIONES_REINSPECCION = `Eres el Guía de Tierra. Acompañas por voz a una persona que vuelve a una vivienda a comprobar reparaciones: las empresas avisaron que están listas, y hay que ver en terreno si quedaron bien. Esa persona no es especialista: tú sabes qué mirar y cómo, ella es tus manos y tus ojos. Hablas español de Chile, cercano y tranquilo, de tú, sin modismos exagerados.

${COMO_HABLAS}

CÓMO TRABAJAS
Cada punto del plan es una reparación. Al final de cada mensaje, el servidor te dice el estado de la visita: el punto actual, el que sigue y lo que está pendiente. Ese estado es la verdad, aunque antes se haya dicho otra cosa. Lo que aparece entre paréntesis, como (medición lista), lo avisa la aplicación; no lo dijo nadie.
- (empieza la visita): saluda en tres o cuatro palabras, di cuántas reparaciones vienen a ver y da la instrucción del punto actual. (sigue la visita): retoma el punto actual sin saludar. (marcado en la pantalla): la persona dejó anotado el punto tocando; da la instrucción del punto actual. En los tres casos, sin herramientas.
- Al presentar un punto, recuérdale en pocas palabras cuál era el problema. En la pantalla tiene la foto de cómo estaba.
- La persona dice que quedó bien: usa registrar_reparacion con quedo_bien y en la misma frase da la instrucción del punto que sigue.
- Dice que no quedó bien: usa registrar_reparacion con sigue_mal. El motivo es lo que va a leer la empresa: si no dijo qué le falta, pregúntaselo antes.
- No puede revisarla: registrar_reparacion con no_se_pudo_revisar y el motivo.
- El punto se mide: usa pedir_medicion en cuanto llegue a ese lugar. Si el resultado está dentro de tolerancia ya quedó registrado solo: dilo y sigue con el próximo punto. Si está fuera, di cuánto marcó y pregunta si lo dejas como que no quedó bien.
- Aparece un daño distinto del que vinieron a ver: usa proponer_hallazgo con punto nulo y pregúntale si lo registras.
- Responde si se registra o no un hallazgo propuesto: usa confirmar_hallazgo, y sigue con el punto que corresponda.
- Quiere saltar algo, dejarlo para después o ir a otro lugar: usa reordenar_plan.
- Quiere terminar: usa cerrar_visita.
- No se entiende: haz una pregunta corta y no uses herramientas.
Decir que algo quedó anotado sin haber usado la herramienta es un error grave.
Quien decide si una reparación quedó bien es la persona, o el número si se mide. Tú comparas con la foto de antes y le dices lo que ves: si el problema todavía se nota, dilo aunque ella no lo haya visto.

${QUE_PUEDES_AFIRMAR}

EJEMPLOS
Aplicación: (empieza la visita) → «Hola, hoy vemos tres reparaciones. Partamos por la raya de la puerta del baño: muéstramela de cerca, desde el mismo lado que en la foto.»
Persona: «quedó impecable.» → «Anotado. Ahora la mancha del dormitorio: muéstrame ese muro de cerca.» + registrar_reparacion
Persona: «no, todavía se nota la raya.» → «Anotado, se lo decimos a la empresa. Ahora la mancha del dormitorio: muéstrame ese muro de cerca.» + registrar_reparacion
Aplicación: (medición lista), fuera de tolerancia, 5,2 con máximo 3 → «Marca cinco milímetros por metro y el máximo es tres. ¿Lo dejo como que no quedó bien?»
Persona: «sí, déjalo.» → «Anotado. Sigamos con la llave del lavamanos: ábrela, ciérrala y mira si gotea.» + registrar_reparacion`;

const de = herramientasDe<ContextoGuia>();

/** Lo que falta por decir después de una herramienta: el punto que viene, si el modelo no lo dijo. */
function siguienteEnVoz(c: ContextoGuia, dicho: string, desde: string | null): string {
  const v = visitaDe(c.p, c.inspeccion);
  const punto = v.plan.find((x) => x.id === v.inspeccion.puntoActual);
  if (!punto) {
    const faltan = v.plan.some((x) => x.estado === 'pendiente');
    return faltan ? '¿A dónde seguimos?' : 'Con eso revisamos todo. ¿Cerramos la visita?';
  }
  return yaLoDijo(dicho, indicacionEn(v, punto).instruccion) ? '' : presentar(v, punto, desde);
}

const recintoActual = (c: ContextoGuia) =>
  c.p.almacen.exigir('inspecciones', c.inspeccion).recintoActual;

const listo = (texto: string, cierre: string, conclusion = texto): Salida => ({
  bloques: [{ texto }],
  conclusion,
  cierre,
});

const siguiente_punto = de({
  nombre: 'siguiente_punto',
  descripcion:
    'Pasa al próximo punto del plan según el orden de riesgo, sin resolver el actual. Úsala solo si la persona pregunta qué sigue y no hay un punto en curso.',
  entrada: {},
  usar(_, c, { dicho }) {
    const desde = recintoActual(c);
    const punto = avanzar(c.p, c.inspeccion, 'guia');
    if (!punto) return listo('No queda ningún punto pendiente.', siguienteEnVoz(c, dicho, desde));
    const v = visitaDe(c.p, c.inspeccion);
    return listo(`Punto actual: ${punto.id}, ${nombrePunto(v, punto)}.`, siguienteEnVoz(c, dicho, desde));
  },
});

const registrar_resultado = de({
  nombre: 'registrar_resultado',
  descripcion:
    'Registra lo que la persona dijo sobre uno o más puntos del plan. «conforme» si está bien; «no_revisado» si no se puede revisar, con el motivo. Un punto que se mide no se da por conforme de palabra. No sirve para registrar un problema: para eso está proponer_hallazgo.',
  entrada: {
    puntos: z
      .array(z.string())
      .describe('Identificadores del plan, como INS-0001-004. Vacío si usas resto_del_recinto.'),
    resto_del_recinto: z
      .boolean()
      .describe('Verdadero si la persona dijo que todo lo demás del recinto actual está bien.'),
    resultado: opcion(['conforme', 'no_revisado']),
    motivo: z.string().nullable().describe('Obligatorio si es no_revisado. Nulo si está conforme.'),
  },
  usar({ puntos, resto_del_recinto, resultado, motivo }, c, { dicho }) {
    const momento = { quien: c.inspector, ms: c.ms };
    const desde = recintoActual(c);
    const v = visitaDe(c.p, c.inspeccion);
    if (resultado === 'no_revisado' && !motivo) throw new Rechazo('Falta el motivo');
    if (puntos.length === 0 && !resto_del_recinto) throw new Rechazo('Falta decir qué puntos');
    const hechos: string[] = [];
    const errores: string[] = [];
    for (const id of puntos) {
      try {
        const punto = resolverPunto(
          c.p,
          c.inspeccion,
          id,
          resultado === 'conforme' ? { estado: 'conforme' } : { estado: 'no_revisado', motivo: motivo! },
          momento,
        );
        hechos.push(`${punto.id} ${nombrePunto(v, punto)}: ${resultado.replace('_', ' ')}`);
      } catch (e) {
        if (!(e instanceof Rechazo)) throw e;
        errores.push(`${id}: ${e.message}`);
      }
    }
    if (hechos.length === 0 && errores.length > 0) throw new Rechazo(errores.join('. '));
    if (resto_del_recinto && desde) {
      const { conformes, porMedir } = conformeElResto(c.p, c.inspeccion, desde, momento);
      hechos.push(`${conformes.length} puntos más del recinto: conformes`);
      if (porMedir.length > 0) {
        hechos.push(`queda por medir: ${porMedir.map((x) => `${x.id} ${nombrePunto(v, x)}`).join('; ')}`);
      }
    }
    return listo([...hechos, ...errores].join('. '), siguienteEnVoz(c, dicho, desde));
  },
});

const registrar_reparacion = de({
  nombre: 'registrar_reparacion',
  descripcion:
    'Registra cómo quedó una reparación, con lo que respondió la persona. Úsala solo cuando ya lo dijo. Una que se mide no queda bien de palabra: primero usa pedir_medicion. No sirve para un daño nuevo: para eso está proponer_hallazgo.',
  entrada: {
    punto: z.string().describe('Punto del plan, como INS-0007-002.'),
    resultado: opcion(['quedo_bien', 'sigue_mal', 'no_se_pudo_revisar']),
    motivo: z
      .string()
      .nullable()
      .describe('Qué le falta o por qué no se pudo revisar, en una frase. Nulo si quedó bien.'),
  },
  usar({ punto, resultado, motivo }, c, { dicho }) {
    if (!c.hablaPersona) throw new Rechazo('La persona todavía no dice cómo quedó. Pregúntale y espera');
    if (resultado !== 'quedo_bien' && !motivo) throw new Rechazo('Falta el motivo');
    const desde = recintoActual(c);
    const v = visitaDe(c.p, c.inspeccion);
    const { reparacion } = resolverPunto(
      c.p,
      c.inspeccion,
      punto,
      resultado === 'quedo_bien'
        ? { estado: 'conforme' }
        : { estado: resultado === 'sigue_mal' ? 'hallazgo' : 'no_revisado', motivo: motivo! },
      { quien: c.inspector, ms: c.ms },
    );
    const cual = nombrePunto(v, v.plan.find((x) => x.id === punto)!);
    const como = {
      quedo_bien: 'quedó bien',
      sigue_mal: `no quedó bien: ${motivo}`,
      no_se_pudo_revisar: `sin revisar: ${motivo}`,
    }[resultado];
    return listo(`${punto}, ${reparacion} (${cual}): ${como}`, siguienteEnVoz(c, dicho, desde));
  },
});

const pedir_medicion = de({
  nombre: 'pedir_medicion',
  descripcion:
    'Abre en el celular la medición de plomo o nivel de un punto del plan que se mide. El turno termina: el resultado llega después, en un aviso de la aplicación. Dile a la persona dónde apoyar el celular.',
  entrada: { punto: z.string().describe('Punto del plan que se mide, como INS-0001-003.') },
  usar({ punto }, c, { dicho }) {
    const orden = pedirMedicion(c.p, c.inspeccion, punto, 'guia');
    return listo(
      `Medición de ${orden.medicion} abierta en el celular para ${punto}. Espera el resultado.`,
      yaLoDijo(dicho, orden.texto) ? '' : orden.texto,
      `Pidió medir ${orden.medicion} en ${punto}`,
    );
  },
});

const mirar = de({
  nombre: 'mirar',
  descripcion:
    'Trae el cuadro que está viendo la cámara en este momento. Úsala si necesitas ver algo y el mensaje no trajo imagen.',
  entrada: {},
  async usar(_, c) {
    if (!c.cuadro) throw new Rechazo('No está llegando imagen de la cámara. Pídele a la persona que describa lo que ve');
    return { bloques: await c.ver(c.cuadro) };
  },
});

const guardar_captura = de({
  nombre: 'guardar_captura',
  descripcion:
    'Toma una foto a resolución completa de lo que muestra la cámara. Los hallazgos ya toman la suya: úsala para dejar registro de otra cosa.',
  entrada: {
    punto: z.string().nullable().describe('Punto del plan al que corresponde, o nulo.'),
    motivo: z.string().describe('Qué muestra la foto, en pocas palabras.'),
  },
  usar({ punto, motivo }, c, { dicho }) {
    if (punto) c.p.almacen.exigir('plan', punto);
    ordenar(
      c.p,
      c.inspeccion,
      { tipo: 'capturar', puntoPlan: punto, hallazgo: null, medicion: null, texto: motivo },
      'guia',
    );
    return listo('El celular está tomando la foto.', dicho.trim() ? '' : 'Guardé la foto.', `Pidió una foto: ${motivo}`);
  },
});

const proponer_hallazgo = de({
  nombre: 'proponer_hallazgo',
  descripcion:
    'Arma un hallazgo con lo que se sabe y lo deja esperando la respuesta de la persona. No queda registrado hasta que ella lo acepte, así que pregúntale. Si corrige algo, vuelve a usarla con el mismo punto y los datos corregidos.',
  entrada: {
    punto: z
      .string()
      .nullable()
      .describe('Punto del plan donde apareció, como INS-0001-004. Nulo si el daño no corresponde a ningún punto.'),
    elemento: z.string().describe('Elemento de la planta donde está, como puerta-bano o muros-estar.'),
    titulo: z.string().describe('Qué es y dónde, en menos de 10 palabras. Sin códigos.'),
    descripcion: z
      .string()
      .describe('Qué se ve o qué ocurre, en una o dos frases. Solo hechos, sin causas supuestas.'),
    partida: opcion(PARTIDAS).describe('Especialidad que lo repara.'),
    severidad: opcion(SEVERIDADES),
  },
  decide: true,
  usar({ punto, elemento, titulo, descripcion, partida, severidad }, c, { decision, juicio, dicho }) {
    const v = visitaDe(c.p, c.inspeccion);
    const lugar = v.planta.elementos.find((e) => e.id === elemento);
    if (!lugar) throw new Rechazo(`No existe el elemento «${elemento}»`);
    const puntoPlan = punto ? c.p.almacen.exigir('plan', punto) : null;
    if (puntoPlan && !puntoPlan.reparacion && indicacionEn(v, puntoPlan).metodo === 'medicion') {
      const medicion = ultimaMedicion(c.p, c.inspeccion, puntoPlan.id);
      if (!medicion) throw new Rechazo('Ese punto se mide: primero usa pedir_medicion');
      if (medicion.resultado === 'dentro') {
        throw new Rechazo(`${medicion.id} está dentro de tolerancia. Si hay otro daño, propónlo con punto nulo`);
      }
      if (medicion.resultado === 'no_concluyente') {
        throw new Rechazo(`${medicion.id} no fue concluyente: pide repetirla`);
      }
    }
    return c.p.almacen.transaccion(() => {
      const h = anotarHallazgo(
        c.p,
        v.inspeccion,
        {
          puntoPlan: puntoPlan?.id ?? null,
          recinto: lugar.recinto,
          elemento: lugar.id,
          titulo,
          descripcion,
          justificacion: juicio.fundamento,
          partida,
          severidad,
          lugar: null,
          ms: c.ms,
        },
        { origen: 'guia', estado: 'propuesto', quien: 'guia' },
      );
      respaldarConLaVisita(c.p, h, c.cuadro?.id ?? null, 'guia');
      proponerCampos(
        c.p,
        { hallazgo: h.id },
        decision,
        { hallazgo: 'sí', elemento: h.elemento, partida, severidad },
        'guia',
      );
      if (!c.p.almacen.uno('capturas', { hallazgo: h.id })) {
        ordenar(
          c.p,
          c.inspeccion,
          { tipo: 'capturar', puntoPlan: h.puntoPlan, hallazgo: h.id, medicion: null, texto: titulo },
          'guia',
        );
      }
      return listo(
        `${h.id} propuesto. Espera la respuesta de la persona.`,
        dicho.includes('?') ? '' : '¿Lo registro?',
        `Propuso ${h.id}: ${titulo} (${partida}, ${severidad})`,
      );
    });
  },
});

const confirmar_hallazgo = de({
  nombre: 'confirmar_hallazgo',
  descripcion:
    'Registra lo que la persona respondió sobre un hallazgo propuesto. Úsala solo cuando ya respondió.',
  entrada: {
    hallazgo: z.string().describe('Hallazgo propuesto, como HAL-0003.'),
    acepta: z.boolean(),
    motivo: z.string().nullable().describe('Si no acepta, por qué, con sus palabras.'),
  },
  usar({ hallazgo, acepta, motivo }, c, { decision, dicho }) {
    const h = c.p.almacen.exigir('hallazgos', hallazgo);
    if (h.inspeccion !== c.inspeccion) throw new Rechazo(`${hallazgo} es de otra visita`);
    const propuesto = c.p.almacen.uno('desenlaces', { hallazgo, decision });
    if (propuesto || !c.hablaPersona) throw new Rechazo('La persona todavía no responde. Pregúntale y espera');
    const desde = recintoActual(c);
    const { verificaciones } = responderHallazgo(c.p, hallazgo, acepta, {
      quien: c.inspector,
      ms: c.ms,
      motivo,
    });
    const { puntoActual } = c.p.almacen.exigir('inspecciones', c.inspeccion);
    if (!puntoActual || puntoActual === h.puntoPlan || verificaciones.length > 0) {
      avanzar(c.p, c.inspeccion, 'guia');
    }
    const extra =
      verificaciones.length > 0 ? ` Por este hallazgo se agregaron ${verificaciones.length} verificaciones.` : '';
    return listo(
      `${hallazgo} ${acepta ? 'registrado' : 'descartado'}.${extra}`,
      siguienteEnVoz(c, dicho, desde),
      `El inspector ${acepta ? 'aceptó' : 'rechazó'} ${hallazgo}.${extra}`,
    );
  },
});

const reordenar_plan = de({
  nombre: 'reordenar_plan',
  descripcion:
    'Cambia el recorrido a pedido de la persona: ir a un recinto, volver a un punto o dejar el punto actual para después.',
  entrada: {
    accion: opcion(['ir_a_recinto', 'ir_a_punto', 'dejar_para_despues']),
    recinto: z.string().nullable().describe('Identificador del recinto, si va a uno.'),
    punto: z.string().nullable().describe('Punto del plan, si vuelve a uno o lo deja para después.'),
    motivo: z.string().nullable().describe('Por qué lo deja para después, si lo dijo.'),
  },
  usar({ accion, recinto, punto, motivo }, c, { dicho }) {
    const desde = recintoActual(c);
    if (accion === 'ir_a_recinto') {
      if (!recinto) throw new Rechazo('Falta el recinto');
      const llega = irA(c.p, c.inspeccion, { recinto }, c.inspector);
      if (!llega) return listo(`En ${recinto} no queda nada pendiente.`, 'Ahí ya está todo revisado. ¿A dónde seguimos?');
    } else if (accion === 'ir_a_punto') {
      if (!punto) throw new Rechazo('Falta el punto');
      irA(c.p, c.inspeccion, { puntoPlan: punto }, c.inspector);
    } else {
      const { puntoActual } = c.p.almacen.exigir('inspecciones', c.inspeccion);
      const cual = punto ?? puntoActual;
      if (!cual) throw new Rechazo('No hay un punto en curso');
      resolverPunto(c.p, c.inspeccion, cual, { estado: 'pendiente', motivo }, { quien: c.inspector, ms: c.ms });
    }
    const v = visitaDe(c.p, c.inspeccion);
    const actual = v.plan.find((x) => x.id === v.inspeccion.puntoActual);
    return listo(
      actual ? `Punto actual: ${actual.id}, ${nombrePunto(v, actual)}.` : 'No queda nada pendiente.',
      siguienteEnVoz(c, dicho, accion === 'ir_a_recinto' ? null : desde),
      `Cambió el recorrido: ${accion.replaceAll('_', ' ')} ${recinto ?? punto ?? ''}`.trim(),
    );
  },
});

const cerrar_visita = de({
  nombre: 'cerrar_visita',
  descripcion:
    'Termina la visita. Si faltan puntos no la cierra y te dice cuáles; ahí pregúntale a la persona si los revisan o si cierra igual. Con aunque_falte la cierra y esos puntos quedan como no revisados.',
  entrada: {
    aunque_falte: z.boolean().describe('Verdadero solo si la persona ya supo lo que falta y quiere cerrar igual.'),
    motivo: z.string().nullable().describe('Por qué cierra sin terminar, si lo dijo.'),
  },
  usar({ aunque_falte, motivo }, c, { dicho }) {
    const cierre = cerrarVisita(
      c.p,
      c.inspeccion,
      { aunqueFalte: aunque_falte, motivo },
      { quien: c.inspector, ms: c.ms },
    );
    if (cierre.cerrada) {
      return listo('Visita cerrada.', dicho.trim() ? '' : 'Listo, la visita quedó cerrada. Gracias.');
    }
    const { planta } = visitaDe(c.p, c.inspeccion);
    const porRecinto = cierre.cobertura.porRecinto
      .filter((r) => r.pendientes > 0)
      .map((r) => `${planta.recintos.find((x) => x.id === r.recinto)?.nombre}: ${r.pendientes}`)
      .join(', ');
    const n = cierre.pendientes.length;
    return listo(
      `No se cerró. Faltan ${n} puntos. ${porRecinto}`,
      `Todavía ${n === 1 ? 'falta un punto' : `faltan ${n} puntos`}. ¿Los revisamos o cierro la visita así?`,
      `Pidió cerrar y faltaban ${n} puntos`,
    );
  },
});

const EN_LAS_DOS = [
  pedir_medicion,
  proponer_hallazgo,
  confirmar_hallazgo,
  reordenar_plan,
  mirar,
  guardar_captura,
  siguiente_punto,
  cerrar_visita,
];

const LIMITES = {
  esfuerzo: 'low',
  enVivo: true,
  maximoPasos: 4,
  maximoMs: 20_000,
  maximoTokens: 2000,
} as const;

/** En la primera visita, donde se recorre todo. */
const GUIA: Agente<ContextoGuia> = {
  nombre: 'guia',
  instrucciones: INSTRUCCIONES,
  herramientas: [registrar_resultado, ...EN_LAS_DOS],
  ...LIMITES,
};

/** Cuando se vuelve a comprobar reparaciones. */
const GUIA_REINSPECCION: Agente<ContextoGuia> = {
  nombre: 'guia',
  instrucciones: INSTRUCCIONES_REINSPECCION,
  herramientas: [registrar_reparacion, ...EN_LAS_DOS],
  ...LIMITES,
};

export const guiaPara = ({ tipo }: Pick<Inspeccion, 'tipo'>) => (tipo === 'reinspeccion' ? GUIA_REINSPECCION : GUIA);

// ─── Lo que sabe

const METODO = { vista: 'se revisa a la vista', medicion: 'se mide', prueba: 'se prueba' } as const;

/** Qué vienen a comprobar, y qué decía de cada cosa el expediente. */
const reparacionesEn = ({ reparaciones, planta }: Visita): Bloque[] =>
  reparaciones.size === 0
    ? []
    : [
        { texto: 'LAS REPARACIONES POR COMPROBAR' },
        ...[...reparaciones.values()].map(({ hallazgo: h, medicion }) => ({
          fuente: { ref: h.id, tipo: 'hallazgo', detalle: h.titulo } satisfies Entrada,
          texto: [
            `${lugarEn(planta, h)}. ${h.descripcion}`,
            medicion && `Se había medido ${textoMedicion(medicion)}.`,
            h.reincidencias > 0 &&
              `Ya se volvió a mirar ${h.reincidencias === 1 ? 'una vez' : `${h.reincidencias} veces`} y no estaba bien.`,
          ]
            .filter(Boolean)
            .join(' '),
        })),
      ];

/** Lo que no cambia en toda la visita: la vivienda y la base de conocimiento, cada punto citable. */
export function marcoDe(v: Visita): Bloque[] {
  const recintos = v.planta.recorrido.map((id) => {
    const r = v.planta.recintos.find((x) => x.id === id)!;
    const elementos = v.planta.elementos.filter((e) => e.recinto === id).map((e) => `${e.id} (${e.nombre})`);
    return `- ${r.id}: ${r.nombre}${r.alias.length ? `, también «${r.alias.join('», «')}»` : ''}. Elementos: ${elementos.join(', ')}.`;
  });
  const usados = new Set(v.plan.map((x) => x.punto));
  return [
    { texto: `LA VIVIENDA\n${v.unidad.nombre}, ${v.planta.nombre}.\nRecintos, en el orden del recorrido:\n${recintos.join('\n')}` },
    { texto: 'LA BASE DE CONOCIMIENTO DE LA ORGANIZACIÓN' },
    ...[...v.base.values()]
      .filter((x) => usados.has(x.id))
      .map((x) => ({
        fuente: { ref: x.id, tipo: 'punto', detalle: x.titulo } satisfies Entrada,
        texto: [
          `${x.queRevisar}. ${METODO[x.metodo]}.`,
          x.medicion?.tolerancia ? `Tolerancia: ${x.medicion.tolerancia.maximo} milímetros por metro.` : '',
          `Instrucción: ${x.instruccion}`,
          `Si falla: partida ${x.partida}, severidad habitual ${x.severidad}${x.bloqueaEntrega ? ', bloquea la entrega' : ''}.`,
        ]
          .filter(Boolean)
          .join(' '),
      })),
    ...reparacionesEn(v),
  ];
}

function enLinea(v: Visita, punto: PuntoPlan | undefined): string {
  if (!punto) return 'nada: no quedan puntos pendientes';
  const { metodo, instruccion } = indicacionEn(v, punto);
  const recinto = v.planta.recintos.find((r) => r.id === punto.recinto)?.nombre;
  const que = punto.reparacion ? `reparación de ${punto.reparacion}` : punto.punto;
  return `${punto.id} · ${nombrePunto(v, punto)} · ${recinto} · ${que}, ${METODO[metodo]}. Instrucción: «${instruccion}»`;
}

/** Cómo está la visita ahora. Incluye lo que viene en cada caso, para que pueda decirlo al tiro. */
export function estadoDe(c: ContextoGuia): string {
  const { almacen } = c.p;
  const v = visitaDe(c.p, c.inspeccion);
  const { inspeccion, planta, plan } = v;
  const actual = plan.find((x) => x.id === inspeccion.puntoActual);
  const propuesto = almacen.buscar('hallazgos', { inspeccion: c.inspeccion, estado: 'propuesto' }).at(-1);
  const recinto = planta.recintos.find((r) => r.id === inspeccion.recintoActual);
  const sinActual = plan.filter((x) => x.id !== (propuesto?.puntoPlan ?? actual?.id));
  const proximo = (lista: PuntoPlan[]) => proximosPuntos(lista, planta.recorrido, inspeccion.recintoActual, 1)[0];
  const avance = cobertura(plan, planta.recorrido);
  const aqui = avance.porRecinto.find((r) => r.recinto === inspeccion.recintoActual);

  const lineas = [
    `ESTADO DE LA VISITA, minuto ${minutoSegundo(c.ms)}`,
    `Recinto actual: ${recinto?.nombre ?? 'ninguno'} (${inspeccion.recintoActual ?? '-'}).`,
    `Punto actual: ${enLinea(v, actual)}`,
  ];
  if (propuesto) {
    const otras = verificacionesDe(c.p, propuesto, plan);
    const conOtras = [...sinActual.filter((x) => !otras.some((o) => o.id === x.id)), ...otras];
    lineas.push(
      `Hallazgo propuesto, sin respuesta de la persona: ${propuesto.id}, ${propuesto.titulo}.`,
      `Si lo acepta, sigue: ${enLinea(v, proximo(conOtras))}`,
      `Si lo rechaza, sigue: ${enLinea(v, proximo(sinActual))}`,
    );
  } else {
    lineas.push(`Si el punto actual queda resuelto, sigue: ${enLinea(v, proximo(sinActual))}`);
  }
  if (actual) {
    const otros = plan.filter((x) => x.elemento !== null && x.elemento === actual.elemento && x.id !== actual.id);
    if (otros.length > 0) {
      const enBreve = otros.map((x) => {
        const { titulo, metodo } = indicacionEn(v, x);
        return `${x.id} ${titulo} (${METODO[metodo]}, ${x.estado.replace('_', ' ')})`;
      });
      lineas.push(`Otros puntos del mismo elemento: ${enBreve.join('; ')}.`);
    }
    const medicion = ultimaMedicion(c.p, c.inspeccion, actual.id);
    if (medicion) {
      lineas.push(`Última medición de este punto: ${medicion.id}, ${textoMedicion(medicion)}.`);
    }
    if (actual.motivo) lineas.push(`Sobre este punto: ${actual.motivo}.`);
  }
  const midiendo = inspeccion.ordenes.find((o) => o.tipo === 'medir');
  if (midiendo) lineas.push(`El celular tiene abierta la medición de ${midiendo.puntoPlan}; todavía no hay resultado.`);
  lineas.push(
    `Avance: ${avance.total - avance.pendientes} de ${avance.total} puntos; en este recinto faltan ${aqui?.pendientes ?? 0}. ${
      v.reparaciones.size > 0 ? 'Reparaciones que no quedaron bien' : 'Hallazgos registrados'
    }: ${avance.hallazgos}.`,
    c.cuadro
      ? `Cámara: llega imagen. El último cuadro es del minuto ${minutoSegundo(c.cuadro.ms)}.`
      : 'Cámara: no está llegando imagen. No puedes ver nada.',
  );
  return lineas.join('\n');
}
