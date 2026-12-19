/**
 * Tipos del dominio. Los comparten el servidor, las reglas y la aplicación web,
 * así que aquí no entra nada de Cloudflare ni del navegador.
 *
 * Convenciones: las fechas con hora van en ISO UTC; los días, en AAAA-MM-DD de Chile;
 * los largos, en milímetros; los montos, en pesos chilenos; `ms` es el tiempo dentro de la sesión.
 */

// ───────────────────────── Proyecto y personas

export type Rol = 'administrador' | 'responsable' | 'inspector' | 'auditor' | 'contraparte';

/** Quién usa Tierra. Cambia la configuración, no el flujo (D1). */
export type Perfil = 'constructora' | 'inmobiliaria' | 'cliente';

export type Severidad = 'leve' | 'media' | 'grave';

export interface Plazos {
  /** Horas hábiles que se espera una respuesta antes de insistir. */
  respuestaHoras: number;
  /** Cuántas veces se insiste antes de pasar el caso al responsable. */
  maximoInsistencias: number;
  /** Si los plazos corren solo de lunes a viernes de 9 a 18. Se apaga para la demo del domingo. */
  soloHorarioHabil: boolean;
  /** Días hábiles para reparar, según severidad. */
  reparacionDias: Record<Severidad, number>;
}

export interface Proyecto {
  id: string;
  nombre: string;
  organizacion: string;
  perfil: Perfil;
  /** Solo si la organización paga se estiman costos (D6). */
  pagaReparaciones: boolean;
  uf: { valor: number; fecha: string };
  plazos: Plazos;
  /** Versión de la base de conocimiento vigente; queda en cada decisión. */
  versionBase: string;
}

export interface Persona {
  id: string;
  correo: string;
  nombre: string;
  rol: Exclude<Rol, 'contraparte'>;
}

export type NombreCanal = 'correo' | 'whatsapp';

export interface Contraparte {
  id: string;
  nombre: string;
  contacto: string;
  partidas: Partida[];
  canalPreferido: NombreCanal;
  correo: string | null;
  whatsapp: string | null;
}

/** Especialidades de terminación. El orden de reparación entre ellas lo define `calendario`. */
export type Partida =
  | 'gasfiteria'
  | 'electricidad'
  | 'impermeabilizacion'
  | 'yeso'
  | 'ceramica'
  | 'pintura'
  | 'pisos'
  | 'puertas'
  | 'ventanas';

// ───────────────────────── Planta

export interface Punto2D {
  x: number;
  y: number;
}

export interface Recinto {
  id: string;
  nombre: string;
  /** Recintos que el agente puede oír con otro nombre («living», «pieza»). */
  alias: string[];
  poligono: Punto2D[];
  alturaMm: number;
  humedo: boolean;
}

export type TipoElemento =
  | 'puerta'
  | 'ventana'
  | 'muros'
  | 'cielo'
  | 'piso'
  | 'enchufe'
  | 'lavamanos'
  | 'wc'
  | 'ducha'
  | 'lavaplatos'
  | 'mueble'
  | 'extractor';

export interface Elemento {
  id: string;
  recinto: string;
  tipo: TipoElemento;
  nombre: string;
  x: number;
  y: number;
  /** Ancho en planta, si se dibuja. */
  anchoMm?: number;
  /** Giro en grados; 0 es un elemento a lo largo del eje horizontal. */
  giro?: number;
}

export interface Planta {
  id: string;
  nombre: string;
  anchoMm: number;
  altoMm: number;
  recintos: Recinto[];
  elementos: Elemento[];
  /** Orden en que se recorre la vivienda. */
  recorrido: string[];
}

export interface Unidad {
  id: string;
  nombre: string;
  planta: string;
  /** Día comprometido para entregarla. */
  entregaEl: string | null;
  /** La da por apta el responsable (D12); nadie más. */
  apta: { por: string; cuando: string; nota: string } | null;
}

// ───────────────────────── Base de conocimiento y costos

export type Metodo = 'vista' | 'medicion' | 'prueba';

export type TipoMedicion = 'plomo' | 'nivel';

export interface Tolerancia {
  /** Desvío máximo admitido, en milímetros por metro. */
  maximo: number;
  /** De dónde salió. Las de la demo son ilustrativas. */
  fuente: string;
}

export interface PuntoRevision {
  id: string;
  titulo: string;
  /** A qué elementos se aplica. */
  elementos: TipoElemento[];
  /** Si se indica, solo en estos recintos. */
  recintos?: string[];
  queRevisar: string;
  metodo: Metodo;
  medicion?: { tipo: TipoMedicion; tolerancia: Tolerancia | null };
  /** Lo que se le dice al inspector, que no es especialista (D11). */
  instruccion: string;
  severidad: Severidad;
  bloqueaEntrega: boolean;
  partida: Partida;
  /** Qué tan seguido falla, de 1 a 5. */
  frecuencia: number;
  /** Puntos que se agregan si este falla. */
  siFalla?: { punto: string; donde: 'mismo_recinto' | 'recintos_contiguos' }[];
  /** Reparación habitual en la base de costos. */
  reparacion?: string;
}

export interface FilaCosto {
  id: string;
  reparacion: string;
  partida: Partida;
  unidad: 'm2' | 'm' | 'u';
  /** Costo directo por unidad, en pesos. */
  unitario: number;
  minimo: number;
  maximo: number;
  /** Cantidad habitual cuando no se midió. */
  cantidadTipica: number;
  nota: string | null;
  fuente: { nombre: string; codigos: string[]; region: string; ufValor: number; ufFecha: string };
  /** Costos reales de reparaciones cerradas con esta fila. */
  reales?: { hallazgo: string; unitario: number; cuando: string }[];
}

// ───────────────────────── Inspección

export type EstadoInspeccion = 'programada' | 'en_curso' | 'cerrada' | 'consolidada';

/**
 * Algo que el celular tiene que hacer. Una foto la toma solo; medir necesita al inspector. Queda
 * guardada en la inspección, así la aplicación la recupera si perdió la conexión en ese momento.
 */
export interface Orden {
  id: string;
  tipo: 'medir' | 'capturar';
  /** La pidió el agente, o nació de algo que la persona hizo en la pantalla. */
  de: 'agente' | 'celular';
  puntoPlan: string | null;
  hallazgo: string | null;
  medicion: TipoMedicion | null;
  texto: string;
}

export interface Inspeccion {
  id: string;
  unidad: string;
  tipo: 'inicial' | 'reinspeccion';
  /** Cómo se hizo: conversando con el agente, en lista, o repitiendo una grabación. */
  modo: 'guiada' | 'lista' | 'repeticion';
  /** Quien la hace. Alguien externo entra con un enlace y no tiene ficha de persona. */
  inspector: { persona: string | null; nombre: string };
  estado: EstadoInspeccion;
  programadaPara: string | null;
  inicio: string | null;
  fin: string | null;
  /** Dónde está el inspector según el plan. */
  puntoActual: string | null;
  recintoActual: string | null;
  /** Lo que el celular tiene pendiente de hacer. */
  ordenes: Orden[];
  resumen: string | null;
}

export type EstadoPunto = 'pendiente' | 'conforme' | 'hallazgo' | 'no_revisado';

export interface PuntoPlan {
  id: string;
  inspeccion: string;
  /** Qué punto de la base se revisa. Nulo si se comprueba una reparación que no salió de ninguno. */
  punto: string | null;
  recinto: string;
  elemento: string | null;
  x: number;
  y: number;
  orden: number;
  riesgo: number;
  /** Cómo se llegó a ese riesgo, en palabras. */
  riesgoDetalle: string;
  estado: EstadoPunto;
  aplazado: boolean;
  motivo: string | null;
  /** Segundo de la sesión en que se resolvió. */
  ms: number | null;
  /** Hallazgo que hizo agregar esta verificación. */
  porHallazgo: string | null;
  /** Hallazgo cuya reparación se comprueba aquí. Solo en una reinspección. */
  reparacion: string | null;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export type ResultadoMedicion = 'dentro' | 'fuera' | 'no_concluyente' | 'sin_tolerancia';

export interface Medicion {
  id: string;
  inspeccion: string;
  puntoPlan: string | null;
  hallazgo: string | null;
  tipo: TipoMedicion;
  /** Desvío de cada lectura, antes de cancelar el error del sensor. */
  lecturas: [number, number];
  /** Desvío real, en milímetros por metro. */
  valor: number;
  /** Cuánto puede equivocarse ese valor. */
  margen: number;
  /** Error propio del sensor que se canceló. */
  sesgo: number;
  /** Cuánto giró el celular entre las dos lecturas, en grados. Nulo si no tiene giroscopio. */
  giro: number | null;
  tolerancia: number | null;
  resultado: ResultadoMedicion;
  ms: number;
  cuando: string;
}

export interface Captura {
  id: string;
  inspeccion: string;
  puntoPlan: string | null;
  hallazgo: string | null;
  clave: string;
  ancho: number;
  alto: number;
  /** Contorno del daño que dibujó el inspector, en píxeles de la captura. */
  marca: Punto2D[] | null;
  /** Esquinas de la tarjeta de referencia, en píxeles. */
  tarjeta: Punto2D[] | null;
  /** Superficie real del daño, si había tarjeta. */
  areaM2: number | null;
  etapa: 'antes' | 'despues';
  ms: number;
  cuando: string;
}

export interface Cuadro {
  id: string;
  inspeccion: string;
  ms: number;
  clave: string;
  /** Cuánto cambió la escena respecto del anterior, de 0 a 1. */
  cambio: number;
  recinto: string | null;
}

export interface Tramo {
  id: string;
  inspeccion: string;
  desdeMs: number;
  hastaMs: number;
  clave: string;
  tipo: string;
  bytes: number;
}

export interface Turno {
  id: string;
  inspeccion: string;
  quien: 'inspector' | 'agente' | 'sistema';
  texto: string;
  ms: number;
  cuando: string;
  conversacion: string | null;
  /** Identifica la petición del servicio de voz, que puede llegar repetida. */
  clave: string | null;
  /** Decisión del agente que produjo este turno. */
  decision: string | null;
  /** Cuadros que vio el agente en este turno. */
  cuadros: string[];
  /** Lo que el inspector había hecho en la pantalla desde el turno anterior del agente. */
  acciones: string[];
}

/**
 * Algo que el inspector hizo en la pantalla, tal como llegó del celular. Se le cuenta al agente, queda
 * en la traza y permite repetir la visita.
 */
export interface Accion {
  /** La clave que le puso el celular. */
  id: string;
  inspeccion: string;
  quien: string;
  ms: number;
  cuando: string;
  tipo: string;
  datos: unknown;
  /** Qué pasó, en palabras. */
  resumen: string;
  /** Identificador de lo que se creó. Sin señal, el celular se refiere a ello por la clave. */
  creado: string | null;
  /** Lo que el agente puede citar. */
  fuente: Entrada | null;
}

// ───────────────────────── Hallazgos

export type EstadoHallazgo =
  | 'propuesto'
  | 'por_confirmar'
  | 'confirmado'
  | 'descartado'
  | 'enviado'
  | 'comprometido'
  | 'rechazado'
  | 'por_verificar'
  | 'cerrado';

export type OrigenHallazgo = 'guia' | 'inspector' | 'segunda_pasada' | 'responsable';

export interface Hallazgo {
  id: string;
  unidad: string;
  inspeccion: string;
  puntoPlan: string | null;
  punto: string | null;
  recinto: string;
  elemento: string | null;
  x: number;
  y: number;
  titulo: string;
  descripcion: string;
  justificacion: string;
  partida: Partida;
  severidad: Severidad;
  bloqueaEntrega: boolean;
  contraparte: string | null;
  plazoObjetivo: string | null;
  cantidad: number | null;
  unidadCantidad: 'm2' | 'm' | 'u' | null;
  origenCantidad: 'marca' | 'tipica' | 'agente' | 'responsable' | null;
  origen: OrigenHallazgo;
  /** De quién es el texto vigente. Lo que escribió el responsable no lo toca ningún agente. */
  redactadoPor: 'guia' | 'inspector' | 'revisor' | 'redactor' | 'responsable';
  estado: EstadoHallazgo;
  /** Por qué el responsable tiene que mirarlo con cuidado. Vacío si nada. */
  revisar: string[];
  motivoDescarte: string | null;
  reincidencias: number;
  /** Segundo de la sesión en que se vio. */
  ms: number | null;
  creado: string;
  actualizado: string;
}

export interface Evidencia {
  id: string;
  hallazgo: string;
  tipo: 'captura' | 'cuadro' | 'medicion' | 'tramo' | 'mensaje' | 'nota';
  /** Identificador de lo citado, o el texto si es una nota. */
  ref: string;
  desdeMs: number | null;
  hastaMs: number | null;
  etapa: 'antes' | 'despues';
}

export interface Estimacion {
  id: string;
  hallazgo: string;
  estado: 'calculada' | 'sin_precio' | 'no_corresponde';
  fila: string | null;
  cantidad: number | null;
  unitario: number | null;
  total: number | null;
  minimo: number | null;
  maximo: number | null;
  /** La cuenta escrita, o por qué no hay costo. */
  detalle: string;
  /** Quién eligió la fila. */
  elegidaPor: 'agente' | 'base' | 'responsable' | null;
  costoReal: number | null;
}

// ───────────────────────── Expediente, envíos y mensajes

export interface Expediente {
  id: string;
  unidad: string;
  inspeccion: string;
  estado: 'en_revision' | 'aprobado';
  resumen: string;
  /** Quién escribió el resumen: el agente, o la plantilla si el agente no estaba disponible. */
  redactadoPor: 'agente' | 'plantilla';
  /** Lo que no se pudo hacer al armarlo, por ejemplo una parte del video que nadie revisó. */
  observaciones: string[];
  /** Los hallazgos en el orden en que quedaron numerados al aprobarlo. Vacío mientras se revisa. */
  orden: string[];
  incluirCostos: boolean;
  aprobado: { por: string; cuando: string } | null;
  creado: string;
}

export type EstadoEnvio = 'pendiente' | 'enviado' | 'fallido' | 'respondido' | 'completo' | 'escalado';

export interface Envio {
  id: string;
  expediente: string;
  unidad: string;
  contraparte: string;
  /** Código que viaja en cada mensaje para reconocer la respuesta. */
  codigo: string;
  canal: NombreCanal;
  hallazgos: string[];
  estado: EstadoEnvio;
  insistencias: number;
  aclaraciones: number;
  /** Fecha que le propusimos para salir de un tope, mientras no contesta. */
  propuesta: PropuestaFecha | null;
  /** Cuántas veces se le ha propuesto otra fecha. */
  propuestas: number;
  /** Última vez que le escribimos. */
  ultimoContacto: string | null;
  documento: string | null;
  creado: string;
}

export interface PropuestaFecha {
  fecha: string;
  hallazgos: string[];
  motivo: string;
}

export interface Adjunto {
  nombre: string;
  tipo: string;
  /** Dónde quedó guardado. Nulo mientras no se ha traído del servicio de mensajería. */
  clave: string | null;
  bytes: number;
  /** De dónde traerlo, si el mensaje llegó sin él. */
  url?: string;
  /** Lo que dice, si es un audio. */
  transcripcion?: string;
}

/** Para qué se escribió un mensaje. */
export type MotivoMensaje =
  | 'primero'
  | 'insistir'
  | 'sostener'
  | 'retirar'
  | 'proponer'
  | 'recordar'
  | 'atraso'
  | 'reabrir'
  | 'responder'
  | 'aclarar';

export interface Mensaje {
  id: string;
  envio: string | null;
  contraparte: string | null;
  direccion: 'entrante' | 'saliente';
  canal: NombreCanal;
  de: string;
  para: string;
  asunto: string | null;
  texto: string;
  adjuntos: Adjunto[];
  /** El mensaje tal como llegó. */
  original: string | null;
  estado: 'por_enviar' | 'enviado' | 'fallido' | 'por_leer' | 'leido' | 'ambiguo' | 'sin_asignar';
  /** Para qué lo escribimos. Nulo si es entrante. */
  motivo: MotivoMensaje | null;
  /** Lo que el agente entendió, en una frase. */
  entendido: string | null;
  error: string | null;
  /** Canales que ya lo rechazaron. */
  descartados: NombreCanal[];
  /** Con qué decisión del agente se escribió o se leyó. */
  decision: string | null;
  /** Identificador que le puso el servicio de mensajería. */
  externo: string | null;
  redactadoPor: 'agente' | 'plantilla' | 'persona' | 'contraparte';
  /** Versión con formato, para el correo. */
  html: string | null;
  /** Hallazgos de los que van fotos. */
  fotosDe: string[];
  cuando: string;
}

export interface Compromiso {
  id: string;
  hallazgo: string;
  envio: string;
  contraparte: string;
  unidad: string;
  fecha: string;
  bloque: 'manana' | 'tarde' | 'dia';
  estado: 'vigente' | 'reemplazado' | 'cumplido' | 'atrasado';
  mensaje: string | null;
  creado: string;
}

// ───────────────────────── Traza (D17)

export type NombreAgente = 'guia' | 'revisor' | 'redactor' | 'coordinador';

/** Algo que el modelo recibió de verdad. Lo anota el arnés, no el modelo. */
export interface Entrada {
  ref: string;
  tipo:
    | 'turno'
    | 'cuadro'
    | 'captura'
    | 'medicion'
    | 'punto'
    | 'plan'
    | 'hallazgo'
    | 'costo'
    | 'mensaje'
    | 'compromiso'
    | 'envio';
  /** Qué es, para leerlo sin abrirlo. */
  detalle: string;
  ms?: number;
}

export interface LlamadaHerramienta {
  nombre: string;
  argumentos: unknown;
  resultado: unknown;
  error: boolean;
  ms: number;
}

export interface UsoModelo {
  entrada: number;
  salida: number;
  cacheLeida: number;
  cacheEscrita: number;
}

export interface Caso {
  unidad?: string;
  inspeccion?: string;
  hallazgo?: string;
  envio?: string;
  mensaje?: string;
}

export interface Decision {
  id: string;
  cuando: string;
  agente: NombreAgente;
  paso: string;
  caso: Caso;
  entradas: Entrada[];
  conclusion: string;
  confianza: 'alta' | 'media' | 'baja' | null;
  fundamento: string;
  /** Cuáles de las entradas dice haber usado. Ya validadas. */
  citas: string[];
  /** Lo que citó y no estaba entre las entradas. El arnés no lo acepta, pero deja constancia. */
  citasRechazadas: string[];
  herramientas: LlamadaHerramienta[];
  /** Hasta que empezó a responder. Importa en el Guía. */
  primeraPalabraMs: number | null;
  duracionMs: number;
  uso: UsoModelo;
  /** En dólares, como cobran los servicios. */
  costoModelo: number;
  costoServicios: number;
  modelo: string;
  versionInstrucciones: string;
  versionBase: string;
  /** `en_curso` se escribe al partir: si el servidor se cae a la mitad, la fila queda así. */
  fin: 'en_curso' | 'ok' | 'limite' | 'error' | 'negativa';
  error: string | null;
}

/** Qué pasó después con cada cosa que decidió el agente. Parte pendiente. */
export interface Desenlace {
  id: string;
  decision: string | null;
  hallazgo: string | null;
  mensaje: string | null;
  campo: string;
  propuesto: string;
  final: string | null;
  resultado: 'pendiente' | 'confirmado' | 'corregido' | 'descartado';
  quien: string | null;
  motivo: string | null;
  cuando: string;
}

export interface Evento {
  n: number;
  cuando: string;
  quien: string;
  tabla: string;
  id: string;
  que: string;
  antes: unknown;
  despues: unknown;
}

export interface Acceso {
  id: string;
  cuando: string;
  quien: string;
  rol: Rol;
  recurso: string;
  enlace: string | null;
}

export interface Enlace {
  id: string;
  tipo: 'inspector' | 'contraparte';
  /** Inspección o envío al que da acceso. */
  alcance: string;
  para: string;
  vence: string;
  revocado: boolean;
  /** Celular al que quedó atado. */
  dispositivo: string | null;
  abierto: string | null;
}

export interface Tarea {
  id: string;
  tipo: string;
  /** Evita programar dos veces lo mismo. */
  clave: string;
  cuando: string;
  datos: Record<string, unknown>;
  intentos: number;
  estado: 'pendiente' | 'corriendo' | 'hecha' | 'fallida';
  error: string | null;
}

/** Algo que espera a una persona. */
export interface Aviso {
  id: string;
  tipo:
    | 'sin_asignar'
    | 'ambiguo'
    | 'rechazo'
    | 'sin_respuesta'
    | 'atraso'
    | 'envio_fallido'
    | 'falta_acceso'
    | 'agente_fallo'
    | 'tope'
    | 'reincidencia';
  titulo: string;
  detalle: string;
  caso: Caso;
  /** Referencia a FALTA.md cuando lo que falta es un acceso. */
  falta: string | null;
  creado: string;
  resuelto: { por: string; cuando: string; como: string } | null;
}
