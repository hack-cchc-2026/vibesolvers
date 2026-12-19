// Estilos de la página de inicio (/): la bienvenida, con la composición de identidad/portada.png
// (texto sobre Papel, la ilustración a sangre a la derecha), y la sala de demostración.

export const ESTILOS_BIENVENIDA = `
  body { overflow-x: hidden; }
  .franja { padding: 0 clamp(1.25rem, 5vw, 5.5rem); }
  .portada { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); min-height: min(88vh, 50rem); }
  .portada-texto { display: flex; flex-direction: column; padding: 2rem clamp(1.25rem, 5vw, 5.5rem) 3rem; }
  .portada-barra { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; }
  .portada-barra nav { display: flex; gap: 1.375rem; flex-wrap: wrap; font-size: .9375rem; }
  .portada-barra nav a { color: var(--tinta-2); text-decoration: none; font-weight: 500; }
  .portada-barra nav a:hover { color: var(--enlace); text-decoration: underline; }
  .portada-centro { margin: auto 0; padding: 3rem 0 2rem; max-width: 46rem; }
  .portada h1 { font-size: clamp(2.5rem, 5.1vw, 4.75rem); letter-spacing: -.035em; line-height: 1.02; margin: 0 0 1.5rem; }
  .portada h1 em { font-style: normal; color: var(--iris); }
  .portada .entrada { font-size: clamp(1.0625rem, 1.35vw, 1.25rem); line-height: 1.5; color: var(--tinta-2); max-width: 38rem; margin: 0 0 2rem; }
  .portada figure { margin: 0; background: #5a34dc; min-height: 16rem; overflow: hidden; position: relative; }
  .portada img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 62% 50%; display: block; }
  .acciones-portada { display: flex; gap: .75rem; flex-wrap: wrap; align-items: center; }
  .grande { font-size: 1rem; padding: .75rem 1.25rem; }
  .ficticio { font-size: .875rem; color: var(--tinta-2); margin: 1.25rem 0 0; }
  .bienvenida section { scroll-margin-top: 1rem; }
  .bienvenida h2 { font-size: clamp(1.625rem, 2.6vw, 2.25rem); letter-spacing: -.025em; line-height: 1.12; margin: 0 0 .625rem; max-width: 28ch; text-wrap: balance; }
  .bienvenida .bajada { font-size: 1.0625rem; color: var(--tinta-2); max-width: 40rem; margin: 0 0 2rem; }

  .escenarios-inicio { padding-block: 5rem 4.5rem; }
  .eleccion { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: clamp(1.5rem, 4vw, 4rem); align-items: start; }
  .destacado { background: var(--noche); color: #f5f2fb; border-radius: var(--radio); padding: 2rem; display: grid; gap: 1.125rem; }
  .destacado h3 { font-size: 1.5rem; line-height: 1.2; letter-spacing: -.02em; color: #fff; margin: 0; }
  .destacado p { margin: 0; color: #d5cde8; }
  .destacado ol { list-style: none; margin: 0; padding: 0; display: grid; }
  .destacado ol li { display: grid; grid-template-columns: 1rem 1fr; gap: .75rem; padding-bottom: .625rem; position: relative; color: #f5f2fb; }
  .destacado ol li::before { content: ""; width: .625rem; height: .625rem; margin-top: .4375rem; border-radius: 2px; background: var(--lavanda); z-index: 1; }
  .destacado ol li.persona::before { border-radius: 50%; background: var(--sol); }
  .destacado ol li:not(:last-child)::after { content: ""; position: absolute; left: .28rem; top: .75rem; bottom: -.25rem; width: 1px; background: #5a4d85; }
  .destacado .clave { font-size: .84375rem; color: #bdb4d2; }
  .destacado .clave i { display: inline-block; width: .625rem; height: .625rem; border-radius: 2px; background: var(--lavanda); margin-right: .375rem; }
  .destacado .clave i.persona { border-radius: 50%; background: var(--sol); margin-left: 1rem; }
  .destacado .primario { background: var(--lavanda); border-color: var(--lavanda); color: var(--noche); justify-self: start; }
  .destacado .primario:hover { background: #bdb0ff; border-color: #bdb0ff; color: var(--noche); }
  .lista-escenarios { list-style: none; margin: 0; padding: 0; }
  .lista-escenarios li { border-top: 1px solid var(--linea); }
  .lista-escenarios li:last-child { border-bottom: 1px solid var(--linea); }
  .lista-escenarios a { display: grid; grid-template-columns: 1fr auto; gap: .25rem 1.5rem; padding: 1.125rem .25rem; text-decoration: none; color: var(--tinta); }
  .lista-escenarios a b { font: 700 1.125rem/1.3 var(--display); letter-spacing: -.01em; }
  .lista-escenarios a span { grid-column: 1; color: var(--tinta-2); font-size: .9375rem; }
  .lista-escenarios a::after { content: "Abrir"; grid-column: 2; grid-row: 1 / span 2; align-self: center; font-size: .875rem; font-weight: 600; color: var(--enlace); border: 1px solid var(--linea-fuerte); border-radius: var(--radio-chico); padding: .4rem .875rem; transition: background-color .15s, border-color .15s; }
  .lista-escenarios a:hover::after { background: var(--acento-suave); border-color: var(--acento); }

  .voz { background: var(--iris); color: #fff; padding-block: 4.5rem; display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); gap: clamp(2rem, 5vw, 5rem); align-items: center; }
  .voz svg { display: block; margin-bottom: 1.75rem; }
  .voz blockquote { margin: 0; font: 600 clamp(1.625rem, 3vw, 2.5rem)/1.18 var(--display); letter-spacing: -.02em; max-width: 18ch; }
  .voz p { color: #efecff; margin: 0 0 1rem; max-width: 34rem; }
  .voz ul { margin: 0 0 1.5rem; padding-left: 1.125rem; color: #efecff; }
  .voz .boton { border-color: #a99cf5; background: transparent; color: #fff; }
  .voz .boton:hover { background: #ffffff1f; border-color: #fff; color: #fff; }
  .voz .boton.claro { background: #fff; color: var(--sombra-iris); border-color: #fff; }
  .voz .boton.claro:hover { background: var(--bruma); color: var(--sombra-iris); }
  .voz a:not(.boton) { color: #fff; }
  .voz :focus-visible { outline-color: var(--sol); }

  .decisiones { padding-block: 5rem 4.5rem; }
  .tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(1.5rem, 3vw, 3rem); }
  .tres h3 { font-size: 1.125rem; padding-top: .875rem; border-top: 3px solid var(--iris); }
  .tres > div:nth-child(2) h3 { border-color: var(--sol); }
  .tres > div:nth-child(3) h3 { border-color: var(--linea-fuerte); }
  .tres ul { list-style: none; margin: 0; padding: 0; }
  .tres li { padding: .5625rem 0; border-bottom: 1px solid var(--linea); color: var(--tinta-2); }
  .tres li:last-child { border-bottom: 0; }

  .roles { background: var(--superficie-2); border-block: 1px solid var(--linea); padding-block: 5rem; }
  .roles table { font-size: 1rem; }
  .roles th { width: 15rem; font: 700 1.0625rem/1.4 var(--display); color: var(--tinta); padding-block: .9375rem; }
  .roles td { padding-block: .9375rem; color: var(--tinta-2); }
  .roles td:last-child { width: 22rem; }
  .roles td a { margin-right: 1rem; white-space: nowrap; }

  .implementar { padding-block: 5rem; }
  .etapas-inicio { list-style: none; counter-reset: e; margin: 0 0 2rem; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .etapas-inicio li { counter-increment: e; border-top: 3px solid var(--acento-suave); padding: 1rem 1.5rem 0 0; position: relative; color: var(--tinta-2); }
  .etapas-inicio li::before { content: counter(e); position: absolute; top: -.9375rem; left: 0; width: 1.75rem; height: 1.75rem; border-radius: 50%; display: grid; place-items: center; background: var(--acento-suave); color: var(--enlace); font: 700 .875rem/1 var(--display); }
  .etapas-inicio b { display: block; font: 700 1.125rem/1.3 var(--display); color: var(--tinta); margin: .75rem 0 .25rem; }
  .pie-inicio { border-top: 1px solid var(--linea); padding-block: 2rem; display: flex; gap: 1rem 2rem; flex-wrap: wrap; align-items: center; justify-content: space-between; color: var(--tinta-2); font-size: .875rem; }
  .pie-inicio p { margin: 0; }
  @media (prefers-color-scheme: dark) {
    .portada h1 em { color: var(--lavanda); }
    .destacado { background: var(--superficie-2); border: 1px solid var(--linea-fuerte); }
  }
  @media (max-width: 1000px) {
    .portada { grid-template-columns: 1fr; min-height: 0; }
    .portada figure { order: -1; min-height: 13rem; }
    .portada img { object-position: 60% 30%; }
    .portada-centro { padding: 2.25rem 0 0; }
    .eleccion, .voz, .tres { grid-template-columns: 1fr; }
    .etapas-inicio { grid-template-columns: 1fr 1fr; gap: 2.25rem 0; }
    .roles tr { display: grid; padding: .875rem 0; border-bottom: 1px solid var(--linea); }
    .roles th, .roles td, .roles td:last-child { width: auto; padding: .125rem 0; border: 0; }
  }
  @media (max-width: 560px) {
    .etapas-inicio { grid-template-columns: 1fr; }
    .lista-escenarios a::after { display: none; }
    .portada-barra nav { gap: 1rem; }
  }
`;

export const ESTILOS_SALA = `
  html.presentando { font-size: clamp(16px, 1.02vw, 24px); }
  .en-sala { overflow: hidden; }
  .en-sala .bienvenida, .en-sala elevenlabs-convai { display: none; }
  .sala { height: 100vh; height: 100dvh; display: grid; grid-template-rows: auto auto minmax(0, 1fr); background: var(--tablero); }
  .sala[hidden] { display: none; }
  .sala-barra { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: 1.25rem; align-items: center; padding: .625rem 1.125rem; background: #211939; color: #fff; --marca-torre: #fff; }
  .sala-barra > a { display: block; border-radius: var(--radio-chico); }
  .sala-nombre { min-width: 0; line-height: 1.25; }
  .sala-nombre b { display: block; font: 700 1.0625rem/1.25 var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sala-nombre span { font-size: .8125rem; color: #bdb4d2; }
  .sala-pasos { list-style: none; display: flex; gap: .375rem; margin: 0; padding: 0; }
  .sala-pasos button { width: 2.25rem; height: .5rem; min-height: 0; padding: 0; border: 0; border-radius: 99px; background: #463a6e; position: relative; }
  .sala-pasos button::after { content: ""; position: absolute; inset: -.75rem 0; }
  .sala-pasos button:hover { background: #6d5fa0; }
  .sala-pasos button.hecho { background: #aa9aff; }
  .sala-pasos button[aria-current] { background: #ffc399; }
  .sala-controles { display: flex; gap: .5rem; flex-wrap: wrap; justify-content: flex-end; }
  .sala-controles button, .sala-controles .boton { background: transparent; color: #fff; border-color: #5a4d85; padding: .375rem .75rem; font-size: .84375rem; }
  .sala-controles button:hover, .sala-controles .boton:hover { border-color: #aa9aff; color: #fff; background: #ffffff12; }
  .sala-controles button[aria-pressed="true"] { background: #aa9aff; color: #211939; border-color: #aa9aff; }
  .sala-barra :focus-visible { outline-color: #ffc399; }
  .sala-conexion { margin: 0; padding: .4rem 1.125rem; background: var(--error); color: #fff; font-size: .875rem; font-weight: 600; }
  @media (prefers-color-scheme: dark) { .sala-conexion { color: #211939; } }
  .sala-vistas { display: none; }
  .sala-cuerpo { grid-row: 3; display: grid; grid-template-columns: 21.5rem minmax(0, 1fr) 23rem; min-height: 0; }
  .guion, .actividad { background: var(--superficie); overflow-y: auto; padding: 1.375rem 1.25rem 2rem; min-height: 0; }
  .guion { border-right: 1px solid var(--linea); display: flex; flex-direction: column; gap: 1.5rem; }
  .actividad { border-left: 1px solid var(--linea); }
  .guion h2 { font-size: 1.375rem; margin: 0 0 .625rem; }
  .guion .relato { font-size: 1rem; margin: 0 0 1rem; color: var(--tinta); }
  .roles tr:last-child > * { border-bottom: 0; }
  .mirar h3 { font: 600 .84375rem/1.3 var(--texto); color: var(--tinta-2); margin: 0 0 .25rem; }
  .mirar ul { margin: 0 0 1.125rem; padding-left: 1.0625rem; color: var(--tinta-2); font-size: .9375rem; }
  .mirar li { margin-bottom: .375rem; }
  .mirar li::marker { color: var(--acento); }
  .decide { display: grid; gap: .5rem; margin-bottom: .75rem; font-size: .875rem; }
  .en-espera { display: flex; gap: .625rem; align-items: center; font-size: .9375rem; color: var(--tinta-2); margin: 0 0 1rem; }
  .en-espera::before { content: ""; flex: none; width: .875rem; height: .875rem; border: 2px solid var(--acento); border-right-color: transparent; border-radius: 50%; animation: girar-sala .8s linear infinite; }
  @keyframes girar-sala { to { transform: rotate(1turn); } }
  .paso-pie { display: flex; gap: .5rem; flex-wrap: wrap; margin-top: .75rem; }
  .resumen-final { margin: 0 0 .75rem; font-size: .9375rem; }
  .resumen-final dt { color: var(--tinta-2); font-size: .84375rem; }
  .resumen-final dd { margin: 0 0 .625rem; padding-bottom: .625rem; border-bottom: 1px solid var(--linea); font-weight: 600; }
  .enlaces { display: flex; flex-wrap: wrap; gap: .25rem 1rem; font-size: .9rem; }

  .edificio svg { display: block; width: 100%; height: auto; border-radius: var(--radio-chico); background: #5b49e4; }
  .edificio .sol { fill: #ffc399; }
  .edificio .losa { fill: #ffe3c4; }
  .edificio .ventana { fill: #35257f; }
  .edificio .ventana.comparte { fill: #4c3ab0; stroke: #aa9aff; stroke-width: 1; }
  .edificio .ventana.reporta { fill: #ffc399; }
  .edificio .ventana.emergencia { fill: #ff8d80; }
  .edificio .ventana.propuesto { fill: #4c3ab0; stroke: #ffc399; stroke-width: 2; stroke-dasharray: 4 3; }
  .edificio .ventana.avisado { fill: #aa9aff; }
  .edificio .ventana.excluido { fill: #35257f; stroke: #8375cf; stroke-width: 1; }
  .edificio .tacha { stroke: #8375cf; stroke-width: 1.5; }
  .edificio .numero { font: 600 10px var(--mono); fill: #b9aef0; }
  .edificio .numero.reporta, .edificio .numero.avisado, .edificio .numero.emergencia { fill: #211939; }
  .edificio .numero.propuesto, .edificio .numero.comparte { fill: #fff; }
  .edificio .montante { stroke: #ffc399; stroke-width: 1.5; stroke-dasharray: 2 4; }
  .edificio p { font-size: .84375rem; margin: .5rem 0 0; }
  .edificio-leyenda { list-style: none; display: flex; flex-wrap: wrap; gap: .25rem .875rem; margin: .625rem 0 0; padding: 0; font-size: .8125rem; }
  .edificio-leyenda li::before { content: ""; display: inline-block; width: .6875rem; height: .6875rem; border-radius: 2px; margin-right: .375rem; vertical-align: -1px; background: #4c3ab0; }
  .edificio-leyenda .reporta::before { background: #ffc399; outline: 1px solid #d99a6b; }
  .edificio-leyenda .emergencia::before { background: #ff8d80; }
  .edificio-leyenda .avisado::before { background: #aa9aff; }
  .edificio-leyenda .propuesto::before { background: none; outline: 2px dashed #d08850; outline-offset: -2px; }
  .edificio-leyenda .excluido::before { background: linear-gradient(135deg, #35257f 45%, #b9aef0 45% 55%, #35257f 55%); }

  .visores { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 1px; min-height: 0; background: var(--linea-fuerte); }
  .visor { display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); min-width: 0; background: var(--fondo); min-height: 0; position: relative; }
  .visor[hidden] { display: none; }
  .visor-cabeza { display: flex; justify-content: space-between; gap: .5rem; align-items: center; padding: .5rem .75rem; background: var(--tablero); border-bottom: 1px solid var(--linea); }
  .visor-pestanas { display: flex; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .visor-pestanas button { border-color: transparent; background: transparent; padding: .375rem .6875rem; font-size: .84375rem; white-space: nowrap; color: var(--tinta-2); }
  .visor-pestanas button:hover { color: var(--tinta); background: var(--superficie); }
  .visor-pestanas button[aria-pressed="true"] { background: var(--superficie); color: var(--enlace); border-color: var(--linea-fuerte); }
  .visor-aparte { font-size: .8125rem; white-space: nowrap; }
  .visor iframe { width: 100%; height: 100%; border: 0; background: var(--fondo); transition: opacity .2s; grid-row: 2; }
  .visor iframe[hidden], .visor-vacio[hidden] { display: none; }
  .visor.cargando iframe { opacity: .35; }
  .visor-vacio { grid-row: 2; place-self: center; text-align: center; color: var(--tinta-2); max-width: 34ch; }

  .actividad h2 { font-size: 1.125rem; margin: 0 0 .875rem; }
  .actividad h3 { font: 600 .84375rem/1.3 var(--texto); color: var(--tinta-2); margin: 0 0 .375rem; }
  .reparto { display: flex; gap: 2px; height: .5rem; margin-bottom: .5rem; }
  .reparto i { border-radius: 2px; transition: flex .4s; }
  .reparto .ia, .leyenda .ia::before { background: var(--acento); }
  .reparto .regla, .leyenda .regla::before { background: var(--tinta); }
  .reparto .persona, .leyenda .persona::before { background: #f0a066; }
  .reparto .sistema, .leyenda .sistema::before { background: var(--linea-fuerte); }
  .leyenda { display: flex; flex-wrap: wrap; gap: .25rem; margin-bottom: 1.25rem; }
  .leyenda button { border-color: transparent; background: none; padding: .1875rem .4375rem; font-size: .8125rem; font-weight: 500; color: var(--tinta-2); gap: .375rem; }
  .leyenda button::before { content: ""; width: .5rem; height: .5rem; border-radius: 2px; }
  .leyenda button[aria-pressed="true"] { border-color: var(--acento); color: var(--enlace); background: var(--acento-suave); }
  .esperando, .programado { border-radius: var(--radio-chico); padding: .75rem .875rem; margin-bottom: 1rem; font-size: .9rem; }
  .esperando { background: color-mix(in srgb, #ffc399 32%, var(--superficie)); }
  .esperando h3 { color: var(--tinta); }
  .programado { border: 1px solid var(--linea); }
  .esperando ul, .programado ul { margin: 0; padding-left: 1rem; }
  .programado li + li { margin-top: .375rem; }
  @media (prefers-color-scheme: dark) { .esperando { background: color-mix(in srgb, #ffc399 16%, var(--superficie)); } }
  .reacciones section { margin-bottom: 1.25rem; }
  .reacciones time { font-family: var(--mono); color: var(--tinta); margin-right: .25rem; }
  .reacciones ol { list-style: none; margin: 0; padding: 0; }
  .acto { padding: .4375rem 0 .4375rem 1.25rem; position: relative; font-size: .90625rem; line-height: 1.42; }
  .acto::before { content: ""; position: absolute; left: 0; top: .8125rem; width: .5625rem; height: .5625rem; border-radius: 50%; background: var(--linea-fuerte); z-index: 1; }
  .acto:not(:last-child)::after { content: ""; position: absolute; left: .25rem; top: 1rem; bottom: -.75rem; width: 1px; background: var(--linea-fuerte); }
  .acto.ia::before { background: var(--acento); }
  .acto.regla::before { background: var(--tinta); border-radius: 2px; }
  .acto.persona::before { background: #f0a066; box-shadow: 0 0 0 3px color-mix(in srgb, #f0a066 30%, transparent); }
  .acto-quien { font-weight: 600; font-size: .8125rem; color: var(--tinta-2); }
  .acto.ia .acto-quien { color: var(--enlace); }
  .acto.regla .acto-quien, .acto.persona .acto-quien { color: var(--tinta); }
  .acto p { margin: 0; overflow-wrap: anywhere; }
  .acto-regla, .acto p.acto-uso { color: var(--tinta-2); font-size: .8125rem; margin-top: .1875rem; }
  .acto-regla summary { cursor: pointer; color: var(--enlace); width: fit-content; font-weight: 500; }
  .acto-regla[open] { padding-bottom: .25rem; }
  .acto-regla p + p { margin-top: .25rem; }
  .acto.nuevo { animation: aparecer .35s ease-out backwards; }
  @keyframes aparecer { from { opacity: 0; transform: translateY(6px); } }
  .sala[data-escenario="uso"] .sala-cuerpo { grid-template-columns: 24rem minmax(0, 1fr) 16rem; }
  .sala.dos .sala-cuerpo { grid-template-columns: 18.5rem minmax(0, 1fr) 18.5rem; }

  @media (max-width: 1240px) {
    .sala-cuerpo, .sala[data-escenario="uso"] .sala-cuerpo, .sala.dos .sala-cuerpo { grid-template-columns: 19rem minmax(0, 1fr); }
    .actividad { display: none; }
    .sala[data-vista="actividad"] .visores { display: none; }
    .sala[data-vista="actividad"] .actividad { display: block; }
    .sala { grid-template-rows: auto auto auto minmax(0, 1fr); }
    .sala-cuerpo { grid-row: 4; }
    .sala-vistas { grid-row: 3; display: flex; gap: .25rem; padding: .375rem .75rem; background: var(--superficie); border-bottom: 1px solid var(--linea); justify-content: flex-end; }
    .sala-vistas button { padding: .3125rem .75rem; font-size: .84375rem; }
    .sala-vistas button[aria-pressed="true"] { background: var(--acento-suave); color: var(--enlace); border-color: var(--acento); }
    .sala-vistas .solo-movil { display: none; }
  }
  @media (max-width: 1060px) {
    .sala-barra { grid-template-columns: auto minmax(0, 1fr) auto; gap: .625rem 1rem; }
    .sala-pasos { grid-column: 1 / -1; grid-row: 2; }
    .sala-pasos li { flex: 1; }
    .sala-pasos button { width: 100%; }
  }
  @media (max-width: 760px) {
    .sala-barra { grid-template-columns: auto minmax(0, 1fr); gap: .5rem .75rem; }
    .sala-controles { grid-column: 1 / -1; justify-content: flex-start; }
    #sala-dos, #sala-pantalla { display: none; }
    .sala-cuerpo, .sala[data-escenario="uso"] .sala-cuerpo, .sala.dos .sala-cuerpo { grid-template-columns: minmax(0, 1fr); }
    .sala-vistas { justify-content: stretch; }
    .sala-vistas button { flex: 1; }
    .sala-vistas .solo-movil { display: inline-flex; }
    .guion, .visores, .actividad { display: none; border: 0; }
    .sala[data-vista="guion"] .guion { display: flex; }
    .sala[data-vista="pantalla"] .visores { display: grid; }
    .sala[data-vista="actividad"] .actividad { display: block; }
  }
`;
