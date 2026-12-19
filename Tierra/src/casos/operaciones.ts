import type { Lectura } from '../dominio/medicion.ts';
import { minutoSegundo } from '../dominio/tiempo.ts';
import type { Accion, Captura, Entrada, Partida, Punto2D, Severidad } from '../dominio/tipos.ts';
import { Rechazo } from './errores.ts';
import {
  anotarHallazgo,
  respaldar,
  respaldarConLaVisita,
  responderHallazgo,
  ubicarHallazgo,
  verificacionesDe,
} from './hallazgos.ts';
import type { SoloDatos } from './datos.ts';
import {
  anotarCaptura,
  anotarMedicion,
  avanzar,
  type Cierre,
  cerrarVisita,
  conformeElResto,
  enCurso,
  iniciarVisita,
  irA,
  marcarCaptura,
  type Momento,
  nombrePunto,
  ordenar,
  pedirMedicion,
  quitarOrdenes,
  type Resolucion,
  resolverPunto,
  subidaCompleta,
  visitaDe,
} from './visita.ts';

type P = SoloDatos;

/**
 * Lo que el inspector hace tocando la pantalla. Todo viaja por una misma cola, con o sin señal: cada
 * operación lleva la clave que le puso el celular, y repetirla no la hace dos veces.
 */
export type Operacion =
  | { tipo: 'iniciar' }
  | { tipo: 'resultado'; puntoPlan: string; resolucion: Resolucion }
  | { tipo: 'resto_conforme'; recinto: string }
  | { tipo: 'pedir_medicion'; puntoPlan: string }
  | { tipo: 'medicion'; puntoPlan: string; lecturas: [Lectura, Lectura]; giro: number | null }
  | {
      tipo: 'hallazgo';
      puntoPlan: string | null;
      elemento: string;
      titulo: string;
      descripcion: string;
      partida: Partida;
      severidad: Severidad;
    }
  | { tipo: 'responder'; hallazgo: string; acepta: boolean; motivo: string | null }
  | { tipo: 'pin'; hallazgo: string; lugar: Punto2D }
  | { tipo: 'marca'; captura: string; marca: Punto2D[] | null; tarjeta: Punto2D[] | null }
  | { tipo: 'nota'; texto: string; hallazgo: string | null }
  | { tipo: 'ir_a'; recinto: string | null; puntoPlan: string | null }
  | { tipo: 'cancelar_orden'; orden: string; motivo: string | null }
  | { tipo: 'cerrar'; aunqueFalte: boolean; motivo: string | null }
  /** El celular ya no tiene nada pendiente de esta visita. */
  | { tipo: 'subido' };

export interface Sobre {
  clave: string;
  ms: number;
  cuando: string;
}

export interface Hecho {
  resumen: string;
  creado: string | null;
  cierre?: Cierre;
}

interface Resuelto extends Hecho {
  fuente?: Entrada;
}

/** Sin señal, el celular nombra lo que creó por su propia clave. Aquí se cambia por el identificador. */
const identificador = (p: P, ref: string) => p.almacen.leer('acciones', ref)?.creado ?? ref;

function hacer(p: P, id: string, op: Operacion, { clave, ms, cuando }: Sobre, quien: string): Resuelto {
  const { almacen } = p;
  const momento: Momento = { quien, ms, clave };
  const v = visitaDe(p, id);
  const nombre = (puntoPlan: string) => {
    const punto = v.plan.find((x) => x.id === puntoPlan);
    return punto ? `${punto.id} (${nombrePunto(v, punto)})` : puntoPlan;
  };
  switch (op.tipo) {
    case 'iniciar':
      iniciarVisita(p, id, quien, new Date(cuando));
      return { resumen: 'empezó la visita', creado: null };

    case 'resultado': {
      const { reparacion, motivo } = resolverPunto(p, id, op.puntoPlan, op.resolucion, momento);
      const que = {
        conforme: reparacion ? 'quedó bien reparado' : 'conforme',
        no_revisado: 'sin revisar',
        pendiente: 'para después',
        hallazgo: `la reparación no quedó bien: ${motivo}`,
      }[op.resolucion.estado];
      return { resumen: `marcó ${nombre(op.puntoPlan)}: ${que}`, creado: null };
    }

    case 'resto_conforme': {
      const { conformes, porMedir } = conformeElResto(p, id, op.recinto, momento);
      return {
        resumen: `dio por conformes ${conformes.length} puntos de ${op.recinto}${porMedir.length ? `; quedan ${porMedir.length} por medir` : ''}`,
        creado: null,
      };
    }

    case 'pedir_medicion':
      pedirMedicion(p, id, op.puntoPlan, quien, clave);
      return { resumen: `abrió la medición de ${nombre(op.puntoPlan)}`, creado: null };

    case 'medicion': {
      const { medicion, texto } = anotarMedicion(p, id, op, momento);
      const que = `medición de ${medicion.tipo} en ${nombre(op.puntoPlan)}`;
      return {
        resumen: `${que}: ${texto}`,
        creado: medicion.id,
        fuente: { ref: medicion.id, tipo: 'medicion', detalle: que, ms },
      };
    }

    case 'hallazgo': {
      const i = enCurso(p, id);
      const lugar = v.planta.elementos.find((e) => e.id === op.elemento);
      if (!lugar) throw new Rechazo(`No existe el elemento «${op.elemento}»`);
      const h = anotarHallazgo(
        p,
        i,
        {
          puntoPlan: op.puntoPlan,
          recinto: lugar.recinto,
          elemento: lugar.id,
          titulo: op.titulo,
          descripcion: op.descripcion,
          justificacion: 'Lo registró el inspector en la visita.',
          partida: op.partida,
          severidad: op.severidad,
          lugar: null,
          ms,
        },
        { origen: 'inspector', estado: 'confirmado', quien },
      );
      respaldarConLaVisita(p, h, null, quien);
      if (op.puntoPlan) {
        almacen.cambiar(
          'plan',
          op.puntoPlan,
          { estado: 'hallazgo', motivo: null, ms },
          quien,
          'resolver',
        );
        for (const otra of verificacionesDe(p, h)) {
          almacen.guardar('plan', otra, 'sistema', 'verificar por hallazgo');
        }
        if (i.puntoActual === op.puntoPlan) avanzar(p, id, quien);
      }
      if (!almacen.uno('capturas', { hallazgo: h.id })) {
        ordenar(
          p,
          id,
          { tipo: 'capturar', puntoPlan: h.puntoPlan, hallazgo: h.id, medicion: null, texto: h.titulo },
          quien,
          clave,
        );
      }
      const que = `hallazgo registrado a mano: ${h.titulo}`;
      return {
        resumen: que,
        creado: h.id,
        fuente: { ref: h.id, tipo: 'hallazgo', detalle: que, ms },
      };
    }

    case 'responder': {
      const { hallazgo } = responderHallazgo(p, identificador(p, op.hallazgo), op.acepta, {
        ...momento,
        motivo: op.motivo,
      });
      const { puntoActual } = almacen.exigir('inspecciones', id);
      if (!puntoActual || puntoActual === hallazgo.puntoPlan) avanzar(p, id, quien);
      return {
        resumen: `${op.acepta ? 'aceptó' : 'rechazó'} ${hallazgo.id}: ${hallazgo.titulo}`,
        creado: null,
      };
    }

    case 'pin': {
      const h = ubicarHallazgo(p, identificador(p, op.hallazgo), op.lugar, quien);
      return { resumen: `movió el pin de ${h.id} en la planta; quedó en ${h.recinto}`, creado: null };
    }

    case 'marca': {
      const c = marcarCaptura(p, identificador(p, op.captura), op.marca, op.tarjeta, quien);
      const area = c.areaM2 === null ? '' : `: ${String(c.areaM2).replace('.', ',')} metros cuadrados`;
      return {
        resumen: `marcó el daño en la foto${area}`,
        creado: null,
        fuente: { ref: c.id, tipo: 'captura', detalle: 'foto marcada por el inspector', ms },
      };
    }

    case 'nota': {
      const hallazgo = op.hallazgo && identificador(p, op.hallazgo);
      if (hallazgo) respaldar(p, hallazgo, { tipo: 'nota', ref: op.texto, desdeMs: ms }, quien);
      return { resumen: `escribió${hallazgo ? ` sobre ${hallazgo}` : ''}: «${op.texto}»`, creado: null };
    }

    case 'ir_a': {
      if (op.puntoPlan) irA(p, id, { puntoPlan: op.puntoPlan }, quien);
      else if (op.recinto) irA(p, id, { recinto: op.recinto }, quien);
      else throw new Rechazo('Falta decir a dónde', 400);
      return { resumen: `pasó a ${op.puntoPlan ? nombre(op.puntoPlan) : op.recinto}`, creado: null };
    }

    case 'cancelar_orden': {
      const orden = v.inspeccion.ordenes.find((o) => o.id === op.orden);
      quitarOrdenes(p, id, (o) => o.id === op.orden, quien);
      const que = orden?.tipo === 'capturar' ? 'la foto pendiente' : 'la medición pendiente';
      return { resumen: `canceló ${que}${op.motivo ? `: ${op.motivo}` : ''}`, creado: null };
    }

    case 'cerrar': {
      const cierre = cerrarVisita(p, id, op, momento);
      return {
        resumen: cierre.cerrada
          ? 'cerró la visita'
          : `quiso cerrar la visita y faltaban ${cierre.pendientes.length} puntos`,
        creado: null,
        cierre,
      };
    }

    case 'subido':
      subidaCompleta(p, id);
      return { resumen: 'el celular terminó de subir lo grabado', creado: null };
  }
}

/** Anota lo que el inspector hizo, para la traza, para el agente y para poder repetir la visita. */
export function anotarAccion(
  p: P,
  inspeccion: string,
  quien: string,
  sobre: Sobre,
  accion: Pick<Accion, 'tipo' | 'datos' | 'resumen'> & { creado?: string | null; fuente?: Entrada },
): Accion {
  return p.almacen.guardar(
    'acciones',
    {
      id: sobre.clave,
      inspeccion,
      quien,
      ms: sobre.ms,
      cuando: sobre.cuando,
      tipo: accion.tipo,
      datos: accion.datos,
      resumen: accion.resumen,
      creado: accion.creado ?? null,
      fuente: accion.fuente ?? null,
    },
    quien,
    accion.tipo,
  );
}

export function operar(p: P, inspeccion: string, sobre: Sobre, op: Operacion, quien: string): Hecho {
  return p.almacen.unaVez(`op:${inspeccion}:${sobre.clave}`, () => {
    const { fuente, ...hecho } = hacer(p, inspeccion, op, sobre, quien);
    const { tipo, ...datos } = op;
    anotarAccion(p, inspeccion, quien, sobre, {
      tipo,
      datos,
      resumen: `minuto ${minutoSegundo(sobre.ms)}, ${hecho.resumen}`,
      creado: hecho.creado,
      ...(fuente && { fuente }),
    });
    return hecho;
  });
}

export interface FotoTomada {
  /** Dónde quedó el archivo. */
  archivo: string;
  ancho: number;
  alto: number;
  puntoPlan: string | null;
  hallazgo: string | null;
  /** Orden del agente que se cumple con esta foto. */
  orden: string | null;
}

/** Una foto que llegó del celular, con su hallazgo y la orden que cumple. */
export function recibirFoto(p: P, inspeccion: string, sobre: Sobre, foto: FotoTomada, quien: string): Captura {
  return p.almacen.unaVez(`op:${inspeccion}:${sobre.clave}`, () => {
    const { puntoPlan, ancho, alto } = foto;
    const captura = anotarCaptura(
      p,
      inspeccion,
      {
        clave: foto.archivo,
        ancho,
        alto,
        puntoPlan,
        hallazgo: foto.hallazgo && identificador(p, foto.hallazgo),
      },
      { quien, ms: sobre.ms },
    );
    // Cualquier foto del hallazgo cumple lo que se pidió, aunque no la hayan tomado desde la orden.
    quitarOrdenes(
      p,
      inspeccion,
      (o) =>
        o.id === foto.orden ||
        (o.tipo === 'capturar' && o.hallazgo !== null && o.hallazgo === captura.hallazgo),
      quien,
    );
    const de = captura.hallazgo ?? captura.puntoPlan;
    const que = `foto${de ? ` de ${de}` : ''}`;
    anotarAccion(p, inspeccion, quien, sobre, {
      tipo: 'captura',
      datos: { puntoPlan: captura.puntoPlan, ancho, alto },
      resumen: `minuto ${minutoSegundo(sobre.ms)}, el celular guardó una ${que}`,
      creado: captura.id,
      fuente: { ref: captura.id, tipo: 'captura', detalle: que, ms: sobre.ms },
    });
    return captura;
  });
}
