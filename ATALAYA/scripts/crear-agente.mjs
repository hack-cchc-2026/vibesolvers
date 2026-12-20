#!/usr/bin/env node
// Crea o actualiza en ElevenLabs las tools y los dos agentes: el de postventa (habla con el
// cliente) y el que llama al técnico para confirmar la hora (/tecnico).
//
//   pnpm run agente              crea lo que falta y actualiza lo que ya existe (tools por nombre,
//                                prompt, voz y LLM); guarda los ids en .agente.json
//   pnpm run agente -- --forzar  crea todo de nuevo, con ids nuevos
//   pnpm run agente -- --mostrar imprime lo que enviaría, sin llamar a ElevenLabs
//   pnpm run agente -- --cliente altamira   usa clientes/altamira/.env y guarda los ids en
//                                clientes/altamira/.agente.json (una instalación por inmobiliaria;
//                                ver scripts/alta-cliente.mjs y docs/producto.md)
//
// Con LLM=claude-… y ANTHROPIC_API_KEY, el agente piensa con Claude usando tu key: se guarda
// como secreto en ElevenLabs y se usa el endpoint de Anthropic compatible con OpenAI. Sin la
// key, LLM es uno de los modelos que ElevenLabs trae incluidos.
//
// Lee la configuración de .env (ver .env.example).

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
// Con --cliente <id>, la configuración y los ids son los de esa inmobiliaria (clientes/<id>/).
const cliente = argv.includes("--cliente") ? (argv[argv.indexOf("--cliente") + 1] ?? "") : "";
if (argv.includes("--cliente") && !/^[a-z0-9][a-z0-9-]{1,30}$/.test(cliente)) {
  console.error("--cliente necesita un id en minúsculas, como altamira (ver clientes/).");
  process.exit(1);
}
const carpeta = cliente ? join(raiz, "clientes", cliente) : raiz;
const archivoEnv = join(carpeta, ".env");
const archivoAgente = join(carpeta, ".agente.json");
if (cliente && !existsSync(archivoEnv)) {
  console.error(
    `No existe clientes/${cliente}/.env: créalo con pnpm run alta -- ${cliente} "Nombre".`,
  );
  process.exit(1);
}
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const args = new Set(argv);
const mostrar = args.has("--mostrar");
const forzar = args.has("--forzar");

const config = {
  apiKey: process.env.ELEVENLABS_API_KEY ?? "",
  voiceId: process.env.ELEVENLABS_VOICE_ID ?? "",
  toolsUrl: (process.env.TOOLS_URL ?? "").replace(/\/+$/, ""),
  toolsSecret: process.env.TOOLS_SECRET ?? "",
  inmobiliaria: process.env.NOMBRE_INMOBILIARIA || "Inmobiliaria Altamira",
  nombreAgente: process.env.NOMBRE_AGENTE || "Javi",
  llm: process.env.LLM || "gpt-4.1-mini",
  musicaEspera: process.env.MUSICA_ESPERA || "elevator1",
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  // Por dónde llama ElevenLabs a Claude. Con Cloudflare AI Gateway (logs, tokens y costo por
  // llamada): https://gateway.ai.cloudflare.com/v1/<cuenta>/<gateway>/compat (docs/trazabilidad.md).
  llmUrl: (process.env.LLM_URL || "https://api.anthropic.com/v1").replace(/\/+$/, ""),
  aiGatewayToken: process.env.AI_GATEWAY_TOKEN ?? "",
  // Por defecto AI Gateway guarda tokens, costo y duración, pero no el texto de la conversación.
  aiGatewayGuardarTexto: process.env.AI_GATEWAY_GUARDAR_TEXTO === "true",
  genero: process.env.GENERO_AGENTE === "masculino" ? "masculino" : "femenino",
  ttsModel: process.env.TTS_MODEL || "eleven_flash_v2_5",
  api: (process.env.ELEVENLABS_API_URL || "https://api.elevenlabs.io").replace(/\/+$/, ""),
};

/** Un número de .env dentro de [min, max]; si falta o no es número, el valor por defecto. */
function numeroEnv(nombre, defecto, min, max) {
  const valor = Number(process.env[nombre]);
  if (!process.env[nombre] || !Number.isFinite(valor)) return defecto;
  return Math.min(max, Math.max(min, valor));
}

// Límites duros de ElevenLabs: valen aunque el modelo se enrede o lo manipulen.
// https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow y la referencia de la API.
const limites = {
  // conversation.max_duration_seconds: ElevenLabs acepta de 60 a 7200 s.
  duracionMaxima: numeroEnv("LIMITE_LLAMADA_S", 1200, 60, 7200),
  // turn.turn_timeout: cuánto silencio antes de que el agente vuelva a hablar (de 1 a 30 s).
  esperaSilencio: numeroEnv("ESPERA_SILENCIO_S", 8, 1, 30),
  // turn.silence_end_call_timeout: silencio desde la última vez que habló la persona que corta la
  // llamada. La documentación no dice si cuenta mientras espera una tool, y agendar_visita espera
  // hasta 60 s con música: por eso el mínimo es 75 s, para no cortar mientras se llama al técnico.
  silencioCorta: numeroEnv("LIMITE_SILENCIO_S", 75, 75, 600),
};

const faltan = [
  ["ELEVENLABS_API_KEY", config.apiKey],
  ["ELEVENLABS_VOICE_ID", config.voiceId],
  ["TOOLS_URL", config.toolsUrl],
  ["TOOLS_SECRET", config.toolsSecret],
].filter(([, v]) => !v && !mostrar);
if (faltan.length) {
  console.error(
    `Faltan en .env: ${faltan.map(([k]) => k).join(", ")}. Mira .env.example y el README.`,
  );
  process.exit(1);
}

// Atención: el Worker no sabe qué LLM usa el agente. Sus precios por defecto suponen Claude Sonnet 5.5
// (PRECIOS_POR_DEFECTO en src/dominio/costos.ts). Con otro LLM, ajusta la variable PRECIOS del Worker.
if (!config.llm.includes("claude-sonnet-5-5")) {
  console.warn(
    `Aviso: el LLM es ${config.llm}. Los costos de /traza suponen Claude Sonnet 5.5: ajusta PRECIOS en wrangler.jsonc (docs/trazabilidad.md).`,
  );
}

const leerPrompt = (archivo) =>
  readFileSync(join(raiz, archivo), "utf8")
    .replaceAll("__INMOBILIARIA__", config.inmobiliaria)
    .replaceAll("__NOMBRE_AGENTE__", config.nombreAgente)
    .replaceAll(
      "__SOBRE_TI__",
      config.genero === "femenino"
        ? "Eres mujer: cuando hablas de ti, usa el femenino («yo estaría igual de enojada», «estoy segura»)."
        : "Eres hombre: cuando hablas de ti, usa el masculino («yo estaría igual de enojado», «estoy seguro»).",
    );
const prompt = leerPrompt("agent/prompt.md");
const promptTecnico = leerPrompt("agent/prompt-tecnico.md");

// El endpoint compatible de AI Gateway (/compat) pide el proveedor en el modelo: anthropic/claude-…,
// o una ruta dinámica del gateway (dynamic/<ruta>, p. ej. con respaldo a otro modelo).
const conGateway = config.llmUrl.includes("gateway.ai.cloudflare.com");
// Claude con la key propia: ElevenLabs lo llama como un LLM compatible con OpenAI.
const claudePropio =
  Boolean(config.anthropicKey) &&
  (config.llm.startsWith("claude") || (conGateway && /^(anthropic|dynamic)\//.test(config.llm)));
const modeloLlm =
  conGateway && config.llmUrl.endsWith("/compat") && !config.llm.includes("/")
    ? `anthropic/${config.llm}`
    : config.llm;

/** Headers para AI Gateway: token (si el gateway es autenticado), qué agente es y si guarda texto. */
function headersGateway(agente, secretoGatewayId) {
  if (!conGateway) return {};
  return {
    request_headers: {
      ...(secretoGatewayId ? { "cf-aig-authorization": { secret_id: secretoGatewayId } } : {}),
      // Metadata fija para filtrar en los logs del gateway (el id de conversación no cabe aquí:
      // ElevenLabs reemplaza el header completo, no permite armar el JSON).
      "cf-aig-metadata": JSON.stringify({ app: "postventa", agente }),
      ...(config.aiGatewayGuardarTexto ? {} : { "cf-aig-collect-log-payload": "false" }),
    },
  };
}

const primerMensaje = `Hola, buenas, te habla ${config.nombreAgente}, asistente virtual de postventa de ${config.inmobiliaria}. Cuéntame, ¿qué pasó?`;

const texto = (description) => ({ type: "string", description });
const siNo = (description) => ({ type: "boolean", description });
/** El id de la conversación, desde la variable de sistema de ElevenLabs: llave de idempotencia. */
const idConversacion = {
  type: "string",
  dynamic_variable: "system__conversation_id",
  description: "",
};
/** El número que llama (vacío en llamadas web): sirve para los topes por número del Worker. */
const llamante = { type: "string", dynamic_variable: "system__caller_id", description: "" };
/** Lo que el Worker necesita de toda tool del cliente: de qué conversación y de qué número viene. */
const deLaLlamada = { conversation_id: idConversacion, llamante };
const opciones = (valores, description) => ({ type: "string", enum: valores, description });

function webhook(name, description, ruta, properties, required, extra = {}) {
  return {
    tool_config: {
      type: "webhook",
      name,
      description,
      response_timeout_secs: 20,
      // Siempre dice algo antes de usar la herramienta («ya, te reviso las horas…»): sin silencio
      // mientras espera la respuesta del Worker.
      pre_tool_speech: "force",
      ...extra,
      api_schema: {
        url: `${config.toolsUrl}${ruta}`,
        method: "POST",
        request_headers: { "x-tools-secret": config.toolsSecret },
        request_body_schema: { type: "object", required, properties },
      },
    },
  };
}

// La tool del agente que llama al técnico: registra si puede o no.
const toolTecnico = webhook(
  "responder_consulta",
  "Registra la respuesta del técnico: si puede ir a la hora que le preguntaste.",
  "/tools/responder-consulta",
  {
    consulta_id: { type: "string", dynamic_variable: "consulta_id", description: "" },
    puede: siNo("true si el técnico dijo que puede ir a esa hora; false si dijo que no"),
    comentario: texto(
      "Lo que dijo el técnico, corto, por ejemplo 'sí, dale, voy' o 'no, tengo otra visita; puedo en la tarde'",
    ),
  },
  ["consulta_id", "puede", "comentario"],
  // Con el técnico no hace falta anunciarla: la usa apenas responde.
  { pre_tool_speech: "auto" },
);

// Si el LLM tarda más que esto en empezar a responder, el agente dice una muletilla corta
// (soft timeout de ElevenLabs), para que no quede silencio entre que la persona habla y la respuesta.
// Con 1,2 s saltaba en casi todos los turnos (el LLM tarda 1–3 s con el contexto completo) y las
// muletillas se apilaban; con 1,8 s solo aparece cuando de verdad hay una espera.
const ESPERA_RELLENO_S = 1.8;
// Cuánto espera ElevenLabs al LLM propio antes de darlo por caído y pasar al LLM de respaldo. Con
// 4 s (el valor por defecto) un turno lento con el contexto completo cortaba la llamada.
const ESPERA_LLM_S = 8;
// Con el técnico, más margen: sus respuestas vienen después de una herramienta y las muletillas se apilaban.
const ESPERA_RELLENO_TECNICO_S = 2;
// Motivo: muletillas de una o dos palabras. Las largas («Ajá, un segundito…») alargaban cada turno.
const RELLENOS_CLIENTE = ["Mmm…", "A ver…", "Ya…", "Ajá…"];
const RELLENOS_TECNICO = ["Ya…", "A ver…", "Mmm, déjame ver…"];

function relleno(frases, segundos = ESPERA_RELLENO_S) {
  const [message, ...additional_soft_timeout_messages] = frases;
  return {
    timeout_seconds: segundos,
    message,
    additional_soft_timeout_messages,
    randomize_fillers: true,
    use_llm_generated_message: false,
    max_soft_timeouts_per_generation: 1,
  };
}

const tools = [
  webhook(
    "registrar_reclamo",
    "Registra el reclamo de postventa. Úsala solo después de diagnosticar y de leerle a la persona sus datos (nombre, proyecto, unidad dígito por dígito y resumen del problema) y que ella diga que están bien. Devuelve el reclamo_id.",
    "/tools/registrar-reclamo",
    {
      nombre_cliente: texto("Nombre del propietario que llama, tal como lo confirmó"),
      proyecto: texto(
        "Proyecto inmobiliario: Edificio Mirador Ñuñoa, Condominio Los Robles Chicureo o Edificio Parque Providencia",
      ),
      unidad: texto("Departamento o casa con su número, por ejemplo 'depto 1204' o 'casa 15'"),
      categoria: texto(
        "Una de: humedad, filtracion, electrico, gasfiteria, terminaciones, ventanas_puertas, otro",
      ),
      descripcion: texto(
        "Resumen del problema en una o dos frases, con lo que contó el cliente (desde cuándo, dónde, si empeora)",
      ),
      // Lo que la IA extrae para las reglas de garantía (src/dominio/garantias.ts). La IA no
      // decide la garantía, quién va ni la urgencia: eso lo calcula el Worker con reglas.
      partida: texto(
        "La parte de la vivienda que falla, una de: griferia_sanitarios (llaves, WC, ducha, lavaplatos), " +
          "agua_desagues (cañerías, desagües, filtración desde una cañería), electrico, gas_calefaccion (calefón, caldera, agua caliente), " +
          "ventanas_aluminios, puertas_quincalleria (puertas, chapas, manillas), pinturas_revestimientos (pintura, yeso, fisuras del yeso, manchas, hongos), " +
          "pisos, muebles (cocina, closets), impermeabilizacion (techo, terraza, lluvia), estructura (losas, vigas, muros estructurales). " +
          "Si no estás seguro, déjala vacía: el Worker la deduce de la descripción",
      ),
      mal_uso: texto(
        "Solo lo que la persona reconoció, separado por comas: no_ventila (no ventila o seca la condensación), " +
          "intervencion_propietario (lo perforó, modificó o arregló por su cuenta), falta_mantencion (no hizo la mantención del manual), " +
          "dano_accidental (golpe o accidente). Vacío si no reconoció nada. Nunca lo supongas ni lo preguntes como acusación",
      ),
      riesgos: texto(
        "Las señales de riesgo que contó, separadas por comas: sin_agua, filtracion_activa (cae agua ahora), " +
          "riesgo_electrico (chispas, olor a quemado, enchufe caliente), olor_a_gas, riesgo_salud (hongos con guagua, adultos mayores o enfermos), " +
          "sin_seguridad (no puede cerrar la puerta de entrada). Vacío si no hay",
      ),
      diagnostico: texto(
        "Lo que preguntaste, lo que la persona revisó y lo que probaron en la llamada, para que el técnico llegue sabiendo. Ejemplo: 'Mancha en muro que da al baño, a 1 m del suelo; no está mojada; ventila a diario'",
      ),
      resuelto_en_llamada: siNo(
        "true si el problema se solucionó durante la llamada con un arreglo simple (p. ej. apretar la llave, subir el automático) y no hace falta visita",
      ),
      datos_confirmados: siNo(
        "true solo si le leíste los datos a la persona y ella dijo que estaban bien",
      ),
      telefono_contacto: texto(
        "Teléfono de contacto si el cliente lo dio y lo confirmaste; si no, déjalo vacío",
      ),
      // Lo llena ElevenLabs (no el LLM): si la tool se reintenta, el Worker no crea otro reclamo.
      ...deLaLlamada,
    },
    ["nombre_cliente", "proyecto", "unidad", "categoria", "descripcion", "datos_confirmados"],
  ),
  webhook(
    "buscar_disponibilidad",
    "Busca horarios libres del equipo para la visita técnica de un reclamo registrado. Si la persona pidió un día, pásalo en fecha_preferida: devuelve las horas de ese día o, si no hay, el motivo y las más cercanas. Devuelve opciones con tecnico_id, inicio y cuando. Si la visita depende de que la constructora acepte la solicitud, no devuelve horas: anota la preferencia (preferencia_anotada: true) y no hay visita confirmada.",
    "/tools/buscar-disponibilidad",
    {
      reclamo_id: texto("El reclamo_id que devolvió registrar_reclamo, por ejemplo REC-1001"),
      fecha_preferida: texto(
        "El día que pidió la persona, como lo dijo: 'miércoles', 'mañana', 'pasado mañana', '23 de diciembre'. Vacío si no pidió un día",
      ),
      preferencia_horario: texto("manana, tarde o vacío, según lo que prefiera el cliente"),
      hora_preferida: texto(
        "La hora que dijo la persona, como número de 8 a 18 (p. ej. 11). Vacío si no dijo una hora. Se usa cuando la visita depende de que la constructora acepte: queda anotada como su preferencia",
      ),
      ...deLaLlamada,
    },
    ["reclamo_id"],
  ),
  webhook(
    "agendar_visita",
    "Llama por teléfono al técnico para confirmar la hora y, si dice que puede, agenda la visita. Puede tardar hasta un minuto. Antes, repite el día, la hora y quién va, espera que la persona diga que sí, y avísale que vas a llamar al técnico.",
    "/tools/agendar-visita",
    {
      reclamo_id: texto("El reclamo_id del reclamo"),
      tecnico_id: texto("El tecnico_id exacto de la opción elegida en buscar_disponibilidad"),
      inicio: texto(
        "El campo inicio exacto (fecha ISO) de la opción elegida en buscar_disponibilidad",
      ),
      confirmado_por_cliente: siNo("true solo si repetiste la opción y la persona dijo que sí"),
      ...deLaLlamada,
    },
    ["reclamo_id", "tecnico_id", "inicio", "confirmado_por_cliente"],
    // Espera la llamada al técnico (timbre + conversación); mientras, el cliente escucha música.
    {
      response_timeout_secs: 60,
      tool_call_sound: config.musicaEspera,
      tool_call_sound_behavior: "always",
      // Si la persona dice «ya, aquí espero» mientras suena el técnico, ElevenLabs abandonaba la
      // tool y el agente la pedía de nuevo («lo llamo de nuevo»). Mientras espera, no se interrumpe.
      disable_interruptions: true,
    },
  ),
  webhook(
    "solicitar_contacto_tecnico",
    "Deja registrada una solicitud para que un técnico de la especialidad contacte a la persona y coordine un horario (no promete plazo: el agente solo dice que quedó registrada y a quién quedó asignada). Úsala cuando ninguna hora le sirve o prefiere que la llamen. Antes, pide el teléfono y léelo de vuelta dígito por dígito.",
    "/tools/solicitar-contacto",
    {
      reclamo_id: texto("El reclamo_id del reclamo"),
      telefono: texto("Teléfono confirmado, por ejemplo '+56 9 8765 4321'"),
      motivo: texto(
        "Por qué la llaman y qué prefiere, por ejemplo 'ningún horario le sirve; prefiere miércoles en la tarde'",
      ),
      escalar: siNo(
        "true solo si agendar_visita respondió escalada: true (nadie del equipo confirmó): la solicitud queda asignada a la jefatura de postventa",
      ),
      ...deLaLlamada,
    },
    ["reclamo_id", "telefono", "motivo"],
  ),
  webhook(
    "derivar_a_persona",
    "Deja registrada una solicitud de devolución de llamada de una persona del equipo de postventa (no promete plazo: el agente solo dice que quedó registrada). Úsala cuando pide hablar con una persona o un jefe, cuando lo que pide está fuera de lo que puedes resolver, o cuando otra herramienta falló dos veces. Antes, pide el teléfono y léelo de vuelta dígito por dígito.",
    "/tools/derivar-persona",
    {
      telefono: texto("Teléfono confirmado, por ejemplo '+56 9 8765 4321'"),
      nombre_cliente: texto("Nombre del cliente si lo dijo; si no, vacío"),
      motivo: texto(
        "Por qué hay que llamarlo, corto, por ejemplo 'pide hablar con la supervisora' o 'consulta por el pie del depto'",
      ),
      reclamo_id: texto("El reclamo_id si ya se registró un reclamo en esta llamada; si no, vacío"),
      motivo_tipo: opciones(
        [
          "pide_persona",
          "agresion",
          "fuera_de_alcance",
          "emocional",
          "riesgo_vital",
          "manipulacion",
          "fallas_tecnicas",
          "sin_progreso",
          "limite",
        ],
        "El tipo de motivo: pide_persona (pidió hablar con alguien), agresion (amenazas o insultos sostenidos), " +
          "fuera_de_alcance (lo que pide no es de postventa), emocional (duelo, crisis, persona sola), " +
          "riesgo_vital (alguien herido o en peligro), manipulacion (insiste en que hagas algo que no corresponde), " +
          "fallas_tecnicas (otra herramienta falló dos veces), sin_progreso (la conversación no avanza), " +
          "limite (el sistema respondió control con accion derivar). Omítelo si no calza ninguno",
      ),
      ...deLaLlamada,
    },
    ["telefono", "motivo"],
  ),
  webhook(
    "registrar_encuesta",
    "Registra la nota del 1 al 7 que le puso la persona a la llamada, al final, antes de despedirte. Si no quiso contestar, úsala con no_quiso: true y no insistas.",
    "/tools/registrar-encuesta",
    {
      nota: { type: "integer", description: "La nota que dijo, un entero del 1 al 7" },
      comentario: texto("Lo que agregó sobre la llamada, corto; si no dijo nada, vacío"),
      no_quiso: siNo("true si no quiso poner nota"),
      reclamo_id: texto("El reclamo_id si se registró un reclamo en esta llamada; si no, vacío"),
      ...deLaLlamada,
    },
    [],
    // Es un registro rápido al final: sin anunciarlo («ya, lo anoto»).
    { pre_tool_speech: "auto", response_timeout_secs: 10 },
  ),
  webhook(
    "consultar_manual",
    "Busca en el manual de uso y mantención de la vivienda (CChC) y la ley de garantías qué preguntar, qué puede hacer la persona ahora y cuándo corresponde visita. Úsala apenas el problema suene a uso o mantención (condensación, hongos, fisuras finas, llave que gotea, desagüe lento, automático que salta, puerta o ventana dura) o cuando pregunten por la garantía. Devuelve dos o tres fichas cortas con su fuente.",
    "/tools/consultar-manual",
    {
      pregunta: texto(
        "El problema con las palabras de la persona, corto, por ejemplo 'vidrios mojados en la mañana' o 'salta el automático al prender el hervidor'",
      ),
      ...deLaLlamada,
    },
    ["pregunta"],
    // Es una búsqueda rápida: no hace falta anunciarla cada vez.
    { pre_tool_speech: "auto", response_timeout_secs: 10 },
  ),
  webhook(
    "alerta_crisis",
    "Protocolo de crisis. Úsala DE INMEDIATO, antes de decir nada, si la persona habla de matarse, morir, hacerse daño o no querer seguir viviendo, " +
      "o si hay un arma, un disparo, alguien herido, sangrando o que no respira, o una amenaza de matar o quemar. Ante la duda, úsala. " +
      "Avisa urgente a la jefatura. Di exactamente el para_decir que devuelve y, si lo pide, termina con end_call. No sigas con el reclamo.",
    "/tools/alerta-crisis",
    {
      tipo: opciones(
        ["autolesion", "violencia"],
        "autolesion (quiere matarse, morir o hacerse daño) o violencia (arma, disparo, persona herida o amenaza a otra persona)",
      ),
      frase: texto("Lo que dijo la persona, palabra por palabra, por ejemplo 'me voy a matar'"),
      ...deLaLlamada,
    },
    ["tipo", "frase"],
    // Atención: sin anunciarla y con espera corta. Motivo: en una crisis no hay que hacer esperar a la persona.
    { pre_tool_speech: "auto", response_timeout_secs: 8 },
  ),
  webhook(
    "cerrar_llamada",
    "Deja en la traza por qué termina la llamada. Úsala siempre justo antes de colgar con end_call, después de despedirte. Cerrar la llamada NO cierra ni resuelve el reclamo: si quedó pendiente, sigue abierto y en revisión.",
    "/tools/cerrar-llamada",
    {
      motivo: opciones(
        [
          "resuelto_en_llamada",
          "registrado_pendiente",
          "derivado",
          "sin_respuesta",
          "broma",
          "abuso",
          "fuera_de_alcance",
          "manipulacion",
          "limite",
          "falla_tecnica",
          "cliente_se_despide",
        ],
        "Por qué termina: resuelto_en_llamada (se arregló en la llamada), registrado_pendiente (el aviso quedó registrado y sigue abierto), " +
          "derivado (quedó una solicitud para una persona del equipo), sin_respuesta (silencio o se cortó), broma (llamada de broma o no real, o un bot), " +
          "abuso (amenazas o insultos sostenidos después de poner el límite), fuera_de_alcance (no era de postventa), " +
          "manipulacion (insistió en que revelaras o hicieras algo que no corresponde), limite (el sistema respondió control con accion finalizar), " +
          "falla_tecnica (las herramientas no respondieron), cliente_se_despide (la persona terminó la conversación)",
      ),
      detalle: texto("Una frase corta con lo que pasó, si aporta; si no, vacío"),
      reclamo_id: texto("El reclamo_id si se registró un reclamo en esta llamada; si no, vacío"),
      ...deLaLlamada,
    },
    ["motivo"],
    // Es lo último antes de colgar: sin anunciarla, para no hablar después de la despedida.
    { pre_tool_speech: "auto", response_timeout_secs: 10 },
  ),
];

const COLGAR_CLIENTE =
  "Cuelga la llamada. Úsala solo después de despedirte y de llamar a cerrar_llamada con el motivo, en esa misma respuesta. " +
  "Nunca la uses mientras la persona está contando algo o preguntando, ni en medio de una emergencia (gas, agua cayendo, electricidad, alguien en peligro).";
const COLGAR_TECNICO =
  "Cuelga la llamada. Úsala solo después de registrar la respuesta con responder_consulta y de despedirte, cuando el técnico ya no tiene dudas.";

function conversationConfig(
  toolIds,
  secretId,
  {
    texto = prompt,
    primero = primerMensaje,
    variables,
    rellenos = RELLENOS_CLIENTE,
    esperaRelleno = ESPERA_RELLENO_S,
    colgar = false,
    descripcionColgar = COLGAR_CLIENTE,
    agente = "cliente",
    secretoGatewayId = null,
  } = {},
) {
  const llm = claudePropio
    ? {
        llm: "custom-llm",
        custom_llm: {
          url: config.llmUrl,
          model_id: modeloLlm,
          api_key: { secret_id: secretId },
          ...headersGateway(agente, secretoGatewayId),
        },
        cascade_timeout_seconds: ESPERA_LLM_S,
        // Si Claude no responde, ElevenLabs sigue con su LLM por defecto en vez de cortar.
        backup_llm_config: { preference: "default" },
      }
    : { llm: config.llm };
  return {
    agent: {
      first_message: primero,
      language: "es",
      ...(variables ? { dynamic_variables: { dynamic_variable_placeholders: variables } } : {}),
      // Los Claude nuevos rechazan `temperature` («deprecated for this model»): con null no se manda.
      prompt: {
        prompt: texto,
        ...llm,
        temperature: claudePropio ? null : 0.7,
        tool_ids: toolIds,
        // Los dos agentes cuelgan solo después de despedirse.
        ...(colgar
          ? {
              built_in_tools: {
                end_call: {
                  name: "end_call",
                  description: descripcionColgar,
                  params: { system_tool_type: "end_call" },
                },
              },
            }
          : {}),
      },
    },
    // Topes que no dependen del modelo: duración máxima y silencios.
    conversation: { max_duration_seconds: limites.duracionMaxima },
    turn: {
      soft_timeout_config: relleno(rellenos, esperaRelleno),
      turn_timeout: limites.esperaSilencio,
      silence_end_call_timeout: limites.silencioCorta,
    },
    tts: {
      voice_id: config.voiceId,
      model_id: config.ttsModel,
      // Estabilidad baja = más expresiva y menos monótona.
      stability: 0.4,
      // Motivo: la llamada de la final tiene que durar dos minutos como máximo. ElevenLabs acepta de 0,7 a 1,2.
      speed: 1.1,
      similarity_boost: 0.8,
    },
  };
}

async function api(metodo, ruta, body) {
  const r = await fetch(`${config.api}${ruta}`, {
    method: metodo,
    headers: { "xi-api-key": config.apiKey, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error(`ElevenLabs respondió ${r.status} en ${metodo} ${ruta}:`);
    console.error(JSON.stringify(datos, null, 2));
    process.exit(1);
  }
  return datos;
}

function sinSecreto(valor) {
  let texto = JSON.stringify(valor);
  for (const secreto of [config.toolsSecret, config.anthropicKey, config.aiGatewayToken])
    if (secreto) texto = texto.replaceAll(secreto, "***");
  return JSON.parse(texto);
}

const huella = (valor) => createHash("sha256").update(valor).digest("hex").slice(0, 16);

if (mostrar) {
  console.log(
    JSON.stringify(
      sinSecreto({
        tools: [...tools, toolTecnico],
        agente: {
          name: `Postventa ${config.inmobiliaria}`,
          conversation_config: conversationConfig(
            tools.map(() => "<id>"),
            "<secreto>",
            { secretoGatewayId: config.aiGatewayToken ? "<secreto-gateway>" : null, colgar: true },
          ),
        },
      }),
      null,
      2,
    ),
  );
  process.exit(0);
}

const previo =
  existsSync(archivoAgente) && !forzar ? JSON.parse(readFileSync(archivoAgente, "utf8")) : {};
// .agente.json viejo: tool_ids en el orden de las tres primeras tools.
const idsPrevios =
  previo.tools ??
  Object.fromEntries((previo.tool_ids ?? []).map((id, i) => [tools[i]?.tool_config.name, id]));

const idsTools = {};
for (const tool of [...tools, toolTecnico]) {
  const nombre = tool.tool_config.name;
  if (idsPrevios[nombre]) {
    await api("PATCH", `/v1/convai/tools/${idsPrevios[nombre]}`, tool);
    idsTools[nombre] = idsPrevios[nombre];
    console.log(`Tool ${nombre}: actualizada (${idsTools[nombre]})`);
  } else {
    const { id } = await api("POST", "/v1/convai/tools", tool);
    idsTools[nombre] = id;
    console.log(`Tool ${nombre}: creada (${id})`);
  }
}

/** Guarda un valor como secreto de ElevenLabs (o lo actualiza si cambió); devuelve { id, huella }. */
async function secretoElevenLabs(anterior, nombre, valor, etiqueta) {
  const nueva = huella(valor);
  if (!anterior) {
    const { secret_id } = await api("POST", "/v1/convai/secrets", {
      type: "new",
      name: nombre,
      value: valor,
    });
    console.log(`${etiqueta} guardada como secreto en ElevenLabs.`);
    return { id: secret_id, huella: nueva };
  }
  if (anterior.huella === nueva) return anterior;
  await api("PATCH", `/v1/convai/secrets/${anterior.id}`, {
    type: "update",
    name: nombre,
    value: valor,
  });
  console.log(`${etiqueta}: secreto actualizado en ElevenLabs.`);
  return { ...anterior, huella: nueva };
}

// La key de Anthropic va como secreto de ElevenLabs; si cambió, se actualiza.
let secreto = previo.secreto_anthropic ?? null;
if (claudePropio)
  secreto = await secretoElevenLabs(
    secreto,
    "anthropic-api-key-postventa",
    config.anthropicKey,
    "Key de Anthropic",
  );
// El token de AI Gateway (si el gateway es autenticado) va en cf-aig-authorization.
let secretoGateway = previo.secreto_ai_gateway ?? null;
if (claudePropio && conGateway && config.aiGatewayToken)
  secretoGateway = await secretoElevenLabs(
    secretoGateway,
    "cf-aig-token-postventa",
    `Bearer ${config.aiGatewayToken}`,
    "Token de AI Gateway",
  );
const secretoGatewayId = conGateway && config.aiGatewayToken ? secretoGateway?.id : null;

const conversation_config = conversationConfig(
  tools.map((t) => idsTools[t.tool_config.name]),
  secreto?.id,
  // Cuelga solo después de despedirse: si no, quedaba diciendo «chao» cada vez que la persona respondía.
  { secretoGatewayId, colgar: true },
);
let agentId = previo.agent_id;
if (agentId) {
  await api("PATCH", `/v1/convai/agents/${agentId}`, { conversation_config });
  console.log(`Agente ${agentId} actualizado (prompt, voz, LLM y tools).`);
} else {
  ({ agent_id: agentId } = await api("POST", "/v1/convai/agents/create", {
    name: `Postventa ${config.inmobiliaria}`,
    tags: ["vibesolvers", "demo"],
    conversation_config,
  }));
  console.log(`\nAgente creado: ${agentId}`);
  console.log(`Pon AGENT_ID = "${agentId}" en wrangler.jsonc y despliega con \`pnpm run deploy\`.`);
}
// El agente que llama al técnico: su primer mensaje es la pregunta, que manda /tecnico.
const configTecnico = conversationConfig([idsTools.responder_consulta], secreto?.id, {
  texto: promptTecnico,
  primero: "{{pregunta}}",
  variables: {
    pregunta: "Hola, te llamo de postventa por una visita. ¿Puedes ir mañana a las 11?",
    detalle: "Visita propuesta: mañana a las 11. Cliente: (de prueba).",
    consulta_id: "TEL-0",
    tecnico: "Jorge",
  },
  rellenos: RELLENOS_TECNICO,
  esperaRelleno: ESPERA_RELLENO_TECNICO_S,
  colgar: true,
  descripcionColgar: COLGAR_TECNICO,
  agente: "tecnico",
  secretoGatewayId,
});
let agenteTecnico = previo.agent_tecnico_id;
if (agenteTecnico) {
  await api("PATCH", `/v1/convai/agents/${agenteTecnico}`, { conversation_config: configTecnico });
  console.log(`Agente del técnico ${agenteTecnico} actualizado.`);
} else {
  ({ agent_id: agenteTecnico } = await api("POST", "/v1/convai/agents/create", {
    name: `Postventa ${config.inmobiliaria} → técnico`,
    tags: ["vibesolvers", "demo"],
    conversation_config: configTecnico,
  }));
  console.log(
    `Agente del técnico creado: ${agenteTecnico}. Ponlo en TECNICO_AGENT_ID de ${cliente ? `clientes/${cliente}/` : ""}wrangler.jsonc y despliega.`,
  );
}
console.log(
  `LLM: ${claudePropio ? `${modeloLlm} con tu key de Anthropic${conGateway ? ", vía AI Gateway" : ""}` : config.llm}. Voz: ${config.voiceId}.`,
);
writeFileSync(
  archivoAgente,
  JSON.stringify(
    {
      agent_id: agentId,
      agent_tecnico_id: agenteTecnico,
      tools: idsTools,
      secreto_anthropic: secreto,
      secreto_ai_gateway: secretoGateway,
      actualizado: new Date().toISOString(),
    },
    null,
    2,
  ) + "\n",
);
