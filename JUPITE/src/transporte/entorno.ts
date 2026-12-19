// Lo que se lee de las variables del Worker (wrangler.jsonc → vars).

/** El nombre con que se presenta el agente; «Javi» si NOMBRE_AGENTE viene vacío. */
export function nombreAgente(env: Env): string {
  return env.NOMBRE_AGENTE || "Javi";
}

/**
 * La clave de Anthropic para revisar las fotos del chat con Claude (visión). Es un secreto
 * opcional (`pnpm exec wrangler secret put ANTHROPIC_API_KEY` o .dev.vars), no un binding de
 * wrangler.jsonc: sin ella, las fotos quedan «sin validar» y no se llama a nadie.
 */
export function claveAnthropic(env: Env): string | null {
  const valor = (env as Env & { ANTHROPIC_API_KEY?: unknown }).ANTHROPIC_API_KEY;
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}
