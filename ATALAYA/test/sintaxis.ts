// Revisión de los scripts en línea de las páginas de operación (mismo criterio que paginas.test.ts).

import { spawnSync } from "node:child_process";

/** Los <script> en línea de una página. */
export function scriptsEnLinea(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? "");
}

/** Los <script type="module"> en línea de una página. */
export function modulosEnLinea(html: string): string[] {
  return [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? "");
}

/** "" si el código es JS válido (como módulo si `modulo`); si no, el error de Node. */
export function errorDeSintaxis(codigo: string, modulo = false): string {
  const tipo = modulo ? "module" : "commonjs";
  const r = spawnSync(process.execPath, [`--input-type=${tipo}`, "--check", "-"], {
    input: codigo,
    encoding: "utf8",
  });
  return r.status === 0 ? "" : r.stderr;
}
