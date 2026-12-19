// Fechas en hora de Chile, sin librerías: el Worker corre en UTC.

export const ZONA = "America/Santiago";

export interface PartesLocales {
  anio: number;
  mes: number; // 1-12
  dia: number;
  hora: number;
  minuto: number;
  diaSemana: number; // 0 = domingo
}

const formatoPartes = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  weekday: "short",
});

const DIAS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function partesLocales(fecha: Date): PartesLocales {
  const p: Record<string, string> = {};
  for (const { type, value } of formatoPartes.formatToParts(fecha)) p[type] = value;
  return {
    anio: Number(p.year),
    mes: Number(p.month),
    dia: Number(p.day),
    hora: Number(p.hour),
    minuto: Number(p.minute),
    diaSemana: DIAS_EN.indexOf(p.weekday ?? ""),
  };
}

function desfaseMinutos(fecha: Date): number {
  const p = partesLocales(fecha);
  const comoUtc = Date.UTC(p.anio, p.mes - 1, p.dia, p.hora, p.minuto);
  return Math.round((comoUtc - Math.floor(fecha.getTime() / 60000) * 60000) / 60000);
}

/** El instante (UTC) que corresponde a una hora local de Chile. */
export function desdeLocal(anio: number, mes: number, dia: number, hora: number): Date {
  const supuesto = Date.UTC(anio, mes - 1, dia, hora);
  let fecha = new Date(supuesto - desfaseMinutos(new Date(supuesto)) * 60000);
  // Segunda pasada por si el cambio de horario cae entre medio.
  fecha = new Date(supuesto - desfaseMinutos(fecha) * 60000);
  return fecha;
}

/** Día local `n` días después de `fecha` (n puede ser 0). */
export function diaLocal(fecha: Date, n: number): { anio: number; mes: number; dia: number; diaSemana: number } {
  const p = partesLocales(fecha);
  const base = new Date(Date.UTC(p.anio, p.mes - 1, p.dia + n));
  return {
    anio: base.getUTCFullYear(),
    mes: base.getUTCMonth() + 1,
    dia: base.getUTCDate(),
    diaSemana: base.getUTCDay(),
  };
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function horaHablada(hora: number): string {
  if (hora === 12) return "las 12 del día";
  if (hora < 12) return `las ${hora} de la mañana`;
  return `las ${hora - 12} de la tarde`;
}

/** «mañana martes 22 de diciembre a las 10 de la mañana», listo para que el agente lo lea. */
export function cuandoHablado(inicio: Date, ahora: Date): string {
  const p = partesLocales(inicio);
  const hoy = diaLocal(ahora, 0);
  const manana = diaLocal(ahora, 1);
  const fecha = `${DIAS[p.diaSemana]} ${p.dia} de ${MESES[p.mes - 1]}`;
  let prefijo = `el ${fecha}`;
  if (p.anio === hoy.anio && p.mes === hoy.mes && p.dia === hoy.dia) prefijo = `hoy ${fecha}`;
  else if (p.anio === manana.anio && p.mes === manana.mes && p.dia === manana.dia) prefijo = `mañana ${fecha}`;
  return `${prefijo} a ${horaHablada(p.hora)}`;
}

export function nombreDia(diaSemana: number): string {
  return DIAS[diaSemana] ?? "";
}

export function nombreMes(mes: number): string {
  return MESES[mes - 1] ?? "";
}
