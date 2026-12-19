// Arnés de agentes: el mismo marco de ejecución para todos los agentes del sistema.
//
// Un agente se define con su nombre, versión, instrucciones, herramientas permitidas y
// límites. El arnés corre el bucle con el modelo y garantiza lo mismo para todos:
//   - solo se ejecutan las herramientas de la lista del agente;
//   - cada entrada de herramienta se valida contra su esquema antes de ejecutarla;
//   - hay tope de vueltas, de errores seguidos, de tiempo por llamada y de gasto;
//   - una negativa o una respuesta truncada del modelo se tratan como falla, no como dato;
//   - cada llamada al modelo deja una fila de traza con tokens, costo, modelo y versión;
//   - la conversación es un arreglo que quien llama puede guardar, y el arnés la retoma
//     donde quedó (por ejemplo, después de un reinicio).
// Lo que el agente decide nunca se aplica directo: pasa por las herramientas, que validan.

import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';
import { cfg, precioDe } from './config.js';

export const VERSION_ARNES = '1.0.0';

export class ErrorAgente extends Error {
  constructor(codigo, mensaje) {
    super(mensaje);
    this.codigo = codigo; // 'negativa' | 'truncado' | 'presupuesto' | 'vueltas' | 'sin_cierre' | 'errores'
  }
}

const registro = new Map();
let clientePorDefecto = null;
/** Cliente del modelo para todos los agentes (las pruebas inyectan uno falso). */
export function usarCliente(c) {
  clientePorDefecto = c;
}

/**
 * @param def { nombre, version, descripcion, sistema, herramientas: [definiciones], terminales: [nombres],
 *              modelo?: () => id, esfuerzo?, limites?, recordatorio? }
 */
export function definirAgente(def) {
  const agente = {
    esfuerzo: 'medium',
    recordatorio: 'Falta terminar: usa la herramienta de cierre que corresponda.',
    ...def,
    terminales: new Set(def.terminales ?? []),
    modelo: def.modelo ?? (() => cfg.modelo),
    limites: { vueltas: 30, tokens_salida: 16000, errores_seguidos: 4, recordatorios: 2, ms_llamada: 90000, ...def.limites },
  };
  // La huella cambia si cambian las instrucciones o las herramientas: así cada decisión
  // queda atada a la versión exacta del agente que la tomó.
  agente.huella = createHash('sha256').update(JSON.stringify([def.sistema, def.herramientas])).digest('hex').slice(0, 12);
  registro.set(agente.nombre, agente);
  return agente;
}

export const sello = (a) => ({ agente: a.nombre, version: a.version, huella: a.huella, modelo: a.modelo(), arnes: VERSION_ARNES });

/** Ficha de cada agente, para la vista Control. */
export const agentes = () =>
  [...registro.values()].map((a) => ({
    ...sello(a),
    descripcion: a.descripcion,
    herramientas: a.herramientas.map((h) => h.name),
    terminales: [...a.terminales],
    esfuerzo: a.esfuerzo,
    limites: { ...a.limites, presupuesto_usd: cfg.presupuestoUsd },
  }));

// ---------- Validación de entradas ----------

const tipoDe = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

/** Valida un valor contra un esquema JSON (el subconjunto que usan las herramientas). Devuelve las faltas. */
export function validarEntrada(esquema, valor, ruta = 'entrada') {
  if (!esquema || typeof esquema !== 'object') return [];
  const faltas = [];
  const tipos = [].concat(esquema.type ?? []);
  const t = tipoDe(valor);
  if (tipos.length && !tipos.includes(t) && !(t === 'integer' && tipos.includes('number'))) return [`${ruta}: se esperaba ${tipos.join(' o ')} y llegó ${t}`];
  if (esquema.enum && !esquema.enum.includes(valor)) faltas.push(`${ruta}: debe ser uno de ${esquema.enum.join(', ')}`);
  if (t === 'string' && esquema.pattern && !new RegExp(esquema.pattern).test(valor)) faltas.push(`${ruta}: no tiene el formato esperado`);
  if (t === 'object') {
    for (const k of esquema.required ?? []) if (valor[k] === undefined) faltas.push(`${ruta}.${k}: falta`);
    for (const [k, v] of Object.entries(valor)) {
      if (esquema.properties?.[k]) faltas.push(...validarEntrada(esquema.properties[k], v, `${ruta}.${k}`));
      else if (esquema.additionalProperties === false) faltas.push(`${ruta}.${k}: no es un campo permitido`);
    }
  }
  if (t === 'array' && esquema.items) valor.forEach((v, i) => faltas.push(...validarEntrada(esquema.items, v, `${ruta}[${i}]`)));
  return faltas;
}

// ---------- Ejecución ----------

async function llamar(cliente, agente, mensajes, opciones) {
  const modelo = agente.modelo();
  const base = {
    model: modelo,
    max_tokens: agente.limites.tokens_salida,
    thinking: { type: 'adaptive' },
    output_config: { effort: agente.esfuerzo },
    cache_control: { type: 'ephemeral' }, // las instrucciones y lo ya conversado se cobran una vez
    system: agente.sistema,
    tools: agente.herramientas,
    messages: mensajes,
  };
  const t0 = Date.now();
  let resp;
  if (opciones.fallbacks) {
    try {
      // Si un clasificador de seguridad declina la solicitud, la API la reintenta en otro modelo.
      resp = await cliente.beta.messages.create({ ...base, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    } catch (e) {
      if (!(e instanceof Anthropic.BadRequestError)) throw e;
      opciones.fallbacks = false; // plataforma o cuenta sin fallbacks: seguir sin ellos
    }
  }
  resp ??= await cliente.messages.create(base);
  const u = resp.usage ?? {};
  const p = precioDe(modelo);
  const entrada = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const costo = (((u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * p.entrada + (u.output_tokens ?? 0) * p.salida) / 1e6;
  return { resp, medida: { inicio: new Date(t0).toISOString(), ms: Date.now() - t0, tokens_entrada: entrada, tokens_salida: u.output_tokens ?? 0, costo_usd: costo, modelo: resp.model ?? modelo, parada: resp.stop_reason } };
}

/**
 * Corre un agente hasta que cierra con una herramienta terminal.
 * @param o.mensajes   conversación (se modifica: se le agregan los turnos; se puede guardar y retomar)
 * @param o.ejecutar   async (nombre, entrada) => resultado. Un error vuelve al modelo como resultado fallido.
 * @param o.vigente    () => void. Lanza para detener (pausa, caso reemplazado, tope de tiempo).
 * @param o.esAborto   (error) => bool. Errores de `ejecutar` que detienen al agente en vez de volver al modelo.
 * @param o.terminado  () => bool. Tras una herramienta terminal, confirma que el trabajo quedó cerrado.
 * @param o.alPaso     (paso) => void. Recibe la traza de cada llamada al modelo.
 * @param o.alTexto    (texto) => void. Recibe lo que el modelo escribe fuera de las herramientas.
 * @param o.cliente    cliente del modelo (inyectable en pruebas).
 */
export async function ejecutarAgente(agente, o) {
  const { mensajes, ejecutar, vigente = () => {}, esAborto = () => false, terminado = () => true, alPaso = () => {}, alTexto = () => {}, antesDeLlamar = () => {} } = o;
  const cliente = o.cliente ?? clientePorDefecto ?? new Anthropic({ timeout: agente.limites.ms_llamada, maxRetries: 2 });
  const L = agente.limites;
  const permitidas = new Map(agente.herramientas.map((h) => [h.name, h]));
  const uso = { llamadas: 0, tokens_entrada: 0, tokens_salida: 0, costo_usd: 0, ms: 0, herramientas: 0, entradas_invalidas: 0 };
  const opciones = { fallbacks: true };
  let recordatorios = 0;
  let erroresSeguidos = 0;

  // Reanudación: si la conversación quedó en un turno del asistente con herramientas sin
  // resultado, se ejecutan antes de volver a llamar al modelo.
  const ultimo = mensajes.at(-1);
  let pendiente = ultimo?.role === 'assistant' && Array.isArray(ultimo.content) && ultimo.content.some((b) => b.type === 'tool_use') ? ultimo.content : null;

  for (let vuelta = 0; vuelta < L.vueltas; vuelta++) {
    vigente();
    let contenido = pendiente;
    pendiente = null;
    if (!contenido) {
      if (uso.costo_usd >= cfg.presupuestoUsd) throw new ErrorAgente('presupuesto', `El agente ${agente.nombre} alcanzó su presupuesto de ${cfg.presupuestoUsd} USD.`);
      antesDeLlamar();
      const { resp, medida } = await llamar(cliente, agente, mensajes, opciones);
      uso.llamadas++;
      uso.tokens_entrada += medida.tokens_entrada;
      uso.tokens_salida += medida.tokens_salida;
      uso.costo_usd += medida.costo_usd;
      uso.ms += medida.ms;
      alPaso({ tipo: 'modelo', herramienta: 'modelo', titulo: `El agente ${agente.nombre} decidió el siguiente paso`, ...medida, ...sello(agente), modelo: medida.modelo, resumen: `${medida.tokens_entrada.toLocaleString('es-CL')} tokens de entrada, ${medida.tokens_salida.toLocaleString('es-CL')} de salida.` });

      if (resp.stop_reason === 'refusal') throw new ErrorAgente('negativa', 'El modelo declinó la solicitud.');
      if (resp.stop_reason === 'max_tokens') throw new ErrorAgente('truncado', 'La respuesta del modelo quedó truncada.');
      mensajes.push({ role: 'assistant', content: resp.content });
      for (const b of resp.content) if (b.type === 'text' && b.text.trim()) alTexto(b.text.trim());
      if (resp.stop_reason === 'pause_turn') continue;
      contenido = resp.content;
    }

    const usos = contenido.filter((b) => b.type === 'tool_use');
    if (!usos.length) {
      if (!agente.terminales.size) return { motivo: 'fin', uso, vueltas: vuelta + 1 };
      if (++recordatorios > L.recordatorios) throw new ErrorAgente('sin_cierre', `El agente ${agente.nombre} terminó sin cerrar su trabajo.`);
      mensajes.push({ role: 'user', content: agente.recordatorio });
      continue;
    }

    // Las herramientas de un mismo turno corren en paralelo; un error vuelve al modelo como resultado.
    let aborto = null;
    const cerro = new Set();
    const resultados = await Promise.all(
      usos.map(async (u) => {
        const falla = (texto) => ({ type: 'tool_result', tool_use_id: u.id, content: texto, is_error: true });
        const def = permitidas.get(u.name);
        if (!def) return falla(`La herramienta "${u.name}" no está permitida para este agente.`);
        const faltas = validarEntrada(def.input_schema, u.input);
        if (faltas.length) {
          uso.entradas_invalidas++;
          return falla(`Entrada inválida: ${faltas.slice(0, 5).join('; ')}.`);
        }
        try {
          const r = await ejecutar(u.name, u.input);
          uso.herramientas++;
          cerro.add(u.name);
          return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(r ?? null) };
        } catch (e) {
          if (esAborto(e)) aborto = e;
          return falla(e.message);
        }
      }),
    );
    if (aborto) throw aborto;
    mensajes.push({ role: 'user', content: resultados });
    erroresSeguidos = resultados.every((r) => r.is_error) ? erroresSeguidos + 1 : 0;
    if (erroresSeguidos >= L.errores_seguidos) throw new ErrorAgente('errores', `El agente ${agente.nombre} falló ${L.errores_seguidos} veces seguidas al usar sus herramientas.`);
    if ([...cerro].some((n) => agente.terminales.has(n)) && terminado()) return { motivo: 'terminal', uso, vueltas: vuelta + 1 };
  }
  throw new ErrorAgente('vueltas', `El agente ${agente.nombre} superó el máximo de ${L.vueltas} pasos.`);
}

/**
 * Para agentes que solo leen y estructuran: una entrada, una herramienta terminal, una salida.
 * Devuelve la entrada de esa herramienta, ya validada contra su esquema.
 */
export async function extraer(agente, contenido, o = {}) {
  let datos = null;
  const r = await ejecutarAgente(agente, {
    ...o,
    mensajes: [{ role: 'user', content: contenido }],
    ejecutar: async (_nombre, entrada) => {
      datos = entrada;
      return { registrado: true };
    },
    terminado: () => datos !== null,
  });
  return { datos, uso: r.uso, ...sello(agente) };
}
