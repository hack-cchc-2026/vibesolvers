// Lo que se ve del acceso por rol (docs/acceso.md): la página clara cuando no se puede entrar
// (sin identidad, sin rol o un rol que no ve esa página) y, en las páginas de operación, quién
// entró y con qué rol en lugar del selector «Actuar como».

import { NOMBRE_ACTOR, type ActorGobernanza } from "../dominio/gobernanza.ts";
import { ESTILOS, escapar } from "./comun.ts";

/** 401 o 403: qué pasó y qué hacer, sin datos del sistema. */
export function paginaSinAcceso(
  inmobiliaria: string,
  titulo: string,
  detalle: string,
  quePuedoHacer: string,
): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} · ${escapar(inmobiliaria)}</title>
<style>${ESTILOS} main { max-width: 560px; margin: 12vh auto; padding: 0 20px; }</style></head>
<body><main class="tarjeta">
<p class="kicker">${escapar(inmobiliaria)} · postventa</p>
<h1>${escapar(titulo)}</h1>
<p>${escapar(detalle)}</p>
<p class="gris">${escapar(quePuedoHacer)}</p>
</main></body></html>`;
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
