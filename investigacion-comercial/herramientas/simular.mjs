// Reuniones comerciales simuladas entre el oferente de ATALAYA (Opus) y cada inmobiliaria
// (Sonnet). Cada mensaje lo escribe un proceso aislado nuevo (aislado.mjs):
// - el comprador recibe solo su perfil, reglas de conducta neutras y la conversación de SU
//   reunión. No sabe nada de ATALAYA salvo lo que el oferente le escribe;
// - el oferente recibe solo el dossier del producto, sus reglas y la conversación de ESTA
//   reunión. No ve el perfil del comprador ni otras reuniones.
// Ninguno de los dos tiene herramientas, archivos, repositorio ni memoria entre llamadas.
//
//   node investigacion-comercial/herramientas/simular.mjs [--solo <id>] [--paralelo N] [--max-turnos N]
//
// Guarda cada mensaje apenas existe (conversaciones/<id>.json y .md), así que se puede
// interrumpir y reanudar: una reunión terminada no se repite; una a medias sigue donde quedó.
// Al terminar cada reunión pide al comprador su reflexión privada (evaluaciones/<id>.md).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { llamarAislado } from "./aislado.mjs";
import { CANARIO, RAIZ, elenco as leerElenco, leerPerfil, sistemaComprador, sistemaOferente } from "./contextos.mjs";

const arg = (n, d) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : d;
};
const SOLO = arg("--solo", "");
const PARALELO = Number(arg("--paralelo", 4));
const MAX_TURNOS = Number(arg("--max-turnos", 14));
const FIN = "[FIN_REUNION]";
const SISTEMA_OFERENTE = sistemaOferente();
const elenco = leerElenco();

/** Controles de aislamiento sobre lo que efectivamente se envía a cada proceso. */
function revisarComprador(item, system, mensaje) {
  const todo = system + mensaje;
  if (todo.includes(CANARIO) || todo.includes("# Dossier de ATALAYA"))
    throw new Error(`AISLAMIENTO: el dossier llegó al comprador ${item.id}`);
  for (const otro of elenco)
    if (otro.id !== item.id && todo.includes(otro.empresa))
      throw new Error(`AISLAMIENTO: ${item.id} recibió el nombre de ${otro.empresa}`);
}
function revisarOferente(item, perfil, mensaje) {
  const privada = perfil.split(/^## Información privada/m)[1]?.trim().slice(0, 160);
  if (privada && mensaje.includes(privada))
    throw new Error(`AISLAMIENTO: la información privada de ${item.id} llegó al oferente`);
  if (mensaje.includes("# Tu empresa y tu persona"))
    throw new Error(`AISLAMIENTO: el perfil de ${item.id} llegó al oferente`);
  for (const otro of elenco)
    if (otro.id !== item.id && mensaje.includes(otro.empresa))
      throw new Error(`AISLAMIENTO: el oferente recibió el nombre de ${otro.empresa} en la reunión de ${item.id}`);
}

function transcripcion(mensajes, yo) {
  return mensajes
    .map((m) =>
      m.de === yo
        ? `TÚ: ${m.texto}`
        : `${m.de === "oferente" ? "EQUIPO ATALAYA (VibeSolvers)" : "INMOBILIARIA"}: ${m.texto}`,
    )
    .join("\n\n");
}

function guardar(r) {
  const base = join(RAIZ, "conversaciones", r.id);
  writeFileSync(`${base}.json`, JSON.stringify(r, null, 2) + "\n");
  const md = [
    `# Reunión con ${r.empresa}`,
    "",
    `- Comprador: Sonnet (${r.modelos.comprador.join(", ") || "—"}), con el perfil \`perfiles/${r.id}.md\`.`,
    `- Oferente: Opus (${r.modelos.oferente.join(", ") || "—"}), con el dossier \`oferente/dossier.md\`.`,
    `- Estado: ${r.estado}${r.fin ? ` (${r.fin})` : ""} · ${r.mensajes.length} mensajes · inicio ${r.inicio}`,
    "",
    "Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.",
    "",
    ...r.mensajes.map(
      (m) => `### ${m.de === "oferente" ? "ATALAYA (oferente)" : r.empresa}\n\n${m.texto}\n`,
    ),
  ].join("\n");
  writeFileSync(`${base}.md`, md);
}

async function reunion(item) {
  const archivo = join(RAIZ, "conversaciones", `${item.id}.json`);
  const perfil = leerPerfil(item.id);
  const sistema = sistemaComprador(perfil);
  const r = existsSync(archivo)
    ? JSON.parse(readFileSync(archivo, "utf8"))
    : {
        id: item.id,
        empresa: item.empresa,
        inicio: new Date().toISOString(),
        estado: "en_curso",
        mensajes: [],
        modelos: { comprador: [], oferente: [] },
      };
  const anotar = (rol, res) => {
    for (const m of res.modelo) if (!r.modelos[rol].includes(m)) r.modelos[rol].push(m);
  };

  while (r.estado === "en_curso") {
    const turnoOferente = r.mensajes.filter((m) => m.de === "oferente").length;
    const tocaOferente = r.mensajes.length % 2 === 0;
    if (tocaOferente) {
      const mensaje = r.mensajes.length
        ? `Reunión por chat con ${item.empresa}. Conversación hasta ahora:\n\n${transcripcion(r.mensajes, "oferente")}\n\n---\nEscribe tu próximo mensaje a la inmobiliaria. Responde solo con el texto del mensaje.${turnoOferente >= MAX_TURNOS - 2 ? " La reunión está por terminar: ve cerrando con próximos pasos concretos." : ""}`
        : `Reunión por chat con ${item.empresa}. Aún no conoces a la persona que asiste. Escribe tu mensaje de apertura. Responde solo con el texto del mensaje.`;
      revisarOferente(item, perfil, mensaje);
      const res = await llamarAislado({ modelo: "opus", systemArchivo: SISTEMA_OFERENTE, mensaje });
      anotar("oferente", res);
      r.mensajes.push({ de: "oferente", texto: res.texto, ms: res.ms });
    } else {
      const ultimo = turnoOferente >= MAX_TURNOS;
      const mensaje = `Conversación de tu reunión hasta ahora:\n\n${transcripcion(r.mensajes, "comprador")}\n\n---\nEscribe tu próximo mensaje. Responde solo con el texto del mensaje.${ultimo ? ` El tiempo de la reunión se acabó: despídete y termina con ${FIN}.` : ""}`;
      revisarComprador(item, sistema, mensaje);
      const res = await llamarAislado({ modelo: "sonnet", system: sistema, mensaje });
      anotar("comprador", res);
      const termina = res.texto.includes(FIN);
      r.mensajes.push({ de: "comprador", texto: res.texto.replace(FIN, "").trim(), ms: res.ms });
      if (termina || ultimo) {
        r.estado = "terminada";
        r.fin = termina && !ultimo ? "la inmobiliaria cerró la reunión" : "se acabó el tiempo";
        r.termino = new Date().toISOString();
      }
    }
    guardar(r);
  }

  const evaluacion = join(RAIZ, "evaluaciones", `${item.id}.md`);
  if (!existsSync(evaluacion)) {
    const pedido = readFileSync(join(RAIZ, "herramientas", "pedido-reflexion.md"), "utf8");
    const mensajeReflexion = `La reunión terminó. Esta fue la conversación completa:\n\n${transcripcion(r.mensajes, "comprador")}\n\n---\n${pedido}`;
    revisarComprador(item, sistema, mensajeReflexion);
    const res = await llamarAislado({ modelo: "sonnet", system: sistema, mensaje: mensajeReflexion });
    writeFileSync(
      evaluacion,
      `# Reflexión privada de ${item.empresa}\n\nEscrita por el agente comprador (Sonnet, ${res.modelo.join(", ")}) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.\n\n${res.texto}\n`,
    );
  }
  return `${r.mensajes.length} mensajes, ${r.fin}`;
}

const cola = elenco.filter((e) => !SOLO || e.id === SOLO);
if (!cola.length) throw new Error(`No hay reuniones para ${SOLO || "el elenco"}`);
console.log(`Reuniones: ${cola.length}, en paralelo: ${PARALELO}, máximo ${MAX_TURNOS} turnos del oferente`);
await Promise.all(
  Array.from({ length: PARALELO }, async () => {
    for (let item = cola.shift(); item; item = cola.shift()) {
      try {
        console.log(`${new Date().toISOString()} ${item.id}: empieza`);
        console.log(`${new Date().toISOString()} ${item.id}: ${await reunion(item)}`);
      } catch (e) {
        console.error(`${new Date().toISOString()} ${item.id}: FALLÓ ${e.message}`);
      }
    }
  }),
);
