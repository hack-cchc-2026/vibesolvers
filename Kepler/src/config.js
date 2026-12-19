// Configuración leída del entorno. Todo se lee al usarse (no al importar el módulo), para que
// funcione igual con Node y en Cloudflare, y para que las pruebas puedan cambiar valores.

const env = () => (typeof process !== 'undefined' && process.env ? process.env : {});
const texto = (k, d = '') => env()[k] || d;
const numero = (k, d) => {
  const v = env()[k];
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : d;
};

const MIN = 60000;
const HORA = 60 * MIN;

// Plazos de espera por canal. Por defecto van comprimidos a segundos para la demo;
// con HOLGURA_PLAZOS=real son los de operación.
const PLAZOS_REALES = { whatsapp: 2 * HORA, correo: 4 * HORA, llamada: 15 * MIN };

export const cfg = {
  get modelo() {
    return texto('HOLGURA_MODELO', 'claude-opus-5-5');
  },
  /** Modelo de los agentes que solo leen y estructuran texto (normalizador, intérprete). */
  get modeloLectura() {
    return texto('HOLGURA_MODELO_LECTURA', this.modelo);
  },
  get modoForzado() {
    const m = texto('HOLGURA_MODO').toLowerCase();
    return m === 'llm' || m === 'guion' ? m : null;
  },
  get hayClave() {
    return Boolean(env().ANTHROPIC_API_KEY || env().ANTHROPIC_AUTH_TOKEN);
  },
  get plazosReales() {
    return texto('HOLGURA_PLAZOS') === 'real';
  },
  /** Cuánto se espera una respuesta por este canal antes de escalar al siguiente (ms). */
  plazo(canal) {
    const propio = numero(`HOLGURA_PLAZO_${canal.toUpperCase()}_MS`, null);
    if (propio != null) return propio;
    return this.plazosReales ? PLAZOS_REALES[canal] ?? HORA : numero('HOLGURA_ESPERA_MS', 1600);
  },
  /** Lo que tarda en contestar una contraparte simulada (ms). */
  get respuestaSimuladaMs() {
    return numero('HOLGURA_RESPUESTA_MS', 450);
  },
  get pasoMs() {
    return numero('HOLGURA_PASO_MS', 700);
  },
  /** Tope de tiempo de un caso en análisis: nada queda colgado para siempre. */
  get maxCasoMs() {
    return numero('HOLGURA_MAX_MS', this.plazosReales ? 72 * HORA : 180000);
  },
  /** Cada cuánto se revisa que un caso en análisis siga vivo (y se retoma si no). */
  get latidoMs() {
    return numero('HOLGURA_LATIDO_MS', this.plazosReales ? 5 * MIN : 60000);
  },
  /** Vueltas de conversación por contacto para aclarar una respuesta. */
  get maxVueltas() {
    return numero('HOLGURA_MAX_VUELTAS', 3);
  },
  /** Confianza mínima para aceptar una lectura sin repreguntar ni subirla a una persona. */
  get confianzaMinima() {
    return numero('HOLGURA_CONFIANZA_MIN', 0.8);
  },
  /** Gasto máximo en el modelo por ejecución de un agente (USD). */
  get presupuestoUsd() {
    return numero('HOLGURA_PRESUPUESTO_USD', 2);
  },
  get canalesReales() {
    return texto('HOLGURA_CANALES') === 'real';
  },
  /** 'web' (teléfono simulado en el navegador), 'telefono' (llamada real) o '' (voz de Twilio o simulada). */
  get voz() {
    return texto('HOLGURA_VOZ').toLowerCase();
  },
  /** Horario en que se contacta a terceros, "HH:MM-HH:MM" en hora de Chile. Vacío = siempre. */
  get horario() {
    const m = texto('HOLGURA_HORARIO').match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
    return m ? { desde: Number(m[1]) * 60 + Number(m[2]), hasta: Number(m[3]) * 60 + Number(m[4]) } : null;
  },
  /** 'estricto': un aviso de un remitente no autorizado va a revisión humana en vez de abrir un caso. */
  get remitenteEstricto() {
    return texto('HOLGURA_REMITENTE') === 'estricto';
  },
  env: texto,
};

// Precio de lista por millón de tokens (USD), para estimar el costo de cada ejecución.
const PRECIOS = {
  'claude-opus-5-5': { entrada: 4, salida: 20 },
  'claude-sonnet-5-5': { entrada: 2, salida: 10 },
  'claude-haiku-5-5': { entrada: 0.1, salida: 0.5 },
  'claude-fable-5-2': { entrada: 8, salida: 40 },
};
export const precioDe = (modelo) => PRECIOS[modelo] ?? PRECIOS['claude-opus-5-5'];

// ---------- Horario hábil ----------

const ZONA = 'America/Santiago';
function local(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { habil: !['Sat', 'Sun'].includes(p.weekday), minuto: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}

/** ¿Se puede contactar a un tercero en este instante? */
export function enHorario(ms = Date.now(), h = cfg.horario) {
  if (!h) return true;
  const l = local(ms);
  return l.habil && l.minuto >= h.desde && l.minuto < h.hasta;
}

/** Próximo instante en que abre el horario (o el mismo, si ya está abierto). */
export function proximaApertura(ms = Date.now(), h = cfg.horario) {
  if (!h) return ms;
  let t = ms;
  for (let i = 0; i < 60 * 24 * 8 && !enHorario(t, h); i++) t += MIN;
  return t;
}

/** Instante en que vence un plazo que solo corre dentro del horario. */
export function finDePlazo(desde, plazoMs, h = cfg.horario) {
  if (!h || plazoMs < 5 * MIN) return desde + plazoMs;
  let t = proximaApertura(desde, h);
  let falta = plazoMs;
  while (falta > 0) {
    const cierre = t + (h.hasta - local(t).minuto) * MIN;
    const tramo = Math.min(falta, cierre - t);
    falta -= tramo;
    t += tramo;
    if (falta > 0) t = proximaApertura(t + MIN, h);
  }
  return t;
}
