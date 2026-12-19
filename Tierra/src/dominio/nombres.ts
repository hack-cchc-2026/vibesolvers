import type { EstadoUnidad } from './cierre.ts';
import type {
  EstadoHallazgo,
  EstadoPunto,
  Hallazgo,
  Metodo,
  NombreAgente,
  NombreCanal,
  OrigenHallazgo,
  Partida,
  Rol,
  Severidad,
  TipoMedicion,
} from './tipos.ts';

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

export const NOMBRE_ESTADO_UNIDAD: Record<EstadoUnidad, string> = {
  por_inspeccionar: 'Por inspeccionar',
  en_inspeccion: 'En inspección',
  en_revision: 'En revisión',
  en_reparacion: 'En reparación',
  por_reinspeccionar: 'Por reinspeccionar',
  por_decidir: 'Por dar por apta',
  apta: 'Apta para entregar',
};

export const NOMBRE_AGENTE: Record<NombreAgente, string> = {
  guia: 'Guía',
  revisor: 'Revisor',
  redactor: 'Redactor',
  coordinador: 'Coordinador',
};

export const NOMBRE_ORIGEN: Record<OrigenHallazgo, string> = {
  guia: 'Lo propuso el Guía en la visita',
  inspector: 'Lo registró el inspector',
  segunda_pasada: 'Lo encontró el Revisor en el video',
  responsable: 'Lo agregó el responsable',
};

/** De dónde salió la cantidad que se multiplica por el costo unitario. */
export const NOMBRE_CANTIDAD: Record<NonNullable<Hallazgo['origenCantidad']>, string> = {
  marca: 'medida sobre la foto',
  tipica: 'la habitual de la base, no se midió',
  agente: 'la calculó el Redactor',
  responsable: 'la fijó el responsable',
};

export const NOMBRE_CANAL: Record<NombreCanal, string> = { correo: 'Correo', whatsapp: 'WhatsApp' };

export const NOMBRE_ROL: Record<Rol, string> = {
  administrador: 'Administrador',
  responsable: 'Responsable',
  inspector: 'Inspector',
  auditor: 'Auditor',
  contraparte: 'Contraparte',
};
