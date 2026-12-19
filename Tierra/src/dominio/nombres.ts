import type { EstadoHallazgo, EstadoPunto, Metodo, Partida, Rol, Severidad, TipoMedicion } from './tipos.ts';

/** Cómo se llama cada cosa en la pantalla, en los correos y en los documentos. */

export const NOMBRE_PARTIDA: Record<Partida, string> = {
  gasfiteria: 'Gasfitería',
  electricidad: 'Electricidad',
  impermeabilizacion: 'Impermeabilización',
  yeso: 'Yeso y tabiques',
  ceramica: 'Cerámica',
  pintura: 'Pintura',
  pisos: 'Pisos',
  puertas: 'Puertas',
  ventanas: 'Ventanas',
};

export const PARTIDAS = Object.keys(NOMBRE_PARTIDA) as [Partida, ...Partida[]];

export const NOMBRE_SEVERIDAD: Record<Severidad, string> = { leve: 'Leve', media: 'Media', grave: 'Grave' };

export const SEVERIDADES = Object.keys(NOMBRE_SEVERIDAD) as [Severidad, ...Severidad[]];

export const NOMBRE_ESTADO: Record<EstadoHallazgo, string> = {
  propuesto: 'Por responder',
  por_confirmar: 'Por confirmar',
  confirmado: 'Registrado',
  descartado: 'Descartado',
  enviado: 'Enviado',
  comprometido: 'Con fecha',
  rechazado: 'Rechazado por la contraparte',
  por_verificar: 'Por verificar',
  cerrado: 'Reparado',
};

export const NOMBRE_ESTADO_PUNTO: Record<EstadoPunto, string> = {
  pendiente: 'Pendiente',
  conforme: 'Conforme',
  hallazgo: 'Con hallazgo',
  no_revisado: 'Sin revisar',
};

export const NOMBRE_METODO: Record<Metodo, string> = { vista: 'Mirar', medicion: 'Medir', prueba: 'Probar' };

export const NOMBRE_MEDICION: Record<TipoMedicion, string> = { plomo: 'Plomo', nivel: 'Nivel' };

export const NOMBRE_ROL: Record<Rol, string> = {
  administrador: 'Administrador',
  responsable: 'Responsable',
  inspector: 'Inspector',
  auditor: 'Auditor',
  contraparte: 'Contraparte',
};
