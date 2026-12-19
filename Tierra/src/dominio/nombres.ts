import type { EstadoUnidad } from './cierre.ts';
import type {
  Compromiso,
  EstadoHallazgo,
  EstadoPunto,
  Hallazgo,
  Metodo,
  MotivoMensaje,
  NombreAgente,
  NombreCanal,
  OrigenHallazgo,
  Partida,
  Planta,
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

/** Lo mismo, cuando en el punto se comprueba una reparación. */
export const NOMBRE_ESTADO_REPARACION: Record<EstadoPunto, string> = {
  pendiente: 'Por comprobar',
  conforme: 'Quedó bien',
  hallazgo: 'Sigue mal',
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

/** Como va dentro de una frase: «por correo». */
export const NOMBRE_CANAL: Record<NombreCanal, string> = { correo: 'correo', whatsapp: 'WhatsApp' };

/** Para lo que se lee suelto, como un botón. */
export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Para ponerlo dentro de otra frase: sin punto final y con minúscula, salvo una sigla. */
export const enFrase = (texto: string) => {
  const limpio = texto.trim().replace(/\.+$/, '');
  return /^\p{Lu}(?!\p{Lu})/u.test(limpio) ? limpio.charAt(0).toLowerCase() + limpio.slice(1) : limpio;
};

export const NOMBRE_BLOQUE: Record<Compromiso['bloque'], string> = {
  dia: 'Todo el día',
  manana: 'En la mañana',
  tarde: 'En la tarde',
};

/** Para qué se le escribió a quien repara. */
export const NOMBRE_MOTIVO: Record<MotivoMensaje, string> = {
  primero: 'Encargo',
  insistir: 'Insistencia',
  sostener: 'Se mantiene un punto',
  retirar: 'Se retira un punto',
  proponer: 'Propuesta de fecha',
  recordar: 'Recordatorio',
  atraso: 'Pregunta por un atraso',
  reabrir: 'Algo no quedó bien',
  responder: 'Respuesta',
  aclarar: 'Pide aclarar algo',
};

export const NOMBRE_ROL: Record<Rol, string> = {
  administrador: 'Administrador',
  responsable: 'Responsable',
  inspector: 'Inspector',
  auditor: 'Auditor',
  contraparte: 'Contraparte',
};

/** «Baño, lavamanos», o solo «Puerta del baño», que ya dice dónde está. */
export function lugarEn(planta: Planta, h: Pick<Hallazgo, 'recinto' | 'elemento'>): string {
  const recinto = planta.recintos.find((r) => r.id === h.recinto)?.nombre;
  const elemento = planta.elementos.find((e) => e.id === h.elemento)?.nombre;
  if (recinto && elemento?.toLowerCase().includes(recinto.toLowerCase())) return elemento;
  return [recinto, elemento?.toLowerCase()].filter(Boolean).join(', ');
}

/** «2», «2 y 5», «2, 5 y 7» */
export const enLista = (cosas: (string | number)[]) =>
  cosas.length < 2 ? cosas.join('') : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`;

/** «el punto 2», «los puntos 2 y 5» */
export const losPuntos = (numeros: number[]) =>
  `${numeros.length === 1 ? 'el punto' : 'los puntos'} ${enLista(numeros)}`;
