// Estilos de la página de inicio (/): la bienvenida en la retícula del sistema (fondo blanco,
// esquinas rectas, rótulos en mono, baldosas con ranura de 4 px) con el faro de partículas en la
// portada.

export const ESTILOS_BIENVENIDA = `
  body { overflow-x: hidden; }
  .franja { padding-inline: clamp(1.25rem, 4vw, 4rem); max-width: 84rem; margin-inline: auto; }
  .bienvenida section { scroll-margin-top: 1rem; }
  .rotulo { display: inline-block; margin: 0 0 1.25rem; padding: .1875rem .5rem; background: var(--tinta); color: var(--fondo); font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; letter-spacing: .04em; }
  .rotulo::before { content: ":: "; }
  .rotulo.claro { background: var(--bruma); color: var(--noche); }
  .indice { font: 400 .6875rem/1 var(--mono); color: var(--tinta-3); }
  .bienvenida h2 { font-size: clamp(2.25rem, 4.2vw, 3.5rem); font-weight: 400; letter-spacing: -.035em; line-height: 1.02; margin: 0 0 .75rem; max-width: 18ch; }
  .bienvenida .bajada { font-size: 1rem; color: var(--tinta-2); margin: 0 0 2rem; }
  .grande { min-height: 2.75rem; padding-inline: 1.125rem; font-size: .875rem; }
  .boton.suave { background: var(--tablero); border-color: var(--tablero); }
  .acciones-portada { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; }
  .acciones-portada .boton:not(.primario) span { font-size: .625rem; }

  .barra-inicio { display: flex; align-items: center; justify-content: space-between; gap: 1rem 2rem; flex-wrap: wrap; padding: 1.125rem clamp(1.25rem, 4vw, 4rem); max-width: 84rem; margin-inline: auto; }
  .barra-inicio nav { display: flex; gap: 1.75rem; flex-wrap: wrap; font-size: .8125rem; }
  .barra-inicio nav a { color: var(--tinta); text-decoration: none; }
  .barra-inicio nav a:hover { color: var(--acento); }
  .barra-acciones { display: flex; gap: .5rem; }
  .barra-acciones .boton { min-height: 2rem; padding: .25rem .875rem; }
  .escenario-faro { position: relative; max-width: 84rem; margin-inline: auto; height: clamp(34rem, 82vh, 50rem); }
  .escenario-faro canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .portada-texto { position: relative; padding: clamp(2rem, 6vh, 4.5rem) clamp(1.25rem, 4vw, 4rem) 0; max-width: 60rem; pointer-events: none; }
  .portada-texto a { pointer-events: auto; }
  .portada h1 { font-size: clamp(3rem, 6.2vw, 5.75rem); letter-spacing: -.05em; line-height: .96; margin: 0 0 1.5rem; }
  .portada .entrada { font-size: 1.0625rem; line-height: 1.5; color: var(--tinta-2); max-width: 30rem; margin: 0 0 1.75rem; }
  .ficticio { position: absolute; left: clamp(1.25rem, 4vw, 4rem); bottom: 1.25rem; margin: 0; font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; color: var(--tinta-2); background: var(--fondo); padding: .25rem .5rem; }

  .tarjetas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr)); gap: 4px; }
  .tarjetas > li { background: var(--tablero); }

  .voz { background: var(--noche); color: #fff; max-width: none; padding-block: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem; align-items: center; }
  .voz-texto { padding-block: 5rem; max-width: 34rem; justify-self: end; width: 100%; }
  .voz canvas { width: 100%; height: clamp(22rem, 46vw, 34rem); display: block; }
  .voz blockquote { margin: 0 0 1.25rem; font: 400 clamp(1.875rem, 3.4vw, 2.75rem)/1.08 var(--display); letter-spacing: -.03em; }
  .voz p { color: #d9d3ee; margin: 0 0 1.75rem; }
  .voz a:not(.boton) { color: #fff; }
  .voz .boton { background: transparent; color: #fff; border-color: #5a4d85; }
  .voz .boton:hover { border-color: #fff; color: #fff; }
  .voz .boton.claro { background: #fff; color: var(--noche); border-color: #fff; }
  .voz .boton.claro:hover { background: var(--bruma); }
  .voz :focus-visible { outline-color: var(--sol); }

  .decisiones { padding-block: 5.5rem 4rem; }
  .tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin-top: 2rem; }
  .tres > div { background: var(--tablero); padding: 1.25rem 1.375rem 1.5rem; min-height: 12rem; display: flex; flex-direction: column; }
  .tres h3 { font: 400 1.5rem/1.15 var(--display); letter-spacing: -.02em; margin: auto 0 .5rem; padding-top: 2rem; }
  .tres p { margin: 0; font-size: .875rem; color: var(--tinta-2); }
  .tres .lavanda { background: var(--lavanda); }
  .tres .sol { background: var(--sol); }
  .tres .lavanda *, .tres .sol * { color: var(--noche); }

  .roles { padding-block: 4rem; }
  .roles-lista li { padding: 1.25rem 1.375rem; display: flex; flex-direction: column; gap: .5rem; min-height: 10rem; }
  .roles-lista b { font: 400 1.25rem/1.2 var(--display); letter-spacing: -.015em; margin-top: 1rem; }
  .enlaces-rol { margin-top: auto; display: flex; flex-wrap: wrap; gap: .375rem 1rem; }
  .enlaces-rol a { font: 400 .6875rem/1.6 var(--mono); text-transform: uppercase; color: var(--tinta); text-decoration: none; border-bottom: 1px solid var(--linea-fuerte); }
  .enlaces-rol a:hover { border-color: var(--acento); color: var(--acento); }
  .enlaces-rol span { font-size: .5625rem; }

  .implementar { padding-block: 4rem 6rem; }
  .etapas-inicio { list-style: none; margin: 2.5rem 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .etapas-inicio li { border-left: 1px solid var(--linea); padding: 0 1.25rem; display: flex; flex-direction: column; gap: .375rem; min-height: 9rem; }
  .etapas-inicio b { font: 400 2rem/1 var(--display); letter-spacing: -.03em; margin-top: auto; }
  .etapas-inicio span:not(.indice) { font-size: .84375rem; color: var(--tinta-2); }

  .pie-inicio { background: var(--noche); color: #fff; padding-block: 2.5rem 1.5rem; }
  .pie-columnas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.5rem; }
  .pie-columnas p { margin: 0 0 .75rem; padding: .125rem .5rem; background: var(--bruma); color: var(--noche); font: 400 .6875rem/1.6 var(--mono); text-transform: uppercase; }
  .pie-columnas a { display: block; color: #fff; text-decoration: none; font-size: .8125rem; line-height: 2; }
  .pie-columnas a:hover { color: var(--lavanda); }
  .pie-base { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-top: 2.5rem; font: 400 .6875rem/1.4 var(--mono); text-transform: uppercase; color: #bdb4d2; }
  .pie-inicio :focus-visible { outline-color: var(--sol); }

  @media (prefers-color-scheme: dark) {
    .tema-auto .voz { background: #0f0a1d; }
    .tema-auto .pie-inicio { background: #0f0a1d; }
  }
  @media (max-width: 900px) {
    .barra-inicio nav { display: none; }
    .escenario-faro { height: auto; min-height: 36rem; }
    .portada-texto { padding-bottom: 14rem; }
    .voz { grid-template-columns: 1fr; }
    .voz-texto { padding-block: 3.5rem 0; justify-self: start; }
    .voz canvas { height: 20rem; }
    .tres, .etapas-inicio, .pie-columnas { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 560px) {
    .tres, .etapas-inicio { grid-template-columns: 1fr; }
    .etapas-inicio li { min-height: 0; padding-block: 1rem; border-left: 0; border-top: 1px solid var(--linea); padding-inline: 0; }
    .barra-acciones .suave { display: none; }
  }
`;
