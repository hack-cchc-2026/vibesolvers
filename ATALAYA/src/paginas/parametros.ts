// El nombre legible de los parámetros de las reglas versionadas (los ids viven en
// dominio/reglas.ts). Un parámetro sin nombre se muestra con su id, sin guiones bajos.

const NOMBRES: Readonly<Record<string, string>> = {
  duracion_aviso_min: "Aviso de llamada larga (min)",
  duracion_max_min: "Duración máxima (min)",
  tools_max: "Acciones por conversación",
  tools_por_minuto_max: "Acciones por minuto",
  errores_consecutivos_max: "Fallas técnicas seguidas",
  datos_invalidos_max: "Datos inválidos",
  busquedas_max: "Búsquedas de horario",
  agendar_max: "Intentos de agendar (cada uno llama a un técnico)",
  contactos_tecnico_max: "Solicitudes de contacto",
  derivaciones_max: "Derivaciones",
  reclamos_nuevos_max: "Avisos nuevos por conversación",
  manual_max: "Consultas al manual",
  costo_max_usd: "Gasto estimado por conversación (US$)",
  llamadas_tecnico_dia_max: "Llamadas a técnicos por día",
  conversaciones_dia_max: "Conversaciones por día (luego, modo mínimo)",
  reclamos_unidad_dia_max: "Avisos de una misma unidad por día",
  conversaciones_llamante_dia_max: "Llamadas de un mismo número por día",
  falla_global_umbral: "Fallas para entrar en modo degradado",
  falla_global_ventana_min: "Ventana del modo degradado (min)",
  aprobar_accion: "Aprobar acción",
  descartar_accion: "Descartar acción",
  registrar_respuesta_contacto: "Registrar respuesta de contacto",
  verificar_telefonia: "Verificar telefonía",
  aprobar_campana: "Aprobar campaña",
  editar_protocolos: "Editar protocolos de la llamada",
};

export function nombreParametro(id: string): string {
  const nombre = NOMBRES[id] ?? id.replaceAll("_", " ");
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}
