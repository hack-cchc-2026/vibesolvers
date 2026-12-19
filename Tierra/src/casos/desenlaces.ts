import type { Desenlace } from '../dominio/tipos.ts';
import type { SoloDatos } from './datos.ts';

type P = SoloDatos;

/** Sobre qué decidió el agente: un hallazgo, o lo que un mensaje dice de él. */
export interface Sobre {
  hallazgo: string;
  mensaje?: string;
}

const filtro = ({ hallazgo, mensaje }: Sobre) => ({ hallazgo, ...(mensaje && { mensaje }) });

const enTexto = (valor: unknown) => (valor === null || valor === undefined ? '' : String(valor));

function cerrar(
  p: P,
  fila: Desenlace,
  resultado: Desenlace['resultado'],
  final: string | null,
  quien: string,
  motivo: string | null,
) {
  const cuando = p.almacen.ahora().toISOString();
  p.almacen.guardar('desenlaces', { ...fila, resultado, final, quien, motivo, cuando }, quien, resultado);
}

/**
 * Anota lo que propuso un agente, campo por campo. Queda pendiente hasta que alguien lo acepta o lo
 * cambia: así se sabe qué tipo de decisión se corrige más, y no solo qué hallazgos se tocaron.
 */
export function proponerCampos(
  p: P,
  sobre: Sobre,
  decision: string,
  campos: Record<string, unknown>,
  quien: string,
): void {
  for (const [campo, valor] of Object.entries(campos)) {
    const propuesto = enTexto(valor);
    const previo = p.almacen.uno('desenlaces', { ...filtro(sobre), campo, resultado: 'pendiente' });
    if (previo?.propuesto === propuesto) continue;
    // El agente cambió su propia propuesta, casi siempre porque la persona le dijo que no era así.
    if (previo) cerrar(p, previo, 'corregido', propuesto, quien, null);
    p.almacen.guardar(
      'desenlaces',
      {
        id: p.almacen.siguienteId('DES', 6),
        decision,
        hallazgo: sobre.hallazgo,
        mensaje: sobre.mensaje ?? null,
        campo,
        propuesto,
        final: null,
        resultado: 'pendiente',
        quien: null,
        motivo: null,
        cuando: p.almacen.ahora().toISOString(),
      },
      quien,
      'proponer',
    );
  }
}

/** Alguien dejó un campo en `valor`. Si es lo que había propuesto el agente, cuenta como confirmación. */
export function resolverCampo(
  p: P,
  sobre: Sobre,
  campo: string,
  valor: unknown,
  quien: string,
  motivo: string | null = null,
): void {
  const ultimo = p.almacen.uno(
    'desenlaces',
    { ...filtro(sobre), campo },
    { orden: 'id', descendente: true },
  );
  // Si el campo no lo había propuesto un agente, no hay nada que calificar.
  if (!ultimo) return;
  const final = enTexto(valor);
  cerrar(p, ultimo, final === ultimo.propuesto ? 'confirmado' : 'corregido', final, quien, motivo);
}

/**
 * No había nada que reparar: lo que propuso el agente no servía, aunque antes alguien lo hubiera
 * confirmado.
 */
export function descartarPropuesta(p: P, sobre: Sobre, quien: string, motivo: string | null): void {
  resolverPendientes(p, sobre, 'descartado', quien, motivo);
  const ultimo = p.almacen.uno(
    'desenlaces',
    { ...filtro(sobre), campo: 'hallazgo' },
    { orden: 'id', descendente: true },
  );
  if (ultimo && ultimo.resultado !== 'descartado') cerrar(p, ultimo, 'descartado', null, quien, motivo);
}

/** Alguien se arrepintió de descartarlo: lo que había propuesto el agente vuelve a esperar respuesta. */
export function reabrirCampos(p: P, sobre: Sobre, quien: string): void {
  for (const fila of p.almacen.buscar('desenlaces', { ...filtro(sobre), resultado: 'descartado' })) {
    cerrar(p, fila, 'pendiente', null, quien, null);
  }
}

/** Todo lo que seguía pendiente se da por bueno, o se descarta junto con el hallazgo. */
export function resolverPendientes(
  p: P,
  sobre: Sobre,
  resultado: 'confirmado' | 'descartado',
  quien: string,
  motivo: string | null = null,
): void {
  for (const fila of p.almacen.buscar('desenlaces', { ...filtro(sobre), resultado: 'pendiente' })) {
    cerrar(p, fila, resultado, resultado === 'confirmado' ? fila.propuesto : null, quien, motivo);
  }
}
