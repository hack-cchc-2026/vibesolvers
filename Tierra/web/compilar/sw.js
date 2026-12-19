// Deja la aplicación guardada en el celular para abrirla sin señal. Los datos de la visita no pasan
// por aquí: los guarda la propia aplicación.
const GUARDADO = `tierra-${__VERSION__}`;
const ARCHIVOS = new Set(__ARCHIVOS__);
const PAGINA = '/';
/** Cuánto se espera a la red antes de abrir con lo guardado. */
const PACIENCIA = 2500;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(GUARDADO).then((c) => c.addAll([...ARCHIVOS])));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((todos) => Promise.all(todos.filter((n) => n !== GUARDADO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function pagina(peticion) {
  const guardada = await caches.match(PAGINA);
  const deLaRed = fetch(peticion);
  if (!guardada) return deLaRed;
  const lenta = new Promise((listo) => setTimeout(() => listo(guardada), PACIENCIA));
  return Promise.race([deLaRed.then((r) => (r.ok ? r : guardada)).catch(() => guardada), lenta]);
}

self.addEventListener('fetch', (e) => {
  const { request: peticion } = e;
  const url = new URL(peticion.url);
  if (peticion.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|voz|webhooks)\//.test(url.pathname)) return;
  if (peticion.mode === 'navigate') return e.respondWith(pagina(peticion));
  if (ARCHIVOS.has(url.pathname)) {
    e.respondWith(caches.match(url.pathname).then((guardado) => guardado ?? fetch(peticion)));
  }
});
