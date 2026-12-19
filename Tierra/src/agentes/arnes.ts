import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod';
import { type Almacen, NoExiste } from '../almacen/almacen.ts';
import { resolverFalta } from '../casos/avisos.ts';
import { FaltaAcceso, Rechazo } from '../casos/errores.ts';
import type {
  Caso,
  Decision,
  Entrada,
  LlamadaHerramienta,
  NombreAgente,
  UsoModelo,
} from '../dominio/tipos.ts';
import { type Bloque, entregar, enTexto, Fuentes } from './fuentes.ts';
import { costoDe, exigirPrecio, sumarUso, USO_CERO } from './precios.ts';

/**
 * El único módulo que llama al modelo. Corre el bucle de herramientas, comprueba las citas, corta a
 * tiempo y deja una fila de traza por encargo, también cuando algo falla.
 */

type Mensaje = Anthropic.Beta.Messages.BetaMessageParam;
type Recibido = Anthropic.Beta.Messages.BetaMessage;

// ─── Agentes y herramientas

export interface Agente<C = undefined> {
  nombre: NombreAgente;
  instrucciones: string;
  herramientas: Herramienta<C>[];
  esfuerzo: 'low' | 'medium' | 'high';
  /** Hay una persona esperando: lo primero es empezar a hablar. */
  enVivo: boolean;
  maximoPasos: number;
  maximoMs: number;
  maximoTokens: number;
}

/** Lo que el modelo tiene que declarar cada vez que decide algo. */
export interface Juicio {
  fundamento: string;
  citas: string[];
  confianza: 'alta' | 'media' | 'baja';
}

export interface Salida {
  /** Lo que ve el modelo. */
  bloques: Bloque[];
  /** Qué decidió, en una frase, para la traza. */
  conclusion?: string;
  /**
   * Si está, el encargo puede terminar aquí sin volver a llamar al modelo. Es lo que falta por decir:
   * vacío, si el modelo ya dijo lo necesario.
   */
  cierre?: string;
}

export interface Herramienta<C> {
  nombre: string;
  descripcion: string;
  entrada: z.ZodObject;
  decide: boolean;
  usar(entrada: any, c: C, de: { decision: string; juicio: any; dicho: string }): Salida | Promise<Salida>;
}

/** A veces el modelo devuelve una opción con otras mayúsculas. */
export const opcion = <const T extends readonly [string, ...string[]]>(valores: T) =>
  z.preprocess(
    (v) =>
      typeof v === 'string' ? (valores.find((o) => o.toLowerCase() === v.toLowerCase()) ?? v) : v,
    z.enum(valores),
  );

export const CITAS = z
  .array(z.string())
  .min(1)
  .describe('Referencias de las fuentes en que te basas, como aparecen entre corchetes.');

export const CONFIANZA = opcion(['alta', 'media', 'baja']);

/** Declara las herramientas de un agente, que reciben el contexto `C`. */
export const herramientasDe =
  <C>() =>
  <S extends z.ZodRawShape, D extends boolean = false>(h: {
    nombre: string;
    descripcion: string;
    entrada: S;
    /** Si decide algo, el modelo tiene que decir por qué, con qué citas y con cuánta confianza. */
    decide?: D;
    usar(
      entrada: z.infer<z.ZodObject<S>>,
      c: C,
      de: { decision: string; juicio: D extends true ? Juicio : null; dicho: string },
    ): Salida | Promise<Salida>;
  }): Herramienta<C> => ({
    ...h,
    decide: h.decide ?? false,
    entrada: h.decide
      ? z.object({
          fundamento: z.string().describe('Por qué, en una o dos frases, solo con hechos de las fuentes.'),
          citas: CITAS,
          ...h.entrada,
          confianza: CONFIANZA,
        })
      : z.object(h.entrada),
  });

// ─── Encargos

/** Algo que ya se dijo en la conversación. */
export interface Previo {
  id: string;
  quien: 'persona' | 'agente';
  bloques: Bloque[];
  /**
   * Las herramientas que usó el agente en ese turno. Van con el historial: si el modelo solo ve sus
   * palabras, aprende a decir que hizo algo sin hacerlo.
   */
  herramientas?: LlamadaHerramienta[];
}

export interface Encargo<T, C> {
  /** Qué paso del trabajo es, para la traza. */
  paso: string;
  caso: Caso;
  /** Lo que no cambia durante la sesión. Va con las instrucciones y el modelo lo guarda en caché. */
  marco?: Bloque[];
  previos?: Previo[];
  bloques: Bloque[];
  /**
   * Lo que sabe el servidor en este momento. Va como mensaje de sistema: nada que diga una persona o
   * que venga en un documento puede hacerse pasar por esto.
   */
  estado?: string;
  contexto: C;
  /** Salida con esquema, para los agentes que no usan herramientas. */
  forma?: z.ZodType<T>;
  resumir?: (datos: T) => Partial<Pick<Decision, 'conclusion' | 'fundamento' | 'confianza'>>;
  alDecir?: (trozo: string) => void;
}

export interface Respuesta<T> {
  fin: Exclude<Decision['fin'], 'en_curso'>;
  decision: Decision;
  /** Todo lo que dijo. */
  texto: string;
  datos: T | null;
  error: string | null;
  /** Punto de FALTA.md, si falló porque la cuenta no responde. */
  falta: string | null;
}

export interface Arnes {
  /** Por qué no puede trabajar. `null` si está todo. */
  readonly falta: FaltaAcceso | null;
  correr<T = null, C = undefined>(
    agente: Agente<C>,
    encargo: Encargo<T, C>,
  ): Promise<Respuesta<T>>;
}

export function crearArnes(de: {
  almacen: Almacen;
  clave: string | undefined;
  url?: string;
  modelos: Record<NombreAgente, string>;
  /** Solo en las pruebas. */
  fetch?: typeof fetch;
}): Arnes {
  const cliente = de.clave
    ? new Anthropic({
        apiKey: de.clave,
        authToken: null,
        // Explícita: en un computador de desarrollo puede haber otra en el ambiente.
        baseURL: de.url ?? 'https://api.anthropic.com',
        fetch: de.fetch,
      })
    : null;
  const falta = cliente
    ? null
    : new FaltaAcceso('Falta la clave de Anthropic, así que los agentes no pueden trabajar', 'A4');
  return {
    falta,
    async correr(agente, encargo) {
      if (!cliente) throw falta!;
      exigirPrecio(de.modelos[agente.nombre]);
      return correr(cliente, de.almacen, de.modelos[agente.nombre], agente, encargo);
    },
  };
}

// ─── Cómo se le habla a cada modelo

/** El servidor pasa a otro modelo lo que el pedido se niega a responder. Haiku no lo admite. */
function respaldoDe(modelo: string) {
  if (modelo.startsWith('claude-haiku')) return {};
  return { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
}

/** En vivo, Sonnet piensa solo entre herramientas y parte hablando. Haiku razona poco con esfuerzo bajo. */
function pensarDe(modelo: string, enVivo: boolean) {
  if (!enVivo || !modelo.startsWith('claude-sonnet-5-5')) return {};
  return { thinking: { type: 'between_tools' as const } };
}

/** Convierte cada esquema una sola vez: se usa en todos los turnos. */
const esquemas = new WeakMap<z.ZodType, Record<string, unknown>>();

function esquemaDe(forma: z.ZodType): Record<string, unknown> {
  const listo = esquemas.get(forma);
  if (listo) return listo;
  const { schema } = betaZodOutputFormat(forma as z.ZodObject);
  esquemas.set(forma, schema);
  return schema;
}

/** Huella corta: si cambia una coma de las instrucciones, cambia la versión que queda en la traza. */
function huella(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

// ─── Lo que devuelve el modelo

/** Desde dónde vale la respuesta, si el servidor cambió de modelo a la mitad. */
const desdeRespaldo = (m: Recibido) => m.content.findLastIndex((b) => b.type === 'fallback');

const textoDe = (m: Recibido) =>
  m.content.map((b) => (b.type === 'text' ? b.text : '')).join('');

const pedidasEn = (m: Recibido) =>
  m.content.slice(desdeRespaldo(m) + 1).filter((b) => b.type === 'tool_use');

/** Lo que se devuelve al modelo en el paso siguiente: igual, salvo lo que el cambio de modelo dejó inválido. */
function eco(m: Recibido): Mensaje {
  const corte = desdeRespaldo(m);
  const content = m.content.filter(
    (b, i) => i > corte || !['thinking', 'redacted_thinking', 'tool_use'].includes(b.type),
  );
  return { role: 'assistant', content };
}

/** Tokens y costo de una respuesta. Si la atendieron dos modelos, cada intento va con su precio. */
function gastoDe(m: Recibido, cache: '5m' | '1h'): { uso: UsoModelo; costo: number } {
  const intentos = (m.usage.iterations ?? []).filter(
    (i) => i.type === 'message' || i.type === 'fallback_message',
  );
  const partes = intentos.length > 0 ? intentos : [{ ...m.usage, model: m.model }];
  let uso = USO_CERO;
  let costo = 0;
  for (const parte of partes) {
    const propio: UsoModelo = {
      entrada: parte.input_tokens,
      salida: parte.output_tokens,
      cacheLeida: parte.cache_read_input_tokens ?? 0,
      cacheEscrita: parte.cache_creation_input_tokens ?? 0,
    };
    uso = sumarUso(uso, propio);
    costo += costoDe(parte.model ?? m.model, propio, cache);
  }
  return { uso, costo };
}

type Parte = Anthropic.Beta.Messages.BetaContentBlockParam;

/**
 * Rehace la conversación anterior y marca hasta dónde se puede leer de la caché. Los resultados de las
 * últimas herramientas quedan `sueltos`: van al principio de lo que la persona diga ahora.
 */
function rehacer(
  previos: Previo[],
  marca: Anthropic.Beta.Messages.BetaCacheControlEphemeral,
  anotar: (f: Entrada) => void,
) {
  const mensajes: { role: 'user' | 'assistant'; content: Parte[] }[] = [];
  let sueltos: Parte[] = [];
  for (const previo of previos) {
    const dicho = entregar(previo.bloques, anotar).filter((b) => b.type !== 'text' || b.text.trim());
    if (previo.quien === 'persona') {
      mensajes.push({ role: 'user', content: [...sueltos, ...dicho] });
      sueltos = [];
      continue;
    }
    const usos = (previo.herramientas ?? []).map((h, i) => ({ ...h, id: `${previo.id}_${i}` }));
    if (dicho.length + usos.length === 0) continue;
    // El modelo exige que la conversación la abra la otra parte.
    if (mensajes.length === 0) sueltos = [{ type: 'text', text: '(comienza)' }];
    if (sueltos.length > 0) mensajes.push({ role: 'user', content: sueltos });
    mensajes.push({
      role: 'assistant',
      content: [
        ...dicho,
        ...usos.map((u) => ({ type: 'tool_use' as const, id: u.id, name: u.nombre, input: u.argumentos })),
      ],
    });
    sueltos = usos.map((u) => ({
      type: 'tool_result',
      tool_use_id: u.id,
      content: String(u.resultado),
      is_error: u.error,
    }));
  }
  const ultimo = mensajes.at(-1)?.content;
  if (ultimo) ultimo[ultimo.length - 1] = { ...ultimo.at(-1)!, cache_control: marca } as Parte;
  return { mensajes, sueltos };
}

/** Todas las listas `citas` de una salida, para comprobarlas y limpiarlas en su lugar. */
function listasDeCitas(dato: unknown): string[][] {
  if (Array.isArray(dato)) return dato.flatMap(listasDeCitas);
  if (dato === null || typeof dato !== 'object') return [];
  return Object.entries(dato).flatMap(([campo, valor]) =>
    campo === 'citas' && Array.isArray(valor) ? [valor as string[]] : listasDeCitas(valor),
  );
}

const recortar = (texto: string, maximo: number) =>
  texto.length > maximo ? `${texto.slice(0, maximo)}…` : texto;

function explicar(e: unknown, seAcabo: boolean): { texto: string; falta: string | null } {
  if (seAcabo) return { texto: 'Se acabó el tiempo', falta: null };
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return { texto: `Anthropic no aceptó la clave (${e.status})`, falta: 'A4' };
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return { texto: 'No hubo conexión con el modelo', falta: null };
  }
  if (e instanceof Anthropic.APIError) {
    const sinSaldo = /credit balance/i.test(e.message);
    return { texto: `El modelo falló: ${recortar(e.message, 300)}`, falta: sinSaldo ? 'A4' : null };
  }
  return { texto: e instanceof Error ? e.message : String(e), falta: null };
}

const NIVELES: Juicio['confianza'][] = ['baja', 'media', 'alta'];

// ─── El bucle

async function correr<T, C>(
  cliente: Anthropic,
  almacen: Almacen,
  modelo: string,
  agente: Agente<C>,
  e: Encargo<T, C>,
): Promise<Respuesta<T>> {
  const partida = Date.now();
  const cache = agente.enVivo ? '1h' : '5m';
  const marca = { type: 'ephemeral', ttl: cache } as const;
  const fuentes = new Fuentes();
  const previa = (f: Entrada) => fuentes.anotarPrevia(f);

  const tools = agente.herramientas.map((h) => ({
    name: h.nombre,
    description: h.descripcion,
    input_schema: esquemaDe(h.entrada) as Anthropic.Beta.Messages.BetaTool.InputSchema,
    strict: true,
  }));
  const format = e.forma && { type: 'json_schema' as const, schema: esquemaDe(e.forma) };
  const version = huella(JSON.stringify([agente.instrucciones, tools, format]));

  // Primero lo que no cambia, al final lo que cambia en cada turno: el principio se lee de la caché.
  const system = [
    { type: 'text' as const, text: agente.instrucciones },
    ...entregar(e.marco ?? [], previa).filter((b) => b.type === 'text'),
  ];
  system[system.length - 1] = { ...system.at(-1)!, cache_control: marca };
  const { mensajes: historia, sueltos } = rehacer(e.previos ?? [], marca, previa);
  const mensajes: Mensaje[] = historia;
  const actual: Parte[] = [...sueltos, ...entregar(e.bloques, (f) => fuentes.anotar(f))];
  if (!agente.enVivo && tools.length > 0) {
    // En un bucle largo, cada paso vuelve a leer el caso completo.
    actual[actual.length - 1] = { ...actual.at(-1)!, cache_control: marca } as Parte;
  }
  mensajes.push({ role: 'user', content: actual });
  if (e.estado) mensajes.push({ role: 'system', content: e.estado });

  const decision: Decision = {
    id: almacen.siguienteId('DEC', 6),
    cuando: almacen.ahora().toISOString(),
    agente: agente.nombre,
    paso: e.paso,
    caso: e.caso,
    entradas: fuentes.lista(),
    conclusion: '',
    confianza: null,
    fundamento: '',
    citas: [],
    citasRechazadas: [],
    herramientas: [],
    primeraPalabraMs: null,
    duracionMs: 0,
    uso: USO_CERO,
    costoModelo: 0,
    costoServicios: 0,
    modelo,
    versionInstrucciones: `${agente.nombre}-${version}`,
    versionBase: almacen.uno('proyecto', {})?.versionBase ?? '',
    fin: 'en_curso',
    error: null,
  };
  // Se escribe al partir: si el servidor se cae a la mitad, queda a la vista que no terminó.
  almacen.guardar('decisiones', { ...decision }, agente.nombre, 'partir');

  const llamadas: LlamadaHerramienta[] = [];
  const conclusiones: string[] = [];
  const juicios: Juicio[] = [];
  const rechazadas: string[] = [];
  let dicho = '';
  let fin: Respuesta<T>['fin'] = 'ok';
  let error: string | null = null;
  let falta: string | null = null;
  let datos: T | null = null;

  const limite = new AbortController();
  const alarma = setTimeout(() => limite.abort(), agente.maximoMs);

  function decir(trozo: string, parteMensaje: boolean) {
    if (!trozo) return;
    decision.primeraPalabraMs ??= Date.now() - partida;
    // Dos frases de pasos distintos no pueden quedar pegadas.
    const junto = parteMensaje && dicho !== '' && !/\s$/.test(dicho) && !/^\s/.test(trozo);
    const texto = junto ? ` ${trozo}` : trozo;
    dicho += texto;
    e.alDecir?.(texto);
  }

  async function pedir(): Promise<Recibido> {
    const flujo = cliente.beta.messages.stream(
      {
        model: modelo,
        max_tokens: agente.maximoTokens,
        system,
        messages: mensajes,
        output_config: { effort: agente.esfuerzo, ...(format && { format }) },
        ...(tools.length > 0 && { tools }),
        ...pensarDe(modelo, agente.enVivo),
        ...respaldoDe(modelo),
      },
      // Con alguien esperando conviene pedirle que repita antes que insistir en silencio.
      { signal: limite.signal, maxRetries: agente.enVivo ? 1 : 3 },
    );
    if (!e.forma) {
      let parte = true;
      flujo.on('text', (trozo) => {
        decir(trozo, parte);
        parte = false;
      });
    }
    const m = await flujo.finalMessage();
    const { uso, costo } = gastoDe(m, cache);
    decision.uso = sumarUso(decision.uso, uso);
    decision.costoModelo += costo;
    decision.modelo = m.model;
    return m;
  }

  async function usar(pedida: Anthropic.Beta.Messages.BetaToolUseBlock) {
    const inicio = Date.now();
    const herramienta = agente.herramientas.find((h) => h.nombre === pedida.name);
    let salida: Salida;
    let fallo = false;
    try {
      if (!herramienta) throw new Rechazo(`No existe la herramienta «${pedida.name}»`);
      const leida = herramienta.entrada.safeParse(pedida.input);
      if (!leida.success) {
        const [primero] = leida.error.issues;
        throw new Rechazo(`${primero?.path.join('.') || 'entrada'}: ${primero?.message}`);
      }
      let entrada: Record<string, unknown> = leida.data;
      let juicio: Juicio | null = null;
      if (herramienta.decide) {
        const { fundamento, citas, confianza, ...resto } = entrada as unknown as Juicio;
        const { validas, inventadas } = fuentes.comprobar(citas);
        rechazadas.push(...inventadas);
        if (inventadas.length > 0 || validas.length === 0) {
          throw new Rechazo(
            `Estas citas no existen: ${inventadas.join(', ')}. No se hizo nada. Repite la herramienta citando solo lo que recibiste: ${fuentes.referencias().join(', ')}`,
          );
        }
        juicio = { fundamento, citas: validas, confianza };
        entrada = resto;
      }
      salida = await herramienta.usar(entrada, e.contexto, { decision: decision.id, juicio, dicho });
      if (juicio) juicios.push(juicio);
      if (salida.conclusion) conclusiones.push(salida.conclusion);
    } catch (problema) {
      fallo = true;
      const esperado =
        problema instanceof Rechazo || problema instanceof FaltaAcceso || problema instanceof NoExiste;
      if (!esperado) console.error(`${agente.nombre}.${pedida.name}:`, problema);
      salida = { bloques: [{ texto: esperado ? problema.message : 'Falló el servidor al hacer esto' }] };
    }
    llamadas.push({
      nombre: pedida.name,
      argumentos: pedida.input,
      resultado: recortar(enTexto(salida.bloques), 2000),
      error: fallo,
      ms: Date.now() - inicio,
    });
    return {
      cierre: salida.cierre,
      resultado: {
        type: 'tool_result' as const,
        tool_use_id: pedida.id,
        content: entregar(salida.bloques, (f) => fuentes.anotar(f)),
        is_error: fallo,
      },
    };
  }

  /** Lee la salida con esquema. Devuelve qué corregir, o `null` si quedó aceptada. */
  function leer(texto: string, forma: z.ZodType<T>, ultima: boolean): string | null {
    let crudo: unknown;
    try {
      crudo = JSON.parse(texto);
    } catch {
      return 'La respuesta no es un JSON válido. Escríbela completa de nuevo.';
    }
    const leido = forma.safeParse(crudo);
    if (!leido.success) {
      const [primero] = leido.error.issues;
      return `${primero?.path.join('.')}: ${primero?.message}. Escribe la respuesta completa de nuevo.`;
    }
    const inventadas: string[] = [];
    const usadas = new Set<string>();
    for (const citas of listasDeCitas(leido.data)) {
      const revisadas = fuentes.comprobar(citas);
      inventadas.push(...revisadas.inventadas);
      for (const c of revisadas.validas) usadas.add(c);
      citas.splice(0, citas.length, ...revisadas.validas);
    }
    rechazadas.push(...inventadas);
    if (inventadas.length > 0 && !ultima) {
      return `Estas citas no existen: ${inventadas.join(', ')}. Escribe la respuesta completa de nuevo, citando solo lo que recibiste.`;
    }
    datos = leido.data;
    decision.citas = [...usadas];
    return null;
  }

  try {
    for (let paso = 1; ; paso++) {
      const m = await pedir();
      if (m.stop_reason === 'refusal') {
        fin = 'negativa';
        error = `El modelo no quiso responder (${m.stop_details?.category ?? 'sin motivo'})`;
        break;
      }
      if (m.stop_reason === 'max_tokens' || m.stop_reason === 'model_context_window_exceeded') {
        fin = 'limite';
        error = 'La respuesta se cortó por larga';
        break;
      }
      const ultimo = paso >= agente.maximoPasos;
      const pedidas = pedidasEn(m);
      if (pedidas.length === 0) {
        if (!e.forma) break;
        const corregir = leer(textoDe(m), e.forma, ultimo);
        if (!corregir) break;
        if (ultimo) {
          fin = 'error';
          error = corregir;
          break;
        }
        mensajes.push(eco(m), { role: 'user', content: corregir });
        continue;
      }
      const hechas = [];
      for (const pedida of pedidas) hechas.push(await usar(pedida));
      if (hechas.every((h) => h.cierre !== undefined)) {
        decir(hechas.at(-1)!.cierre!, true);
        break;
      }
      if (ultimo || limite.signal.aborted) {
        fin = 'limite';
        error = ultimo ? `No terminó en ${agente.maximoPasos} pasos` : 'Se acabó el tiempo';
        break;
      }
      mensajes.push(eco(m), { role: 'user', content: hechas.map((h) => h.resultado) });
    }
  } catch (problema) {
    const motivo = explicar(problema, limite.signal.aborted);
    fin = limite.signal.aborted ? 'limite' : 'error';
    error = motivo.texto;
    falta = motivo.falta;
  } finally {
    clearTimeout(alarma);
  }

  const resumen = datos === null ? {} : (e.resumir?.(datos) ?? {});
  const final: Decision = {
    ...decision,
    entradas: fuentes.lista(),
    conclusion: conclusiones.join(' ') || recortar(dicho.trim(), 400),
    fundamento: juicios.map((j) => j.fundamento).join(' '),
    confianza: NIVELES.find((nivel) => juicios.some((j) => j.confianza === nivel)) ?? null,
    ...resumen,
    citas: [...new Set([...decision.citas, ...juicios.flatMap((j) => j.citas)])],
    citasRechazadas: rechazadas,
    herramientas: llamadas,
    duracionMs: Date.now() - partida,
    fin,
    error,
  };
  almacen.guardar('decisiones', final, agente.nombre, 'decidir');
  if (fin === 'ok') resolverFalta({ almacen }, 'A4', 'El modelo volvió a responder');
  return { fin, decision: final, texto: dicho.trim(), datos, error, falta };
}
