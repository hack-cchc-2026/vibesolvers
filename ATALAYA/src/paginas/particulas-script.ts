// Las partículas de ATALAYA con Three.js (desde jsdelivr, como el SDK de voz): el faro del inicio,
// una torre de puntos cuyo haz barre el edificio y enciende el 1204 y el 1104, y la onda de voz,
// una esfera de puntos que crece con el volumen de quien habla. Toma la técnica de neucate.cl: un
// solo THREE.Points con shader propio, puntos redondos y suaves, entrada desde lejos y paralaje.
//
// Va como texto dentro de una plantilla: no usa comillas invertidas ni ${} propios. Cada
// <canvas data-puntos="faro|voz|voz-demo"> de la página arma su escena. La voz lee
// window.nivelVoz (0 a 1) y window.modoVoz ("speaking" o "listening"), que deja /llamada; en
// "voz-demo" el volumen es inventado. Sin WebGL el canvas queda vacío y se ve lo que haya detrás.
// Con «reducir movimiento» se dibuja un cuadro quieto: el haz apunta al edificio.

const VERSION_THREE = "0.170.0";

export function scriptParticulas(): string {
  return `
import * as THREE from "https://cdn.jsdelivr.net/npm/three@${VERSION_THREE}/build/three.module.min.js";

const VERTICES = [
  "uniform float uTime; uniform float uIntro; uniform float uDark; uniform float uPixel;",
  "uniform float uAngle; uniform vec3 uPivot; uniform float uHit; uniform float uLevel; uniform float uSpeak;",
  "attribute vec3 aColor; attribute vec3 aOscuro; attribute float aSize; attribute float aRand; attribute float aKind;",
  "varying vec3 vColor; varying float vAlpha;",
  "mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }",
  "void main() {",
  "  vec3 p = position; float alpha = 1.0; float size = aSize;",
  "  vColor = mix(aColor, aOscuro, uDark);",
  "  if (aKind > 0.5 && aKind < 1.5) {",
  "    float largo = 8.0;",
  "    float x = fract(aRand * 7.31 + uTime * 0.16) * largo;",
  "    float r = x / largo;",
  "    p = uPivot + rotY(uAngle) * vec3(x, p.y * r, p.z * r);",
  "    alpha = (1.0 - r) * smoothstep(0.0, 0.06, r);",
  "  }",
  "  if (aKind > 1.5 && aKind < 2.5) { vColor = mix(vColor, vec3(0.667, 0.604, 1.0), uHit); size *= 1.0 + uHit * 0.9; }",
  "  if (aKind > 3.5) { vColor = mix(vColor, vec3(1.0, 0.765, 0.6), uHit); size *= 1.0 + uHit * 0.9; }",
  "  if (aKind > 2.5 && aKind < 3.5) {",
  "    vec3 n = normalize(position);",
  "    float w = sin(n.x * 3.1 + uTime * 2.1) * sin(n.y * 4.2 - uTime * 1.7) * cos(n.z * 2.7 + uTime * 1.3);",
  "    float d = 1.0 + uLevel * (0.42 * w + 0.12 * sin(aRand * 40.0 + uTime * 7.0)) + 0.025 * sin(uTime * 1.3 + aRand * 6.28);",
  "    p = n * 1.55 * d;",
  "    vec3 escucha = vec3(0.93, 0.92, 1.0); vec3 habla = vec3(1.0, 0.765, 0.6);",
  "    vColor = mix(mix(escucha, habla, uSpeak), vec3(0.667, 0.604, 1.0), clamp(0.5 + w, 0.0, 1.0) * 0.55);",
  "    alpha = 0.55 + 0.45 * clamp(0.5 + w * uLevel * 2.0, 0.0, 1.0);",
  "    size *= 1.0 + uLevel * 0.7;",
  "  }",
  "  float intro = smoothstep(0.0, 1.0, clamp(uIntro * 1.6 - aRand * 0.6, 0.0, 1.0));",
  "  vec3 lejos = normalize(vec3(sin(aRand * 91.7), cos(aRand * 57.3), sin(aRand * 33.1 + 1.0)) + 0.001) * (10.0 + aRand * 6.0);",
  "  p = mix(lejos, p, intro);",
  "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
  "  gl_Position = projectionMatrix * mv;",
  "  gl_PointSize = size * uPixel * (10.0 / -mv.z);",
  "  vAlpha = alpha * intro;",
  "}",
].join("\\n");

const FRAGMENTOS = [
  "varying vec3 vColor; varying float vAlpha;",
  "void main() {",
  "  float d = length(gl_PointCoord - 0.5);",
  "  if (d > 0.5) discard;",
  "  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.08, d) * vAlpha);",
  "}",
].join("\\n");

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

/** Junta los puntos de una escena: posición, color en claro y en oscuro, tamaño y tipo. */
function nube() {
  const datos = { pos: [], color: [], oscuro: [], size: [], rand: [], kind: [] };
  datos.punto = (x, y, z, claro, oscuro, size, kind) => {
    datos.pos.push(x, y, z);
    datos.color.push(...rgb(claro));
    datos.oscuro.push(...rgb(oscuro));
    datos.size.push(size);
    datos.rand.push(Math.random());
    datos.kind.push(kind || 0);
  };
  datos.linea = (a, b, porUnidad, claro, oscuro, size, kind) => {
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(2, Math.round(largo * porUnidad));
    for (let i = 0; i <= n; i++) {
      if (Math.random() < 0.12) continue;
      const t = i / n;
      datos.punto(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, claro, oscuro, size, kind);
    }
  };
  return datos;
}

// La torre de identidad/simbolo.svg (viewBox de 84 x 78), en el plano XY: el techo y el cuerpo.
const TECHO = [[10, 17], [42, 4], [74, 17], [74, 22], [10, 22]];
const CUERPO = [[19, 27], [29, 27], [29, 44], [55, 44], [55, 27], [65, 27], [65, 44], [72, 44], [72, 52], [63, 52], [69, 82], [48, 82], [48, 69],
  [47.2, 66], [45, 63.8], [42, 63], [39, 63.8], [36.8, 66], [36, 69], [36, 82], [15, 82], [21, 52], [12, 52], [12, 44], [19, 44]];

function escenaFaro(d) {
  const NOCHE = "#211939", NOCHE_O = "#d9d3ee", PISO = "#cdc8dd", PISO_O = "#3a3160", IRIS = "#5b49e4", LAVANDA = "#aa9aff", SOL = "#ff9e5e";
  // El piso: una retícula de puntos que se pierde hacia los bordes.
  for (let x = -10; x <= 10; x += 0.42) {
    for (let z = -7; z <= 7; z += 0.42) {
      if (Math.hypot(x * 0.8, z) > 7.2 || Math.random() < 0.25) continue;
      d.punto(x + (Math.random() - 0.5) * 0.06, 0, z + (Math.random() - 0.5) * 0.06, PISO, PISO_O, 2.4, 0);
    }
  }
  // El edificio: 12 pisos, cuatro ventanas al frente y tres al costado.
  const bx = 1.6, bz = -0.6, W = 3, D = 2.2, alto = 0.55, PISOS = 12;
  const H = alto * PISOS;
  const x0 = bx - W / 2, x1 = bx + W / 2, z0 = bz - D / 2, z1 = bz + D / 2;
  const esquinas = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = esquinas[i], [cx, cz] = esquinas[(i + 1) % 4];
    d.linea([ax, 0, az], [cx, 0, cz], 34, NOCHE, NOCHE_O, 3.2);
    d.linea([ax, H, az], [cx, H, cz], 34, NOCHE, NOCHE_O, 3.2);
    d.linea([ax, 0, az], [ax, H, az], 34, NOCHE, NOCHE_O, 3.2);
  }
  for (let f = 1; f < PISOS; f++) {
    d.linea([x0, f * alto, z1], [x1, f * alto, z1], 18, NOCHE, NOCHE_O, 2.0);
    d.linea([x1, f * alto, z0], [x1, f * alto, z1], 18, NOCHE, NOCHE_O, 2.0);
  }
  const ventana = (cara, col, f, kind) => {
    const anchoCol = cara === "frente" ? W / 4 : D / 3;
    const a = col * anchoCol + anchoCol * 0.22, b = (col + 1) * anchoCol - anchoCol * 0.22;
    const y0 = f * alto + alto * 0.24, y1 = (f + 1) * alto - alto * 0.2;
    const en = (u, y) => (cara === "frente" ? [x0 + u, y, z1] : [x1, y, z0 + u]);
    const tono = NOCHE, size = kind ? 3.2 : 2.0;
    d.linea(en(a, y0), en(b, y0), 22, tono, NOCHE_O, size, kind);
    d.linea(en(a, y1), en(b, y1), 22, tono, NOCHE_O, size, kind);
    d.linea(en(a, y0), en(a, y1), 22, tono, NOCHE_O, size, kind);
    d.linea(en(b, y0), en(b, y1), 22, tono, NOCHE_O, size, kind);
    if (kind) {
      for (let u = a; u <= b; u += 0.07) for (let y = y0; y <= y1; y += 0.07) d.punto(...en(u, y), NOCHE, NOCHE_O, 2.6, kind);
    }
  };
  for (let f = 0; f < PISOS; f++) {
    for (let c = 0; c < 4; c++) ventana("frente", c, f, f === 11 && c === 1 ? 2 : f === 10 && c === 1 ? 4 : 0);
    for (let c = 0; c < 3; c++) ventana("costado", c, f, 0);
  }
  // La torre: la silueta de la marca, con grosor, a la izquierda del edificio.
  const tx = -2.3, tz = 1.5, s = 0.04, grosor = 0.26;
  const aMundo = ([px, py], z) => [tx + (px - 42) * s, (82 - py) * s, tz + z];
  for (const forma of [TECHO, CUERPO]) {
    for (let i = 0; i < forma.length; i++) {
      const a = forma[i], b = forma[(i + 1) % forma.length];
      for (const z of [-grosor, grosor]) d.linea(aMundo(a, z), aMundo(b, z), 44, IRIS, LAVANDA, 3.2);
      d.linea(aMundo(a, -grosor), aMundo(a, grosor), 40, IRIS, LAVANDA, 2.6);
    }
  }
  // El haz: puntos en un cono que nace en el mirador y gira con uAngle.
  for (let i = 0; i < 2200; i++) {
    const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.95;
    d.punto(0, Math.cos(ang) * r, Math.sin(ang) * r, SOL, "#ffc399", 3.0, 1);
  }
  const pivote = aMundo([42, 35], 0);
  const objetivo = [x0 + W / 4 * 1.5, 11.5 * alto, z1];
  const anguloObjetivo = Math.atan2(-(objetivo[2] - pivote[2]), objetivo[0] - pivote[0]);
  return { pivote, anguloObjetivo, camara: [-1.2, 4.6, 13.2], mira: [0.4, 2.9, 0], desplazar: 3.1 };
}

function escenaVoz(d) {
  const N = 2600, oro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = oro * i;
    d.punto(Math.cos(t) * r, y, Math.sin(t) * r, "#ffffff", "#ffffff", 2.0, 3);
  }
  return { camara: [0, 0, 6.2], mira: [0, 0, 0], desplazar: 0 };
}

function iniciar(lienzo) {
  const tipo = lienzo.dataset.puntos;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch { return; }
  renderer.setClearColor(0x000000, 0);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(tipo === "faro" ? 38 : 45, 1, 0.1, 100);
  const grupo = new THREE.Group();
  escena.add(grupo);

  const d = nube();
  const conf = tipo === "faro" ? escenaFaro(d) : escenaVoz(d);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(d.pos, 3));
  geo.setAttribute("aColor", new THREE.Float32BufferAttribute(d.color, 3));
  geo.setAttribute("aOscuro", new THREE.Float32BufferAttribute(d.oscuro, 3));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(d.size, 1));
  geo.setAttribute("aRand", new THREE.Float32BufferAttribute(d.rand, 1));
  geo.setAttribute("aKind", new THREE.Float32BufferAttribute(d.kind, 1));
  // Solo la bienvenida sigue el modo oscuro del equipo; el resto de las pantallas va en claro.
  const media = matchMedia("(prefers-color-scheme: dark)");
  const oscuro = { get matches() { return media.matches && document.documentElement.classList.contains("tema-auto"); }, addEventListener: (t, f) => media.addEventListener(t, f) };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  const u = {
    uTime: { value: 0 }, uIntro: { value: quieto.matches ? 1 : 0 }, uDark: { value: oscuro.matches ? 1 : 0 },
    uPixel: { value: 1 }, uAngle: { value: conf.anguloObjetivo || 0 },
    uPivot: { value: new THREE.Vector3(...(conf.pivote || [0, 0, 0])) },
    uHit: { value: quieto.matches ? 1 : 0 }, uLevel: { value: 0.15 }, uSpeak: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTICES, fragmentShader: FRAGMENTOS, transparent: true, depthWrite: false });
  const puntos = new THREE.Points(geo, material);
  puntos.frustumCulled = false;
  grupo.add(puntos);

  let ancho = 1, alto = 1;
  const medir = () => {
    const caja = lienzo.getBoundingClientRect();
    ancho = Math.max(1, caja.width); alto = Math.max(1, caja.height);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    u.uPixel.value = dpr;
    // Si hay espacio, la figura va al lado opuesto del texto; en el celular queda al centro y más lejos.
    grupo.position.x = camara.aspect > 1.25 ? conf.desplazar : 0;
    lejania = camara.aspect < 1 ? 1.35 : 1;
    if (!corriendo) dibujar(performance.now());
  };
  let lejania = 1;
  const raton = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => { raton.tx = (e.clientX / innerWidth) * 2 - 1; raton.ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const inicio = performance.now();
  let ultimo = inicio, nivel = 0.15, habla = 0, golpe = 0, corriendo = false, visible = true;
  const mira = new THREE.Vector3(...conf.mira);
  const suave = (k, dt) => 1 - Math.exp(-k * dt);

  function dibujar(ahora) {
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    const t = (ahora - inicio) / 1000;
    const sinMovimiento = quieto.matches;
    u.uTime.value = sinMovimiento ? 0 : t;
    u.uIntro.value = sinMovimiento ? 1 : Math.min(1, t / 2.4);
    u.uDark.value += ((oscuro.matches ? 1 : 0) - u.uDark.value) * suave(6, dt || 1);
    if (tipo === "faro") {
      if (!sinMovimiento) {
        u.uAngle.value = conf.anguloObjetivo + 1.1 + t * 0.42;
        let dif = ((u.uAngle.value - conf.anguloObjetivo) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        golpe = Math.max(Math.max(0, 1 - Math.abs(dif) / 0.3), golpe * Math.exp(-dt * 0.55));
        u.uHit.value = golpe;
        grupo.rotation.y = Math.sin(t * 0.12) * 0.12;
      }
    } else {
      let objetivo = 0.12, hablando = 0;
      if (tipo === "voz") {
        objetivo = Math.max(0.08, Number(window.nivelVoz) || 0);
        hablando = window.modoVoz === "speaking" ? 1 : 0;
      } else {
        const turno = Math.floor(t / 4.5) % 2;
        hablando = turno === 0 ? 1 : 0;
        objetivo = 0.18 + 0.55 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 1.7)) * (hablando ? 1 : 0.45);
      }
      if (sinMovimiento) objetivo = 0.2;
      nivel += (objetivo - nivel) * suave(9, dt);
      habla += (hablando - habla) * suave(4, dt);
      u.uLevel.value = nivel;
      u.uSpeak.value = habla;
      grupo.rotation.y = sinMovimiento ? 0 : t * 0.15;
    }
    raton.x += (raton.tx - raton.x) * suave(3, dt);
    raton.y += (raton.ty - raton.y) * suave(3, dt);
    const par = sinMovimiento ? 0 : 1;
    camara.position.set((conf.camara[0] + raton.x * 0.5 * par) * lejania, conf.camara[1] - raton.y * 0.35 * par, conf.camara[2] * lejania);
    camara.lookAt(mira);
    renderer.render(escena, camara);
  }

  function ciclo() {
    corriendo = visible && !quieto.matches && !document.hidden;
    if (!corriendo) return;
    dibujar(performance.now());
    requestAnimationFrame(ciclo);
  }
  const reanudar = () => { if (!corriendo) { ultimo = performance.now(); ciclo(); } };
  new ResizeObserver(medir).observe(lienzo);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) reanudar(); }).observe(lienzo);
  quieto.addEventListener("change", () => { if (quieto.matches) dibujar(performance.now()); else reanudar(); });
  oscuro.addEventListener("change", () => { if (!corriendo) { u.uDark.value = oscuro.matches ? 1 : 0; dibujar(performance.now()); } });
  document.addEventListener("visibilitychange", reanudar);
  medir();
  lienzo.classList.add("listo");
  if (quieto.matches) dibujar(performance.now()); else reanudar();
}

for (const lienzo of document.querySelectorAll("canvas[data-puntos]")) iniciar(lienzo);
`;
}
