import * as z from 'zod';
import { alAzar, firmar } from '../acceso/firmas.ts';
import { exportarSesion, verVisita } from '../casos/estado-visita.ts';
import { anotarAccion, operar, type Operacion } from '../casos/operaciones.ts';
import { proyectoDe, type Puertos } from '../casos/puertos.ts';
import { Rechazo } from '../casos/errores.ts';
import { contestar } from '../casos/turno.ts';
import { anotarCaptura, anotarCuadro, anotarTramo, enCurso, quitarOrdenes } from '../casos/visita.ts';
import { minutoSegundo } from '../dominio/tiempo.ts';
import { leerBinario } from './binario.ts';
import { partida, punto2D, severidad, texto } from './formas.ts';
import { ruta } from './ruta.ts';
import { FORMATO_APP, transmitir } from './transmitir.ts';

const HORA = 3_600_000;
const MEGA = 1_000_000;

/** La pone el celular y no se repite: con ella se reconoce un reintento. */
const clave = z.string().regex(/^[\w-]{8,64}$/);
const ms = z.coerce.number().int().min(0).max(12 * HORA);
const motivo = texto(300).nullable();
const poligono = (minimo: number, maximo: number) => z.array(punto2D).min(minimo).max(maximo);

const lectura = z.object({
  desvio: z.number().finite(),
  ruido: z.number().min(0).max(1000),
  gravedad: z.object({ x: z.number(), y: z.number(), z: z.number() }),
});

const operacion = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('iniciar') }),
  z.object({
    tipo: z.literal('resultado'),
    puntoPlan: texto(20),
    resolucion: z.discriminatedUnion('estado', [
      z.object({ estado: z.literal('conforme') }),
      z.object({ estado: z.literal('no_revisado'), motivo: texto(300) }),
      z.object({ estado: z.literal('pendiente'), motivo }),
    ]),
  }),
  z.object({ tipo: z.literal('resto_conforme'), recinto: texto(40) }),
  z.object({ tipo: z.literal('pedir_medicion'), puntoPlan: texto(20) }),
  z.object({ tipo: z.literal('medicion'), puntoPlan: texto(20), lecturas: z.tuple([lectura, lectura]) }),
  z.object({
    tipo: z.literal('hallazgo'),
    puntoPlan: texto(20).nullable(),
    elemento: texto(40),
    titulo: texto(120),
    descripcion: texto(1000),
    partida,
    severidad,
  }),
  z.object({ tipo: z.literal('responder'), hallazgo: texto(64), acepta: z.boolean(), motivo }),
  z.object({ tipo: z.literal('pin'), hallazgo: texto(64), lugar: punto2D }),
  z.object({
    tipo: z.literal('marca'),
    captura: texto(64),
    marca: poligono(3, 400).nullable(),
    tarjeta: poligono(4, 4).nullable(),
  }),
  z.object({ tipo: z.literal('nota'), texto: texto(1000), hallazgo: texto(64).nullable() }),
  z.object({ tipo: z.literal('ir_a'), recinto: texto(40).nullable(), puntoPlan: texto(20).nullable() }),
  z.object({ tipo: z.literal('cancelar_orden'), orden: texto(20), motivo }),
  z.object({ tipo: z.literal('cerrar'), aunqueFalte: z.boolean(), motivo }),
]) satisfies z.ZodType<Operacion>;

const DE_INSPECCION = { permiso: 'inspeccionar', inspeccion: 'id' } as const;

/** Los archivos siguen llegando un rato después de cerrar: la cola del celular se vacía al final. */
function recibeArchivos(p: Puertos, id: string) {
  const { estado } = p.almacen.exigir('inspecciones', id);
  if (estado === 'programada') throw new Rechazo('La visita todavía no empieza');
  if (estado === 'consolidada') throw new Rechazo('La visita ya se revisó');
}

const numero = (consulta: URLSearchParams, nombre: string, forma: z.ZodType<number> = ms) => {
  const leido = forma.safeParse(consulta.get(nombre));
  if (!leido.success) throw new Rechazo(`${nombre}: no es válido`, 400);
  return leido.data;
};

const carpeta = (p: Puertos, id: string) => `${proyectoDe(p).id}/${id}`;

export const rutasVisita = [
  ruta('GET', '/inspecciones/:id', { permiso: ['leer', 'inspeccionar'], inspeccion: 'id' }, ({ p, de }) =>
    verVisita(p, de('id')),
  ),

  ruta(
    'POST',
    '/inspecciones/:id/operaciones',
    {
      ...DE_INSPECCION,
      entrada: z.object({ clave, ms, cuando: z.iso.datetime(), operacion }),
    },
    ({ p, de, quien, entrada: { operacion: op, ...sobre } }) => operar(p, de('id'), sobre, op, quien.id),
  ),

  // ─── Conversación

  ruta(
    'POST',
    '/inspecciones/:id/turno',
    {
      ...DE_INSPECCION,
      entrada: z.object({
        texto: texto(2000),
        clave,
        ms: ms.optional(),
        conversacion: texto(64).nullable().default(null),
      }),
    },
    ({ p, de, quien, entrada }) => {
      enCurso(p, de('id'));
      if (p.arnes.falta) throw p.arnes.falta;
      return transmitir(
        FORMATO_APP,
        (decir) => contestar(p, de('id'), entrada, quien.id, decir),
        p.enFondo,
        (e) => (e instanceof Rechazo ? e.message : 'Algo falló en el servidor'),
      );
    },
  ),

  ruta('POST', '/inspecciones/:id/voz', DE_INSPECCION, async ({ p, de, quien }) => {
    const i = enCurso(p, de('id'));
    if (p.arnes.falta) throw p.arnes.falta;
    const permiso = await p.voz.permiso();
    const vence = new Date(p.almacen.ahora().getTime() + 3 * HORA);
    const contenido = { proyecto: proyectoDe(p).id, inspeccion: i.id, quien: quien.id };
    return {
      permiso,
      // Viajan en cada turno que manda el servicio de voz: dicen de qué visita es y lo prueban.
      codigo: await firmar(p.ajustes.secreto, 'voz', contenido, vence),
      conversacion: alAzar(),
    };
  }),

  // ─── Lo que sube el celular

  ruta('PUT', '/inspecciones/:id/cuadros/:ms', DE_INSPECCION, async ({ p, de, peticion, consulta }) => {
    const id = de('id');
    recibeArchivos(p, id);
    const momento = numero(new URLSearchParams({ ms: de('ms') }), 'ms');
    const { bytes, tipo } = await leerBinario(peticion, ['image/jpeg'], 1.5 * MEGA);
    const donde = `${carpeta(p, id)}/cuadros/${String(momento).padStart(9, '0')}.jpg`;
    await p.archivos.guardar(donde, bytes, tipo);
    const cambio = Number(consulta.get('cambio') ?? 0);
    anotarCuadro(p, id, {
      ms: momento,
      clave: donde,
      cambio: Number.isFinite(cambio) ? Math.min(1, Math.max(0, cambio)) : 0,
    });
  }),

  ruta('PUT', '/inspecciones/:id/tramos/:desde', DE_INSPECCION, async ({ p, de, peticion, consulta }) => {
    const id = de('id');
    recibeArchivos(p, id);
    const desdeMs = numero(new URLSearchParams({ desde: de('desde') }), 'desde');
    const hastaMs = numero(consulta, 'hasta');
    if (hastaMs <= desdeMs) throw new Rechazo('hasta: tiene que ser después', 400);
    const { bytes, tipo } = await leerBinario(peticion, ['video/webm', 'video/mp4'], 40 * MEGA);
    const donde = `${carpeta(p, id)}/video/${String(desdeMs).padStart(9, '0')}.${tipo.slice(6)}`;
    await p.archivos.guardar(donde, bytes, tipo);
    anotarTramo(p, id, { desdeMs, hastaMs, clave: donde, tipo, bytes: bytes.length });
  }),

  ruta('PUT', '/inspecciones/:id/capturas/:clave', DE_INSPECCION, async ({ p, de, quien, peticion, consulta }) => {
    const id = de('id');
    recibeArchivos(p, id);
    const codigo = clave.safeParse(de('clave'));
    if (!codigo.success) throw new Rechazo('clave: no es válida', 400);
    const lado = z.coerce.number().int().min(1).max(20_000);
    const momento = numero(consulta, 'ms');
    const ancho = numero(consulta, 'ancho', lado);
    const alto = numero(consulta, 'alto', lado);
    const { bytes, tipo } = await leerBinario(peticion, ['image/jpeg'], 15 * MEGA);
    const donde = `${carpeta(p, id)}/capturas/${codigo.data}.jpg`;
    await p.archivos.guardar(donde, bytes, tipo);
    return p.almacen.unaVez(`op:${id}:${codigo.data}`, () => {
      const pedido = consulta.get('hallazgo');
      const captura = anotarCaptura(
        p,
        id,
        {
          clave: donde,
          ancho,
          alto,
          etapa: 'antes',
          puntoPlan: consulta.get('punto'),
          // Sin señal, el celular conoce el hallazgo por la clave con que lo creó.
          hallazgo: pedido && (p.almacen.leer('acciones', pedido)?.creado ?? pedido),
        },
        { quien: quien.id, ms: momento },
      );
      const orden = consulta.get('orden');
      if (orden) quitarOrdenes(p, id, (o) => o.id === orden, quien.id);
      const que = `foto${captura.hallazgo ? ` de ${captura.hallazgo}` : captura.puntoPlan ? ` de ${captura.puntoPlan}` : ''}`;
      anotarAccion(
        p,
        id,
        quien.id,
        {
          clave: codigo.data,
          ms: momento,
          cuando: new Date(new Date(p.almacen.exigir('inspecciones', id).inicio!).getTime() + momento).toISOString(),
        },
        {
          tipo: 'captura',
          datos: { puntoPlan: captura.puntoPlan, ancho, alto },
          resumen: `minuto ${minutoSegundo(momento)}, el celular guardó una ${que}`,
          creado: captura.id,
          fuente: { ref: captura.id, tipo: 'captura', detalle: que, ms: momento },
        },
      );
      return captura;
    });
  }),

  ruta(
    'GET',
    '/inspecciones/:id/archivos/*archivo',
    { permiso: ['leer', 'inspeccionar'], inspeccion: 'id', constancia: true },
    async ({ p, de, peticion }) => {
      const donde = `${carpeta(p, de('id'))}/${de('archivo')}`;
      const archivo = await p.archivos.servir(donde, peticion.headers.get('range'));
      if (!archivo) throw new Rechazo('Ese archivo no existe', 404);
      return archivo;
    },
  ),

  /** Para repetir la visita (`npm run repetir`). */
  ruta('GET', '/inspecciones/:id/sesion', { permiso: 'leer', inspeccion: 'id' }, ({ p, de }) =>
    exportarSesion(p, de('id')),
  ),
];
