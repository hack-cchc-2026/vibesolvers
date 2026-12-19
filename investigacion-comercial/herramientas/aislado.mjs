// Llama a Claude en un proceso aislado: sin herramientas (--tools ""), sin servidores MCP
// (--strict-mcp-config sin --mcp-config), sin configuración de usuario ni de proyecto
// (--setting-sources ""), sin guardar la sesión, y desde una carpeta vacía fuera del
// repositorio (no hay CLAUDE.md ni memoria que descubrir). El modelo solo ve el system prompt
// y el mensaje que se le pasan: no puede leer archivos, ni el repositorio, ni otras reuniones.
//
// Así se garantiza el aislamiento por construcción, no pidiéndole al modelo que ignore algo.

import { spawn } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Carpeta vacía desde la que corren todos los procesos aislados. */
export const SALA = join(tmpdir(), "atalaya-sala-aislada");
mkdirSync(SALA, { recursive: true });

/** Comprueba que la sala siga vacía (si alguien deja un archivo ahí, se detiene todo). */
export function verificarSala() {
  const contenido = readdirSync(SALA);
  if (contenido.length) throw new Error(`La sala aislada no está vacía: ${contenido.join(", ")}`);
}

/**
 * @param {{ modelo: "sonnet" | "opus", system?: string, systemArchivo?: string, mensaje: string, esfuerzo?: string, intentos?: number, timeoutMs?: number }} p
 * @returns {Promise<{ texto: string, costo: number, modelo: string[], ms: number }>}
 */
export async function llamarAislado(p) {
  verificarSala();
  const args = [
    "-p",
    "--model",
    p.modelo,
    "--tools",
    "",
    "--strict-mcp-config",
    "--setting-sources",
    "",
    "--no-session-persistence",
    "--output-format",
    "json",
  ];
  if (p.systemArchivo) args.push("--system-prompt-file", p.systemArchivo);
  else if (p.system) args.push("--system-prompt", p.system);
  if (p.esfuerzo) args.push("--effort", p.esfuerzo);
  const intentos = p.intentos ?? 3;
  let ultimo;
  for (let i = 1; i <= intentos; i++) {
    try {
      return await correr(args, p.mensaje, p.timeoutMs ?? 600_000);
    } catch (e) {
      ultimo = e;
      await new Promise((r) => setTimeout(r, 5000 * i));
    }
  }
  throw ultimo;
}

function correr(args, mensaje, timeoutMs) {
  return new Promise((resolver, rechazar) => {
    const inicio = Date.now();
    const hijo = spawn("claude", args, { cwd: SALA, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const reloj = setTimeout(() => hijo.kill("SIGKILL"), timeoutMs);
    hijo.stdout.on("data", (d) => (out += d));
    hijo.stderr.on("data", (d) => (err += d));
    hijo.on("close", (codigo) => {
      clearTimeout(reloj);
      try {
        const j = JSON.parse(out);
        if (codigo !== 0 || j.is_error || !j.result?.trim())
          throw new Error(`claude terminó con ${codigo}: ${(j.result || err).slice(0, 300)}`);
        resolver({
          texto: j.result.trim(),
          costo: j.total_cost_usd ?? 0,
          modelo: Object.keys(j.modelUsage ?? {}),
          ms: Date.now() - inicio,
        });
      } catch (e) {
        rechazar(e instanceof Error ? e : new Error(String(e) + err.slice(0, 300)));
      }
    });
    hijo.stdin.end(mensaje);
  });
}
