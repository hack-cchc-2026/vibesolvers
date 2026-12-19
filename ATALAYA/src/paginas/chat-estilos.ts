// Estilos e íconos del chat (/chat y las vistas de celular). Usan los tokens de comun.ts: lo que
// escribe quien mira va sobre Bruma y lo que recibe sobre la superficie; Noche en la cabecera del
// celular; verde, ámbar y rojo solo en el estado de la revisión de una foto.

export const ESTILOS_CHAT = `
  .hilo { overflow-y: auto; padding: 1.125rem 1.125rem .75rem; display: flex; flex-direction: column; gap: .375rem; min-height: 0; background: var(--fondo); overscroll-behavior: contain; }
  .hilo .sin-datos { margin: auto; border: 0; padding: 1rem; }
  .hilo .cargando { margin: auto; color: var(--tinta-2); font-size: .875rem; }
  .dia { align-self: center; font-size: .78125rem; color: var(--tinta-2); margin: .875rem 0 .375rem; }
  .dia::first-letter { text-transform: uppercase; }
  .burbuja { max-width: min(80%, 34rem); padding: .5rem .8125rem .375rem; border-radius: 1.125rem; font-size: .9375rem; line-height: 1.45;
    background: var(--superficie); border: 1px solid var(--linea); overflow-wrap: anywhere; }
  .burbuja.mia { align-self: flex-end; background: var(--acento-suave); border-color: transparent; border-bottom-right-radius: .3125rem; }
  .burbuja.otra { align-self: flex-start; border-bottom-left-radius: .3125rem; }
  .burbuja .autor { display: block; font-size: .78125rem; font-weight: 600; color: var(--enlace); margin-bottom: .125rem; }
  .burbuja .hora { display: block; text-align: right; font-size: .6875rem; line-height: 1.2; font-variant-numeric: tabular-nums; color: var(--tinta-2); margin-top: .1875rem; }
  .burbuja p { margin: 0; white-space: pre-wrap; }
  .burbuja .asunto { display: block; font-weight: 600; margin-bottom: .125rem; }
  .burbuja .canal { display: block; font-size: .75rem; color: var(--tinta-2); margin-top: .375rem; }
  .burbuja img { display: block; max-width: 100%; max-height: 20rem; border-radius: .625rem; margin: .125rem 0 .375rem; background: var(--tablero); }
  .sistema { align-self: center; max-width: 86%; text-align: center; font-size: .8125rem; color: var(--tinta-2); background: var(--tablero); border-radius: .625rem; padding: .375rem .75rem; }
  .revision { display: flex; flex-wrap: wrap; gap: .375rem; align-items: center; font-size: .75rem; margin-top: .125rem; }
  .doc { display: grid; grid-template-columns: 2rem 1fr; gap: .125rem .75rem; align-items: center; padding: .625rem .75rem; border-radius: .625rem;
    background: var(--fondo); border: 1px solid var(--linea); color: var(--tinta); margin: .125rem 0 .25rem; }
  .doc svg { width: 1.75rem; height: 1.75rem; color: var(--acento); grid-row: span 2; }
  .doc b { font-size: .875rem; }
  .doc .acciones-doc { display: flex; gap: .25rem 1rem; flex-wrap: wrap; font-size: .8125rem; }
  .doc a { font-weight: 600; padding: .1875rem 0; }
  .composer { display: flex; align-items: flex-end; gap: .5rem; padding: .625rem .75rem max(.75rem, env(safe-area-inset-bottom)); border-top: 1px solid var(--linea); background: var(--superficie); }
  .composer textarea { flex: 1; min-width: 0; resize: none; min-height: 2.75rem; max-height: 9rem; border-radius: 1.375rem; padding: .625rem 1rem; font-size: 1rem; background: var(--fondo); }
  .composer textarea:focus { border-radius: 1.375rem; }
  .icono { flex: none; width: 2.75rem; height: 2.75rem; padding: 0; border-radius: 50%; display: inline-grid; place-items: center; position: relative;
    border: 1px solid transparent; background: transparent; color: var(--tinta-2); cursor: pointer; text-decoration: none; }
  .icono:hover { background: var(--tablero); color: var(--enlace); border-color: transparent; }
  .icono:focus-visible, .icono:focus-within { outline: 2px solid var(--acento); outline-offset: 1px; border-radius: 50%; }
  .icono svg { width: 1.375rem; height: 1.375rem; }
  .icono input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 0; }
  .icono.enviar { background: var(--accion); color: var(--accion-tinta); }
  .icono.enviar:hover { background: var(--accion-encima); color: var(--accion-tinta); }
  .cab-chat { display: flex; align-items: center; gap: .75rem; padding: .75rem 1rem; border-bottom: 1px solid var(--linea); background: var(--superficie); min-width: 0; }
  .cab-chat .quien { flex: 1; min-width: 0; line-height: 1.3; }
  .cab-chat .quien b { display: block; font: 700 1rem/1.3 var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cab-chat .quien small { display: block; font-size: .8125rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .avatar-chat { flex: none; width: 2.5rem; height: 2.5rem; border-radius: 50%; display: grid; place-items: center; font: 700 .875rem/1 var(--display); background: var(--acento-suave); color: var(--enlace); }
  .avatar-chat.marca { background: #5b49e4; --marca-torre: #ffffff; }
  .estado-envio { font-size: .8125rem; color: var(--tinta-2); padding: .375rem 1rem 0; background: var(--superficie); }
  .estado-envio:empty { display: none; }
  .estado-envio.error { color: var(--error); font-weight: 600; }
  .fichas { border-top: 1px solid var(--linea); background: var(--superficie-2); padding: .75rem 1rem; font-size: .875rem; max-height: 14rem; overflow-y: auto; }
  .fichas .etiqueta-seccion { font-size: .8125rem; color: var(--tinta-2); }
  .fichas ul { list-style: none; margin: .375rem 0 0; padding: 0; }
  .fichas li { display: flex; gap: .75rem; align-items: center; justify-content: space-between; padding: .5rem 0; border-top: 1px solid var(--linea); }
  .fichas li:first-child { border-top: 0; }
  .fichas button { white-space: nowrap; }
`;

/** La vista de celular: una columna a pantalla completa (centrada en el escritorio). */
export const ESTILOS_CELULAR = `
  html, body { height: 100%; }
  body { overflow: hidden; background: var(--tablero); }
  .celular { height: 100vh; height: 100dvh; max-width: 35rem; margin: 0 auto; display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto auto;
    background: var(--fondo); border-inline: 1px solid var(--linea); }
  .celular > * { grid-column: 1; min-width: 0; }
  .celular > .cab-chat { grid-row: 1; background: var(--noche, #211939); color: #fff; border-bottom-color: #39299c; padding: .75rem .75rem .75rem .375rem; }
  .celular > .hilo { grid-row: 2; }
  .celular > .fichas { grid-row: 3; }
  .celular > .estado-envio { grid-row: 4; }
  .celular > .composer { grid-row: 5; }
  .celular .cab-chat small { color: #d5cdf0; }
  .celular .cab-chat .icono { color: #fff; }
  .celular .cab-chat .icono:hover { background: #39299c; color: #fff; }
  .celular .cab-chat .icono:focus-visible { outline-color: #aa9aff; }
  .celular .cab-chat .llamar { background: #ffc399; color: #211939; }
  .celular .cab-chat .llamar:hover { background: #ffd3b3; color: #211939; }
  .celular .burbuja { max-width: 86%; }
  @media (max-width: 35rem) { .celular { border: 0; } }
`;

/** /chat en el escritorio: la lista a la izquierda y la conversación a la derecha. */
export const ESTILOS_BANDEJA = `
  .bandeja { display: grid; grid-template-columns: 21rem minmax(0, 1fr); height: calc(100vh - 12rem); min-height: 32rem;
    border: 1px solid var(--linea); border-radius: var(--radio); overflow: hidden; background: var(--superficie); }
  .lienzo:has(.bandeja) { padding-bottom: 1.5rem; }
  .lista { border-right: 1px solid var(--linea); display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; min-width: 0; }
  .filtros { display: flex; gap: .125rem; flex-wrap: wrap; padding: .75rem .625rem; border-bottom: 1px solid var(--linea); }
  .filtros button { font-size: .8125rem; padding: .25rem .6875rem; border-radius: 999px; font-weight: 500; color: var(--tinta-2); border-color: transparent; background: transparent; }
  .filtros button:hover { background: var(--tablero); }
  .filtros button[aria-pressed="true"] { color: var(--enlace); background: var(--acento-suave); font-weight: 600; }
  .contactos { overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  .contactos > .gris { padding: 1rem; font-size: .875rem; }
  .contacto { width: 100%; display: grid; grid-template-columns: 2.5rem minmax(0, 1fr) auto; gap: 0 .75rem; align-items: center; text-align: left; justify-content: stretch;
    padding: .6875rem .875rem; border: 0; border-bottom: 1px solid var(--linea); border-radius: 0; background: transparent; font-weight: 400; color: var(--tinta); }
  .contacto:hover { background: var(--superficie-2); color: var(--tinta); }
  .contacto:active { transform: none; }
  .contacto:focus-visible { outline-offset: -2px; border-radius: 0; }
  .contacto[aria-current="true"] { background: var(--acento-suave); }
  .contacto[aria-current="true"] .avatar-chat { background: var(--accion); color: var(--accion-tinta); }
  .contacto .avatar-chat { grid-row: span 2; }
  .contacto b { font-size: .9375rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .contacto .previa { grid-column: 2 / 4; font-size: .8125rem; color: var(--tinta-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .contacto time { font-size: .75rem; font-variant-numeric: tabular-nums; color: var(--tinta-2); }
  .panel-chat { display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto auto; min-height: 0; min-width: 0; }
  .panel-chat > * , .panel-chat #conversacion > * { grid-column: 1; min-width: 0; }
  #conversacion { display: contents; }
  #conversacion .cab-chat { grid-row: 1; } #conversacion .hilo { grid-row: 2; } #conversacion .fichas { grid-row: 3; }
  #conversacion .estado-envio { grid-row: 4; } #conversacion .composer { grid-row: 5; }
  .vacio { grid-row: 1 / -1; margin: auto; text-align: center; color: var(--tinta-2); max-width: 40ch; padding: 1.5rem; }
  .vacio b { display: block; font: 700 1.125rem/1.3 var(--display); color: var(--tinta); margin-bottom: .25rem; }
  #volver-lista { display: none; }
  .incrustada .bandeja { height: calc(100vh - 10rem); min-height: 24rem; }
  @media (max-width: 800px) {
    .bandeja, .incrustada .bandeja { grid-template-columns: minmax(0, 1fr); height: auto; min-height: 0; }
    .lista { border-right: 0; }
    .panel-chat { display: none; }
    .bandeja.con-chat, .incrustada .bandeja.con-chat { height: calc(100vh - 5.5rem); height: calc(100dvh - 5.5rem); }
    .con-chat .lista { display: none; }
    .con-chat .panel-chat { display: grid; }
    .lienzo:has(.con-chat) { padding: .75rem .75rem 0; }
    .lienzo:has(.con-chat) .cabeza { display: none; }
    .marco:has(.con-chat) { min-height: 0; }
    #volver-lista { display: inline-grid; margin-left: -.5rem; }
    .contacto { padding-block: .8125rem; }
  }
`;

export const ICONOS_CHAT = {
  volver: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  telefono: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>`,
  clip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>`,
  enviar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  documento: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>`,
};
