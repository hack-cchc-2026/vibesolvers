// Respuestas y lectura de pedidos HTTP del Worker.

export function json(datos: unknown, status = 200): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function html(cuerpo: string): Response {
  return new Response(cuerpo, { headers: { "content-type": "text/html; charset=utf-8" } });
}

/** Un archivo para descargar (el .ics de una visita, el CSV de la constructora). */
export function descarga(contenido: string, tipo: string, nombre: string): Response {
  return new Response(contenido, {
    headers: {
      "content-type": tipo,
      "content-disposition": `attachment; filename="${nombre}"`,
      "cache-control": "no-store",
    },
  });
}

/** El cuerpo del pedido si es un objeto JSON; null si no lo es o no se puede leer. */
export async function leerObjeto(
  request: Request,
  maxBytes = 1_000_000,
): Promise<Record<string, unknown> | null> {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;
    const crudo = await request.text();
    if (crudo.length > maxBytes) return null;
    const body: unknown = JSON.parse(crudo);
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Compara el secreto de las tools sin cortar en la primera diferencia. */
export function mismoSecreto(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
