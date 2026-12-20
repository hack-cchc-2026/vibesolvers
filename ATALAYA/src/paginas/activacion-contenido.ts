// Los textos de /activacion: las etapas de la implementación, el reparto de tareas, las preguntas
// de un cliente y qué está listo hoy. Resume docs/producto.md y docs/activacion.md: si algo cambia
// allá (costos, plazos, estado de una integración), cambia también aquí.

import type { TipoImportacion } from "../dominio/importacion.ts";

type Equipo = "atalaya" | "postventa" | "ti";

export const NOMBRE_EQUIPO: Readonly<Record<Equipo, string>> = {
  atalaya: "Equipo de ATALAYA",
  postventa: "Tu equipo de postventa",
  ti: "Tu área de TI",
};

export interface EtapaActivacion {
  id: string;
  titulo: string;
  cuando: string;
  quien: readonly Equipo[];
  resumen: string;
  pasos: readonly string[];
  /** Cómo se sabe que la etapa quedó bien hecha. */
  comprobar: string;
  enlace?: { texto: string; href: string };
  /** Los requisitos de src/dominio/requisitos.ts que pertenecen a la etapa. */
  requisitos: readonly string[];
}

export const ETAPAS: readonly EtapaActivacion[] = [
  {
    id: "instalacion",
    titulo: "Preparar tu instalación",
    cuando: "Días 1 y 2",
    quien: ["atalaya"],
    resumen:
      "Una instalación propia, con su dirección web y sus datos separados de otros clientes.",
    pasos: [
      "Creamos tu dirección web y tu base de datos. Puede ser un subdominio tuyo.",
      "Configuramos el agente de voz con el nombre, la voz y el aviso de grabación que elijas.",
      "Tú decides a nombre de quién quedan las cuentas de Cloudflare y ElevenLabs. Recomendamos que sean de tu empresa.",
    ],
    comprobar: "Abres tu dirección, entras al inicio y completas la llamada guionada.",
    enlace: { texto: "Probar la llamada guionada", href: "/llamada?prueba" },
    requisitos: ["secretos"],
  },
  {
    id: "datos",
    titulo: "Cargar tus datos",
    cuando: "Días 1 a 4",
    quien: ["postventa"],
    resumen:
      "Planillas que exportas desde Excel, Google Sheets o tu ERP. Parte por las cuatro primeras.",
    pasos: [],
    comprobar:
      "«Con qué trabaja el agente» muestra tus proyectos, tu equipo y tus unidades, sin los del demo.",
    requisitos: ["catalogo", "unidades", "conexiones", "autorizaciones", "guardia"],
  },
  {
    id: "acceso",
    titulo: "Dar acceso a tu equipo",
    cuando: "Días 3 y 4",
    quien: ["ti", "atalaya"],
    resumen: "Cada persona usa su cuenta de Google Workspace o Microsoft 365 y ve lo de su rol.",
    pasos: [
      "Nos entregas la lista de correos con su rol.",
      "TI conecta Google Workspace o Microsoft 365 con Cloudflare Access. Si no los usas, llega un código por correo.",
      "Clientes y subcontratistas no necesitan cuenta: reciben un enlace firmado que vence.",
    ],
    comprobar:
      "Entras con tu correo y arriba dice tu rol. Alguien sin rol ve un aviso que explica a quién pedirlo.",
    requisitos: ["acceso_configurado", "acceso_por_rol", "proteccion_paneles"],
  },
  {
    id: "telefono",
    titulo: "Conectar tu teléfono",
    cuando: "Día 5",
    quien: ["postventa", "ti"],
    resumen:
      "Mantienes tu número. El agente toma las llamadas que tu equipo no alcanza a contestar.",
    pasos: [],
    comprobar:
      "Llamas a tu número, no contestas y responde el agente. El caso aparece en la agenda.",
    enlace: { texto: "Abrir la agenda", href: "/agenda" },
    requisitos: ["telefonia"],
  },
  {
    id: "observacion",
    titulo: "Partir en observación",
    cuando: "Día 5 y semanas 1 y 2",
    quien: ["postventa"],
    resumen:
      "El agente atiende y registra. Ningún aviso sale a clientes, técnicos ni constructora.",
    pasos: [
      "La jefatura pasa a observación con su motivo. Hoy se activa por la API (POST /api/gobernanza) y queda en el registro de Gobernanza.",
      "Los ejecutivos revisan cada caso: destinatarios, mensajes y que no se mezclen torres.",
      "Gerencia y asesoría legal aprueban quién ve los datos y cuánto se guardan.",
    ],
    comprobar: "Los avisos propuestos quedan bloqueados por el modo observación. Nada sale.",
    enlace: { texto: "Ver el modo y el registro", href: "/gobernanza" },
    requisitos: ["reinicio_deshabilitado", "politica_datos", "pausa"],
  },
  {
    id: "piloto",
    titulo: "Probar en un edificio y ampliar",
    cuando: "Semana 2 o 3",
    quien: ["postventa", "ti", "atalaya"],
    resumen: "Los avisos reales se habilitan edificio por edificio, con los canales ya probados.",
    pasos: [
      "Conectamos SMS o WhatsApp. WhatsApp exige verificar la empresa en Meta, y eso toma días o semanas.",
      "Envías una prueba a un destinatario interno y marcas la telefonía como verificada.",
      "La jefatura pasa a piloto por la API y habilita un solo edificio.",
      "Amplías según lo que muestran el panel y la traza.",
    ],
    comprobar:
      "La persona de prueba recibe el mensaje y el envío queda registrado con su estado real.",
    enlace: { texto: "Probar un canal", href: "/gobernanza" },
    requisitos: ["proveedor_mensajeria", "prueba_interna", "limites"],
  },
];

/** Para qué sirve cada planilla, en el orden en que conviene cargarlas. */
export const PLANILLAS: Readonly<Record<TipoImportacion, { nombre: string; para: string }>> = {
  proyectos: {
    nombre: "Proyectos",
    para: "Edificios y condominios, con su dirección, su constructora y las fechas que fijan los plazos de garantía.",
  },
  equipo: {
    nombre: "Equipo",
    para: "Técnicos y jefatura, con sus especialidades y días de trabajo. Decide a quién se asigna cada caso.",
  },
  subcontratos: {
    nombre: "Subcontratos",
    para: "Qué empresa responde por cada partida en cada proyecto y hasta cuándo.",
  },
  unidades: {
    nombre: "Unidades",
    para: "Los departamentos válidos de cada torre, y su entrega si difiere de la del proyecto.",
  },
  contactos: {
    nombre: "Contactos autorizados",
    para: "A quién se puede avisar de forma preventiva, por qué canal y quién pidió que no lo contacten.",
  },
  preferencias: {
    nombre: "Preferencias",
    para: "El canal y el horario que prefiere cada unidad.",
  },
  mudanzas: {
    nombre: "Mudanzas",
    para: "Entradas y salidas que pueden obligar a mover una visita.",
  },
  conexiones: {
    nombre: "Conexiones del edificio",
    para: "Qué departamentos comparten una instalación, con quién lo validó. Sin esto no hay avisos preventivos.",
  },
  responsables: {
    nombre: "Responsables por edificio",
    para: "Administración, guardia y respaldo que reciben una alerta de emergencia.",
  },
  turnos: {
    nombre: "Turnos",
    para: "Quién está de guardia y en qué horario.",
  },
};

export const CAMINOS_TELEFONO: readonly { titulo: string; detalle: string }[] = [
  {
    titulo: "Desviar tu número actual (recomendado para partir)",
    detalle:
      "Marca <code>**61*número#</code> para desviar solo si nadie contesta, o <code>**21*número#</code> para desviar siempre. Se anula con <code>##61#</code> o <code>##21#</code>. En una central telefónica lo configura su proveedor.",
  },
  {
    titulo: "Un número chileno nuevo",
    detalle:
      "Se contrata en Twilio y se conecta al agente. Pide documentos de la empresa y domicilio en Chile, así que conviene iniciarlo días antes.",
  },
  {
    titulo: "Tu troncal SIP",
    detalle: "Si ya tienes central IP o contrato de troncal, se apunta al agente de voz.",
  },
];

export const ROLES_ACCESO: readonly { rol: string; ve: string; entra: string }[] = [
  {
    rol: "Ejecutivo de postventa",
    ve: "Todas las pantallas. Aprueba avisos, sigue casos y responde el chat.",
    entra: "Cuenta de la empresa",
  },
  {
    rol: "Jefatura de postventa",
    ve: "Todas las pantallas. Además cambia el modo, pausa, publica reglas e importa datos.",
    entra: "Cuenta de la empresa",
  },
  {
    rol: "Constructora",
    ve: "Sus solicitudes y su chat con postventa.",
    entra: "Cuenta o código por correo",
  },
  {
    rol: "Administración del edificio",
    ve: "Incidentes: valida conexiones y acusa recibo de las alertas.",
    entra: "Cuenta o código por correo",
  },
  {
    rol: "Técnico",
    ve: "Su teléfono, las órdenes, el cierre de visitas y los incidentes.",
    entra: "Cuenta de la empresa",
  },
  {
    rol: "Cliente y subcontratista externo",
    ve: "Solo su conversación o su orden.",
    entra: "Enlace firmado que vence",
  },
];

/** Quién hace qué durante la implementación. */
export const TAREAS: Readonly<Record<Equipo, readonly string[]>> = {
  atalaya: [
    "Crear la instalación y la dirección web",
    "Configurar el agente de voz",
    "Conectar Access, el número y la mensajería junto a TI",
    "Actualizar el sistema y ayudar a recuperar datos",
  ],
  postventa: [
    "Exportar las planillas y corregir lo que marque el validador",
    "Definir quién entra y con qué rol",
    "Activar el desvío del número",
    "Aprobar el paso a observación y a piloto",
  ],
  ti: [
    "Conectar Google Workspace o Microsoft 365",
    "Administrar las cuentas de los proveedores y sus claves",
    "Configurar el desvío en la central telefónica, si hay una",
    "Vigilar la disponibilidad del sistema",
  ],
};

/** Las preguntas de una inmobiliaria antes de partir (respuestas de docs/producto.md). */
export const PREGUNTAS: readonly (readonly [string, string])[] = [
  [
    "¿Qué producto recibo?",
    "Un agente de voz que atiende en tu número y una aplicación web propia con la agenda, los incidentes, la bandeja de la constructora, el chat, el panel y la traza de cada decisión. Incluye la instalación, la documentación y el soporte.",
  ],
  [
    "¿Tengo que descargar o instalar algo?",
    "No. Se usa desde el navegador, en el computador o el celular. Las planillas se suben en esta misma página.",
  ],
  [
    "¿Dónde se hospeda?",
    "En Cloudflare, en una instalación solo para tu empresa. La voz corre en ElevenLabs. Ninguna consulta cruza datos con otra inmobiliaria.",
  ],
  [
    "¿Cómo accede mi equipo?",
    "Con tu dirección web y la cuenta que ya usan: Google Workspace, Microsoft 365 o un código por correo. Cada rol ve lo que le corresponde.",
  ],
  [
    "¿Qué información debo entregar?",
    "Para partir: proyectos, equipo, subcontratos y unidades, más la lista de correos con su rol. Los contactos autorizados, las conexiones del edificio y los turnos se pueden sumar después.",
  ],
  [
    "¿Cómo conecto mi número?",
    "Con un desvío desde tu número actual, primero solo si nadie contesta. Así tu equipo atiende como siempre y el agente toma lo que se pierde.",
  ],
  [
    "¿Se conecta con mi ERP, mi CRM o mi correo?",
    "Hoy los datos entran por planillas CSV que exportas desde tu sistema. Cada visita genera un archivo de calendario que sirve en Gmail, Outlook o Apple. La sincronización automática con un ERP y el envío de correos todavía no están integrados.",
  ],
  [
    "¿Qué hace TI?",
    "Conecta el inicio de sesión de la empresa, administra las cuentas de los proveedores y, si tienes central telefónica, configura el desvío. El equipo de ATALAYA acompaña cada paso.",
  ],
  [
    "¿Cómo compruebo que funciona?",
    "Cada etapa termina con una comprobación concreta. Antes de enviar avisos reales, cada canal se prueba de punta a punta con un destinatario interno.",
  ],
  [
    "¿Cuánto cuesta operarlo?",
    "Los servicios suman cerca de US$ 203 al mes para 300 llamadas de 4 minutos, 600 SMS, 400 WhatsApp y 15 usuarios. Es una estimación con precios publicados en diciembre de 2026, sin IVA; el rango va de US$ 180 a 250. Los minutos de voz y los SMS son lo que más pesa.",
  ],
  [
    "¿Y si algo falla?",
    "Si el agente no responde, el desvío devuelve la llamada a una persona. La jefatura puede pausar todas las salidas desde Gobernanza en cualquier momento, y volver a observación por la API.",
  ],
];

type Disponibilidad = "operativo" | "configurar" | "simulado" | "pendiente";

export const NOMBRE_DISPONIBILIDAD: Readonly<Record<Disponibilidad, readonly [string, string]>> = {
  operativo: ["Operativo", "ok"],
  configurar: ["Requiere configuración", "alerta"],
  simulado: ["Simulado en la demostración", "curso"],
  pendiente: ["Por integrar", ""],
};

/** Qué funciona hoy y qué no (docs/producto.md, sección 12). */
export const DISPONIBILIDAD: readonly (readonly [Disponibilidad, readonly string[]])[] = [
  [
    "operativo",
    [
      "Agente de voz con límites y cierre con motivo",
      "Incidentes, bandeja de la constructora y ruta de gas",
      "Modos, pausas y reglas versionadas",
      "Datos propios por CSV",
      "Chat con revisión de fotos",
      "Respaldo completo en JSON",
    ],
  ],
  [
    "configurar",
    [
      "Acceso por rol con la cuenta de la empresa",
      "SMS y WhatsApp con Twilio",
      "Tu número de teléfono",
    ],
  ],
  [
    "simulado",
    ["La llamada telefónica al técnico", "Los envíos en modo demo", "Los datos del clima"],
  ],
  [
    "pendiente",
    [
      "Correo saliente",
      "Sincronización automática con un ERP",
      "El manual de uso propio de cada proyecto",
    ],
  ],
];
