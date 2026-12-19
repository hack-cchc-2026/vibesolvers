// La flecha del agente en las páginas de operación.
// El script pide a /api/agente los pasos nuevos desde el último evento visto.
// Los pasos salen solo de eventos reales de la traza (src/dominio/pasos-agente.ts).
// La flecha recorre los elementos con data-agente: menú, búsqueda, botón de llamar y foto.
// Si el paso es en otra página, apunta al menú y abre esa página.
// Atención: si la persona escribe en un campo, la flecha no cambia de página.

export const ESTILOS_AGENTE = `
  .agente-cursor { position: fixed; left: 0; top: 0; z-index: 60; pointer-events: none; opacity: 0; transform: translate(50vw, 105vh);
    transition: transform .7s cubic-bezier(.2, .7, .2, 1), opacity .3s; }
  .agente-cursor.visible { opacity: 1; }
  .agente-cursor svg { display: block; fill: var(--acento); stroke: #fff; stroke-width: 1.5; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .25)); }
  .agente-burbuja { position: absolute; left: 16px; top: 22px; display: grid; gap: .125rem; width: max-content; max-width: 20rem; padding: .5rem .625rem;
    background: var(--acento); color: #fff; font: 500 .8125rem/1.35 var(--texto); }
  .agente-burbuja b { font: 400 .625rem/1.4 var(--mono); letter-spacing: .04em; opacity: .8; }
  .agente-cursor.izquierda .agente-burbuja { left: auto; right: 4px; }
  .agente-cursor.clic::after { content: ""; position: absolute; left: -9px; top: -9px; width: 22px; height: 22px; border: 2px solid var(--acento);
    animation: agente-clic .6s ease-out forwards; }
  @keyframes agente-clic { from { transform: scale(.4); opacity: 1; } to { transform: scale(1.8); opacity: 0; } }
  .agente-foco { outline: 2px solid var(--acento); outline-offset: 3px; }
  .agente-vivo { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  @media (prefers-reduced-motion: reduce) { .agente-cursor { transition: opacity .2s; } }
`;

export function scriptAgente(): string {
  return `
(function () {
  var VISTO = "atalaya_agente_visto";
  var PENDIENTE = "atalaya_agente_paso";
  var reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cursor = document.createElement("div");
  cursor.className = "agente-cursor";
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML = '<svg viewBox="0 0 20 24" width="20" height="24"><path d="M2 2 L2 20 L7 15 L10.5 22 L13.5 20.5 L10 13.5 L17 13.5 Z"/></svg><span class="agente-burbuja"><b>:: AGENTE</b><span></span></span>';
  var vivo = document.createElement("p");
  vivo.className = "agente-vivo";
  vivo.setAttribute("aria-live", "polite");
  document.body.append(cursor, vivo);
  var texto = cursor.querySelector(".agente-burbuja span");
  var apagar = 0;

  var actual = null;

  // La flecha sigue al elemento aunque la página se desplace.
  function colocar() {
    if (!actual) return;
    var r = actual.getBoundingClientRect();
    var x = r.left + Math.min(r.width / 2, 40);
    var y = r.top + Math.min(r.height / 2, 22);
    cursor.classList.toggle("izquierda", x > innerWidth - 340);
    cursor.style.transform = "translate(" + x + "px, " + y + "px)";
  }
  var cuadro = 0;
  function alMover() {
    if (!actual || cuadro) return;
    cuadro = requestAnimationFrame(function () {
      cuadro = 0;
      cursor.style.transition = "opacity .3s";
      colocar();
      requestAnimationFrame(function () { cursor.style.transition = ""; });
    });
  }
  addEventListener("scroll", alMover, { passive: true, capture: true });
  addEventListener("resize", alMover);

  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function buscar(agente) {
    var todos = document.querySelectorAll('[data-agente="' + CSS.escape(agente) + '"]');
    for (var i = 0; i < todos.length; i++) if (todos[i].getClientRects().length) return todos[i];
    return null;
  }
  async function esperarElemento(agente, ms) {
    for (var t = 0; t <= ms; t += 150) {
      var el = buscar(agente);
      if (el) return el;
      await espera(150);
    }
    return null;
  }

  async function apuntar(el, dice, clic) {
    clearTimeout(apagar);
    el.scrollIntoView({ block: "center", behavior: reducido ? "auto" : "smooth" });
    await espera(reducido ? 50 : 450);
    actual = el;
    colocar();
    cursor.classList.add("visible");
    texto.textContent = dice;
    vivo.textContent = "El agente: " + dice;
    for (var f of document.querySelectorAll(".agente-foco")) f.classList.remove("agente-foco");
    el.classList.add("agente-foco");
    await espera(reducido ? 100 : 800);
    if (clic) {
      cursor.classList.remove("clic");
      void cursor.offsetWidth;
      cursor.classList.add("clic");
    }
    await espera(1700);
  }

  function terminar() {
    apagar = setTimeout(function () {
      cursor.classList.remove("visible");
      actual = null;
      for (var f of document.querySelectorAll(".agente-foco")) f.classList.remove("agente-foco");
    }, 6000);
  }

  async function recorrer(paso) {
    for (var o of paso.objetivos) {
      var el = await esperarElemento(o.agente, 6000);
      if (el) await apuntar(el, o.texto, o.clic);
    }
    terminar();
  }

  function aqui(paso) {
    var u = new URL(paso.url, location.href);
    return u.pathname === location.pathname && u.search === location.search;
  }
  function escribiendo() {
    var a = document.activeElement;
    return Boolean(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value);
  }

  async function seguir(paso) {
    if (aqui(paso)) return recorrer(paso);
    var menu = buscar("menu:" + paso.menu);
    if (menu) await apuntar(menu, paso.objetivos[0].texto, true);
    if (escribiendo()) return terminar();
    sessionStorage.setItem(PENDIENTE, JSON.stringify(paso));
    location.href = paso.url;
  }

  // La flecha se mueve solo con los pasos de /api/agente. Sin pasos nuevos, la flecha no se mueve.
  var cola = Promise.resolve();
  async function revisar() {
    var visto = sessionStorage.getItem(VISTO);
    var datos;
    try {
      var r = await fetch("/api/agente" + (visto ? "?desde=" + encodeURIComponent(visto) : ""), { cache: "no-store" });
      datos = await r.json();
    } catch (e) {
      return;
    }
    if (datos.ultimo) sessionStorage.setItem(VISTO, datos.ultimo);
    var paso = datos.pasos[datos.pasos.length - 1];
    if (paso) cola = cola.then(function () { return seguir(paso); });
  }

  // Un paso pendiente es un paso real que empezó en la página anterior.
  // Aquí termina su recorrido.
  var pendiente = sessionStorage.getItem(PENDIENTE);
  sessionStorage.removeItem(PENDIENTE);
  try {
    var paso = pendiente ? JSON.parse(pendiente) : null;
    if (paso && aqui(paso)) cola = cola.then(function () { return recorrer(paso); });
  } catch (e) {}
  revisar();
  setInterval(revisar, 2500);
})();
`;
}
