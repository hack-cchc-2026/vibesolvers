// Arma el contexto (system prompt) de cada lado. Lo usan simular.mjs y verificar-aislamiento.mjs,
// así la verificación prueba exactamente lo mismo que reciben las reuniones.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Marca que solo existe en el contexto del oferente: si aparece en lo que recibe un comprador, se detiene todo. */
export const CANARIO = "CANARIO-OFERENTE-5c9e1d";

const leer = (...p) => readFileSync(join(RAIZ, ...p), "utf8");

/** Escribe oferente/system-prompt.md (reglas + canario + dossier) y devuelve su ruta. */
export function sistemaOferente() {
  const ruta = join(RAIZ, "oferente", "system-prompt.md");
  writeFileSync(
    ruta,
    `${leer("herramientas", "reglas-oferente.md")}\n\n<!-- ${CANARIO} -->\n\n---\n\n# Dossier de ATALAYA\n\n${leer("oferente", "dossier.md")}`,
  );
  return ruta;
}

export const leerPerfil = (id) => leer("perfiles", `${id}.md`);

export const sistemaComprador = (perfil) =>
  `${leer("herramientas", "reglas-comprador.md")}\n\n---\n\n# Tu empresa y tu persona\n\n${perfil}`;

export const elenco = () => JSON.parse(leer("perfiles", "elenco.json"));
