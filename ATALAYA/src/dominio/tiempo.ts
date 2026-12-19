// Fechas en hora de Chile, sin librerías: el Worker corre en UTC.

const ZONA = "America/Santiago";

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
export function diaLocal(
  fecha: Date,
  n: number,
): { anio: number; mes: number; dia: number; diaSemana: number } {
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
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
/** El nombre del mes siguiente al de esa fecha, en hora de Chile («enero» si es diciembre). */
export function mesSiguiente(fecha: Date): string {
  return MESES[partesLocales(fecha).mes % 12] ?? "";
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function horaHablada(hora: number): string {
  if (hora === 12) return "las 12 del día";
  if (hora < 12) return `las ${hora} de la mañana`;
  return `las ${hora - 12} de la tarde`;
}

/** «mañana martes 22 de diciembre a las 10 de la mañana», listo para que el agente lo lea. */
export function cuandoHablado(inicio: Date, ahora: Date): string {
  return `${fechaHablada(inicio, ahora)} a ${horaHablada(partesLocales(inicio).hora)}`;
}

/** «mañana martes 22 de diciembre», «el lunes 28 de diciembre». */
export function fechaHablada(fecha: Date, ahora: Date): string {
  const p = partesLocales(fecha);
  const hoy = diaLocal(ahora, 0);
  const manana = diaLocal(ahora, 1);
  const texto = `${DIAS[p.diaSemana]} ${p.dia} de ${MESES[p.mes - 1]}`;
  if (p.anio === hoy.anio && p.mes === hoy.mes && p.dia === hoy.dia) return `hoy ${texto}`;
  if (p.anio === manana.anio && p.mes === manana.mes && p.dia === manana.dia)
    return `mañana ${texto}`;
  return `el ${texto}`;
}

/** «10 de marzo de 2028» a partir de "2028-03-10". */
export function fechaLarga(iso: string): string {
  const [anio = 0, mes = 1, dia = 1] = iso.split("-").map(Number);
  return `${dia} de ${MESES[mes - 1] ?? ""} de ${anio}`;
}

/** Sin tildes ni mayúsculas, solo letras, números y espacios simples. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const DIAS_SIN_TILDE = DIAS.map(normalizar);

/**
 * El día que pidió la persona, como días desde hoy (0 = hoy), o null si no se entiende.
 * Entiende «hoy», «mañana», «pasado mañana», un día de la semana («el miércoles» es el
 * próximo, nunca hoy), «23», «23 de diciembre», «23/12» y «2026-12-23».
 */
export function resolverDia(pedido: string, ahora: Date, maxDias = 60): number | null {
  const t = normalizar(pedido);
  if (!t) return null;
  const iso = /(\d{4}) (\d{1,2}) (\d{1,2})/.exec(t);
  const numerico = /\b(\d{1,2})\b(?:(?: de)? (?:(\d{1,2})\b|([a-z]+)))?/.exec(t);
  let dia: number | null = null;
  let mes: number | null = null;
  if (iso) {
    mes = Number(iso[2]);
    dia = Number(iso[3]);
  } else if (numerico) {
    dia = Number(numerico[1]);
    if (numerico[2]) mes = Number(numerico[2]);
    else if (numerico[3]) {
      const i = MESES.indexOf(numerico[3]);
      if (i >= 0) mes = i + 1;
    }
  }
  if (dia !== null && dia >= 1 && dia <= 31) {
    for (let n = 0; n < maxDias; n++) {
      const d = diaLocal(ahora, n);
      if (d.dia === dia && (mes === null || d.mes === mes)) return n;
    }
    return null;
  }
  if (/\bpasado manana\b/.test(t)) return 2;
  // «en la mañana» es el horario, no el día: se quita antes de buscar «mañana».
  if (/\bmanana\b/.test(t.replace(/\b(en|por|de|a) la manana\b/g, ""))) return 1;
  if (/\bhoy\b/.test(t)) return 0;
  const semana = DIAS_SIN_TILDE.findIndex((nombre) => new RegExp(`\\b${nombre}\\b`).test(t));
  if (semana >= 0) {
    const hoy = diaLocal(ahora, 0).diaSemana;
    return ((semana - hoy + 6) % 7) + 1;
  }
  return null;
}
