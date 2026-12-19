// Los valores iniciales de las reglas de operación, mientras la empresa no indique otros. Son
// configurables: la jefatura publica versiones nuevas en /gobernanza (src/dominio/reglas.ts).

import type { ContenidoRegla } from "../dominio/reglas.ts";

export const REGLAS_INICIALES: readonly ContenidoRegla[] = [
  {
    id: "agenda_equipo_propio",
    nombre: "Agenda automática con el equipo propio",
    disparador: "Caso que necesita inspección y lo atiende un técnico del equipo de postventa",
    datos_minimos:
      "Folio registrado, unidad verificada, especialidad y hora elegida por el residente",
    exclusiones: "Casos fuera de plazo legal, mal uso reconocido o resueltos en la llamada",
    accion:
      "El agente ofrece horas, el técnico acepta esa misma hora y la reserva se guarda antes de confirmar",
    aprobador: "Ninguno adicional: la regla ya autoriza la visita",
    responsable: "Jefatura de postventa",
    plazo_interno: "Mismo día hábil",
    alternativa:
      "Si el técnico declina se ofrece otro habilitado; tras los reintentos, seguimiento de la jefatura",
    cierre: "Visita realizada y cierre del técnico",
    parametros: { intentos_antes_de_escalar: 2 },
  },
  {
    id: "agenda_recurso_constructora",
    nombre: "Agenda con recursos de la constructora",
    disparador: "La partida la atiende un subcontratista que responde a través de la constructora",
    datos_minimos: "Solicitud aceptada por la constructora para ese caso o su incidente",
    exclusiones: "Solicitud enviada, con antecedentes pedidos o declinada",
    accion:
      "Mientras la constructora decide se anotan las preferencias del residente; al aceptar se pide la hora al técnico",
    aprobador: "Constructora (acepta atender el caso)",
    responsable: "Ejecutivo de postventa",
    plazo_interno: "Revisar la solicitud sin respuesta al día hábil siguiente",
    alternativa: "Si declina, el caso vuelve a postventa con un responsable",
    cierre: "Visita realizada o solicitud declinada con motivo",
    parametros: { horas_sin_respuesta: 24 },
  },
  {
    id: "derivacion_constructora",
    nombre: "Derivación a la constructora",
    disparador:
      "La pauta indica inspección física, el destinatario está identificado y los antecedentes mínimos están completos",
    datos_minimos:
      "Síntoma, ubicación, evolución, riesgo, pruebas hechas u omitidas, partida y vigencia preliminar",
    exclusiones:
      "Falta de datos por sí sola; casos de administración o del equipo propio; riesgo inmediato (va por emergencia)",
    accion:
      "Enviar una única solicitud justificada por incidente, sin datos personales innecesarios",
    aprobador: "Ninguno adicional si se cumplen las tres condiciones",
    responsable: "Ejecutivo de postventa",
    plazo_interno: "Al registrar el caso",
    alternativa:
      "Si faltan antecedentes, preguntar lo que falte; si hay contradicción, revisión humana con una pregunta concreta",
    cierre: "La constructora acepta, pide antecedentes o declina",
    parametros: {},
  },
  {
    id: "contacto_preventivo_conexion",
    nombre: "Contacto preventivo por conexión física comprobada",
    disparador:
      "Filtración activa en una unidad conectada por una instalación validada con otras unidades",
    datos_minimos:
      "Tabla de conexiones validada (fuente, fecha), misma torre, destinatario verificado",
    exclusiones:
      "Número de departamento sin conexión validada; otra torre; unidades que rechazaron contacto",
    accion: "Proponer un aviso directo a las unidades identificadas, sin identificar al vecino",
    aprobador: "Ejecutivo de postventa valida destinatarios y mensaje",
    responsable: "Ejecutivo de postventa",
    plazo_interno: "Mismo día",
    alternativa: "Sin mapa, pedir a administración que delimite el alcance",
    cierre:
      "Respuesta registrada (confirma daño, no observa daño) o reintentos agotados con seguimiento",
    parametros: { reintentos_max: 2 },
  },
  {
    id: "aviso_administracion_alcance",
    nombre: "Aviso a administración por instalación común o alcance incierto",
    disparador: "Instalación común, varias unidades o falta el mapa de conexiones",
    datos_minimos: "Proyecto, torre, recinto y el síntoma, sin datos personales",
    exclusiones: "Contactar residentes sin una aprobación específica",
    accion: "Pedir a administración que delimite el alcance o valide la conexión",
    aprobador: "Canal institucional habilitado por postventa",
    responsable: "Ejecutivo de postventa",
    plazo_interno: "Mismo día",
    alternativa: "Si administración no responde, seguimiento del ejecutivo",
    cierre: "Administración confirma o descarta el alcance",
    parametros: {},
  },
  {
    id: "emergencia_gas",
    nombre: "Ruta de emergencia (posible fuga de gas u otro incidente crítico)",
    disparador: "Olor a gas u otro riesgo inmediato declarado",
    datos_minimos: "Proyecto y unidad (o el recinto común); nada más es requisito",
    exclusiones: "Ninguna: no espera fotos, garantía, aprobación comercial ni vecinos",
    accion:
      "Interrumpir el flujo ordinario y activar el protocolo aprobado del edificio: emergencia, administración y guardia",
    aprobador: "Protocolo aprobado previamente: no espera autorización caso a caso",
    responsable: "Guardia de postventa del turno",
    plazo_interno: "Inmediato; acuse dentro de los minutos configurados",
    alternativa:
      "Sin acuse, el respaldo configurado; sin protocolo, bloquear y escalar a una persona sin afirmar avisos",
    cierre: "Acuse registrado y emergencia controlada según el protocolo",
    parametros: { minutos_acuse: 5 },
  },
  {
    id: "conversacion_sin_promesas",
    nombre: "Límites de la conversación",
    disparador: "Toda conversación del agente",
    datos_minimos: "Interlocutor verificado antes de revelar información del caso",
    exclusiones:
      "Prometer visitas pendientes, plazos, reparaciones, cobertura, pagos o compensaciones; atribuir culpa",
    accion:
      "Comunicar solo hechos respaldados por operaciones exitosas: registrado, recibido por una persona, en atención",
    aprobador: "Jefatura de postventa (publica los textos)",
    responsable: "Jefatura de postventa",
    plazo_interno: "No aplica",
    alternativa: "Si falla el registro, no inventar folio y ofrecer un canal humano verificado",
    cierre: "No aplica",
    parametros: {},
  },
];

/**
 * Qué reglas de operación gobiernan cada tool: la traza cita su versión vigente en cada intento
 * («id@vN»). Las tools que no están aquí quedan con los límites de la conversación.
 */
const REGLAS_POR_TOOL: Readonly<Record<string, readonly string[]>> = {
  "/tools/registrar-reclamo": [
    "conversacion_sin_promesas",
    "derivacion_constructora",
    "emergencia_gas",
  ],
  "/tools/buscar-disponibilidad": [
    "conversacion_sin_promesas",
    "agenda_equipo_propio",
    "agenda_recurso_constructora",
  ],
  "/tools/agendar-visita": ["agenda_equipo_propio", "agenda_recurso_constructora"],
};

export function reglasDeLaTool(ruta: string): readonly string[] {
  return REGLAS_POR_TOOL[ruta] ?? ["conversacion_sin_promesas"];
}
