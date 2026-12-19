// Lo que se ve del acceso por rol (docs/acceso.md): la página clara cuando no se puede entrar
// (sin identidad, sin rol o un rol que no ve esa página) y, en las páginas de operación, quién
// entró y con qué rol en lugar del selector «Actuar como».

import { NOMBRE_ACTOR, type ActorGobernanza } from "../dominio/gobernanza.ts";
import { ESTILOS, escapar } from "./comun.ts";
import { cabezaHtml } from "./marco.ts";
import { firma, LEMA } from "./marca.ts";

const ESTILOS_SIN_ACCESO = `
  body { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; }
  .sin-acceso { width: 100%; max-width: 34rem; }
  .sin-acceso .tarjeta { padding: 2rem; margin: 1.5rem 0 1rem; }
  .sin-acceso h1 { font-size: 1.625rem; margin-bottom: .75rem; overflow-wrap: anywhere; }
  .sin-acceso p { margin: 0 0 .75rem; overflow-wrap: anywhere; }
  .sin-acceso .tarjeta p:last-child { margin: 0; }
`;

/** 401 o 403: qué pasó y qué hacer, sin datos del sistema. */
export function paginaSinAcceso(
  inmobiliaria: string,
  titulo: string,
  detalle: string,
  quePuedoHacer: string,
): string {
  return `<!doctype html>
<html lang="es">
<head>
${cabezaHtml(`${titulo} · ${inmobiliaria}`, `${ESTILOS}${ESTILOS_SIN_ACCESO}`)}
</head>
<body><main class="sin-acceso">
<span title="${LEMA}">${firma(168)}</span>
<div class="tarjeta">
<h1>${escapar(titulo)}</h1>
<p>${escapar(detalle)}</p>
<p class="gris">${escapar(quePuedoHacer)}</p>
</div>
<p class="gris">${escapar(inmobiliaria)} · postventa</p>
</main></body>
</html>`;
}

/**
 * Con Access, el selector del actor se cambia por quién entró y su rol: el servidor usa el rol
 * aunque el navegador mande otro x-actor. El select queda oculto y fijo para que el script de
 * operación siga mandando el mismo encabezado.
 */
export function conIdentidad(
  html: string,
  identidad: { correo: string; actor: ActorGobernanza },
): string {
  const rol = NOMBRE_ACTOR[identidad.actor];
  return html.replace(
    /<label id="actuar-como"[^>]*>[\s\S]*?<select id="actor"([^>]*)>[\s\S]*?<\/select><\/label>/,
    (_, atributos: string) =>
      `<span id="actuar-como" class="identidad" style="margin-left:auto">Entraste como <b>${escapar(identidad.correo)}</b> · ${escapar(rol)}` +
      `<select id="actor"${atributos} disabled hidden><option value="${escapar(identidad.actor)}" selected>${escapar(rol)}</option></select></span>`,
  );
}
