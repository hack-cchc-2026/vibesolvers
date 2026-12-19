// Estilos e íconos del chat (/chat y las vistas de celular). Usan los tokens de comun.ts: neutros
// cálidos, el violeta solo para foco y «en curso», y color únicamente en los estados de la foto.

export const ESTILOS_CHAT = `
  [hidden] { display: none !important; }
  .hilo { overflow-y: auto; padding: 18px 18px 8px; display: flex; flex-direction: column; gap: 6px; min-height: 0;
    background: var(--fondo); }
  .dia { align-self: center; font: 600 11px/1 var(--mono); letter-spacing: .08em; text-transform: uppercase;
    color: var(--tinta-3); margin: 10px 0 4px; }
  .burbuja { max-width: min(78%, 520px); padding: 8px 12px 6px; border-radius: 16px; font-size: 14.5px; line-height: 1.45;
    background: var(--superficie); border: 1px solid var(--linea); box-shadow: var(--sombra); overflow-wrap: anywhere; }
  .burbuja.mia { align-self: flex-end; background: color-mix(in srgb, var(--tinta) 7%, var(--superficie));
    border-color: var(--linea-fuerte); border-bottom-right-radius: 5px; }
  .burbuja.otra { align-self: flex-start; border-bottom-left-radius: 5px; }
  .burbuja .autor { display: block; font-size: 11.5px; font-weight: 600; color: var(--tinta-2); margin-bottom: 2px; }
  .burbuja .hora { display: block; text-align: right; font: 10.5px/1.2 var(--mono); color: var(--tinta-3); margin-top: 3px; }
  .burbuja p { margin: 0; white-space: pre-wrap; }
  .burbuja .asunto { display: block; font-weight: 600; margin-bottom: 2px; }
  .burbuja .canal { display: block; font-size: 11px; color: var(--tinta-3); margin-top: 4px; }
  .burbuja img { display: block; max-width: 100%; max-height: 320px; border-radius: 10px; margin: 2px 0 6px; background: var(--tablero); }
  .sistema { align-self: center; max-width: 86%; text-align: center; font-size: 12.5px; color: var(--tinta-2);
    background: var(--tablero); border-radius: 10px; padding: 6px 12px; }
  .revision { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; margin-top: 2px; }
  .revision small { color: var(--tinta-2); }
  .doc { display: grid; grid-template-columns: 38px 1fr; gap: 4px 10px; align-items: center; padding: 8px; border-radius: 10px;
    background: var(--tablero); color: var(--tinta); margin: 2px 0 4px; }
  .doc svg { width: 30px; height: 30px; color: var(--tinta-2); grid-row: span 2; }
  .doc b { font-size: 13.5px; }
  .doc .acciones-doc { display: flex; gap: 10px; flex-wrap: wrap; font-size: 13px; }
  .doc a { font-weight: 600; }
  .composer { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px max(12px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--linea); background: var(--superficie); }
  .composer textarea { flex: 1; resize: none; min-height: 40px; max-height: 140px; border-radius: 20px; padding: 9px 14px;
    background: var(--fondo); line-height: 1.4; }
  .icono { flex: none; width: 40px; height: 40px; padding: 0; border-radius: 50%; display: inline-grid; place-items: center;
    border: 1px solid var(--linea-fuerte); background: var(--superficie); color: var(--tinta); cursor: pointer; text-decoration: none; }
  .icono svg { width: 20px; height: 20px; }
  .icono.enviar { background: var(--tinta); color: var(--fondo); border-color: var(--tinta); }
  .cab-chat { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--linea); background: var(--superficie); }
  .cab-chat .quien { flex: 1; min-width: 0; line-height: 1.25; }
  .cab-chat .quien b { display: block; font-family: var(--display); font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cab-chat .quien small { font-size: 12.5px; }
  .avatar-chat { flex: none; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center;
    font: 700 14px/1 var(--display); background: var(--tablero); color: var(--tinta-2); border: 1px solid var(--linea); }
  .volver { text-decoration: none; font-size: 26px; line-height: 1; color: var(--tinta-2); padding: 0 4px 2px 0; }
  .estado-envio { font-size: 12.5px; color: var(--tinta-2); padding: 0 14px 6px; min-height: 0; background: var(--superficie); }
  .estado-envio:empty { display: none; }
  .estado-envio.error { color: var(--error); }
  .fichas { border-top: 1px solid var(--linea); background: var(--superficie-2); padding: 10px 14px; font-size: 13.5px; }
  .fichas[hidden] { display: none; }
  .fichas ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 6px; }
  .fichas button { white-space: nowrap; }
  .fichas li { display: flex; gap: 10px; align-items: center; justify-content: space-between; }
  .vacio { margin: auto; text-align: center; color: var(--tinta-2); max-width: 40ch; font-size: 14px; }
`;

/** La vista de celular: una columna a pantalla completa (centrada en el escritorio). */
export const ESTILOS_CELULAR = `
  html, body { height: 100%; }
  body { padding: 0; max-width: none; overflow: hidden; background: var(--tablero); }
  .celular { height: 100%; max-width: 560px; margin: 0 auto; display: grid; grid-template-rows: auto 1fr auto auto auto;
    background: var(--fondo); border-left: 1px solid var(--linea); border-right: 1px solid var(--linea); }
  @media (max-width: 560px) { .celular { border: 0; } }
`;

/** /chat en el escritorio: la lista a la izquierda y la conversación a la derecha. */
export const ESTILOS_BANDEJA = `
  body { max-width: 1280px; padding-bottom: 20px; }
  .bandeja { display: grid; grid-template-columns: 330px 1fr; height: calc(100vh - 290px); min-height: 520px;
    border: 1px solid var(--linea); border-radius: var(--radio); overflow: hidden; background: var(--superficie); box-shadow: var(--sombra); }
  .lista { border-right: 1px solid var(--linea); display: grid; grid-template-rows: auto 1fr; min-height: 0; }
  .filtros { display: flex; gap: 6px; flex-wrap: wrap; padding: 10px 12px; border-bottom: 1px solid var(--linea); }
  .filtros button { font-size: 12.5px; padding: 4px 10px; border-radius: 999px; font-weight: 500; color: var(--tinta-2); }
  .filtros button[aria-pressed="true"] { color: var(--tinta); border-color: var(--tinta); }
  .contactos { overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  .contacto { display: grid; grid-template-columns: 38px 1fr auto; gap: 2px 10px; align-items: center; padding: 10px 12px;
    border-bottom: 1px solid var(--linea); cursor: pointer; }
  .contacto:hover { background: var(--superficie-2); }
  .contacto[aria-current="true"] { background: var(--acento-suave); }
  .contacto .avatar-chat { grid-row: span 2; }
  .contacto b { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .contacto .previa { grid-column: 2 / 4; font-size: 12.5px; color: var(--tinta-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .contacto time { font: 11px/1 var(--mono); color: var(--tinta-3); }
  .panel-chat { display: grid; grid-template-rows: auto 1fr auto auto auto; min-height: 0; }
  .panel-chat > .vacio { grid-row: 1 / -1; }
  @media (max-width: 800px) { .bandeja { grid-template-columns: 1fr; height: auto; } .lista { max-height: 320px; } .panel-chat { min-height: 560px; } }
`;

export const ICONOS_CHAT = {
  telefono: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>`,
  clip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>`,
  enviar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  documento: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>`,
};
