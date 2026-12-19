// Lo que comparten /agenda, /llamada y /tecnico para aguantar una conexión inestable: un aviso
// «Sin conexión · reconectando…», consultas que se repiten con espera creciente (1 s → 2 s → 4 s…
// hasta 10 s) y una cola de envíos que se reintenta en orden hasta que llega, así nada se pierde.
// Va como texto en un <script> clásico antes del script de cada página (sin comillas invertidas
// ni ${} propios); test/robustez-conexion.test.ts lo corre en Node con un fetch que falla.

export const SCRIPT_CONEXION = `
const conexion = { fallas: 0, aviso: null };
const colaEnvios = [];
let enviandoCola = false;
const ESPERA_MAXIMA_MS = 10000;

function avisoConexion() {
  if (!conexion.aviso) {
    const a = document.createElement("div");
    a.id = "conexion";
    a.setAttribute("role", "status");
    a.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom, 0px));z-index:99;max-width:calc(100vw - 32px);background:#f0b94a;color:#211939;padding:8px 16px;border-radius:8px;font:600 14px/1.4 'Segoe UI',system-ui,sans-serif;text-align:center";
    a.hidden = true;
    document.body.append(a);
    conexion.aviso = a;
  }
  return conexion.aviso;
}

// Muestra u oculta el aviso según cómo anduvo el último intento y lo que falta por enviar.
function marcarConexion(ok) {
  conexion.fallas = ok ? 0 : conexion.fallas + 1;
  const a = avisoConexion();
  const pendientes = colaEnvios.length;
  a.hidden = ok && !pendientes;
  a.textContent = ok
    ? "Enviando " + pendientes + " pendiente" + (pendientes === 1 ? "" : "s") + "…"
    : "Sin conexión · reconectando…" + (pendientes ? " (" + pendientes + " por enviar)" : "");
}

function esperaReconexion(base, fallas) {
  return Math.min(base * Math.pow(2, Math.max(0, fallas - 1)), ESPERA_MAXIMA_MS);
}

// Repite fn cada base ms. Si falla (lanza o devuelve false) espera cada vez más, hasta 10 s.
function repetirConReconexion(fn, base) {
  const vuelta = async () => {
    let ok = false;
    try { ok = (await fn()) !== false; } catch (e) { ok = false; }
    marcarConexion(ok);
    setTimeout(vuelta, ok ? base : esperaReconexion(base, conexion.fallas));
  };
  vuelta();
}

// Encola un POST JSON: se manda en orden y se reintenta hasta que el Worker lo reciba. Un 4xx
// (pedido malo) no se reintenta. La promesa se cumple con la respuesta cuando llegó.
function enviarSeguro(url, cuerpo) {
  return new Promise((resolver) => {
    colaEnvios.push({ url: url, cuerpo: JSON.stringify(cuerpo), resolver: resolver });
    vaciarCola();
  });
}

async function vaciarCola() {
  if (enviandoCola) return;
  enviandoCola = true;
  let intentos = 0;
  while (colaEnvios.length) {
    const p = colaEnvios[0];
    let r = null;
    try {
      r = await fetch(p.url, { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: p.cuerpo });
    } catch (e) { r = null; }
    if (r && r.status < 500) {
      colaEnvios.shift();
      intentos = 0;
      if (!conexion.aviso || !conexion.aviso.hidden || conexion.fallas) marcarConexion(true);
      p.resolver(r);
      continue;
    }
    intentos++;
    marcarConexion(false);
    await new Promise((listo) => setTimeout(listo, esperaReconexion(500, intentos)));
  }
  enviandoCola = false;
}

window.addEventListener("online", () => { vaciarCola(); });
`;
