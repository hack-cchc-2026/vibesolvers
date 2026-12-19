// Lo que se lee de las variables del Worker (wrangler.jsonc → vars).

/** El nombre con que se presenta el agente; «Javi» si NOMBRE_AGENTE viene vacío. */
export function nombreAgente(env: Env): string {
  return env.NOMBRE_AGENTE || "Javi";
}
