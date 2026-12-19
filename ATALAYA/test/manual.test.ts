import { test } from "node:test";
import assert from "node:assert/strict";
import { FICHAS, buscarFichas, tokens } from "../src/conocimiento/buscar.ts";
import { consultarManual, plazoLegal } from "../src/conocimiento/tool.ts";
import { FUENTES, TIPO_DE_PARTIDA } from "../src/conocimiento/tipos.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { paginaManual } from "../src/paginas/manual.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { CATEGORIAS } from "../src/dominio/tipos.ts";

// Consultas como las diría un cliente por teléfono, con la ficha que debería salir en el top 3.
// Escritas a mano, sin mirar el texto de las fichas: si una falla, se arregla la búsqueda o la
// ficha, no la consulta.
const EVALUACION: [string, string][] = [
  ["en las mañanas los vidrios están todos mojados", "condensacion-vidrios"],
  ["se me empañan las ventanas y se junta agüita en el riel", "condensacion-vidrios"],
  ["me salieron hongos en la esquina del dormitorio", "hongos-muro"],
  ["tengo moho detrás del ropero, unas manchas negras", "hongos-muro"],
  ["nos cambiamos hace dos meses y las paredes están húmedas", "humedad-primer-anio"],
  ["uso estufa a parafina y se moja todo", "estufa-parafina-gas"],
  ["el baño no tiene ventana y el cielo se llenó de puntitos negros", "vapor-bano"],
  ["el extractor del baño no funciona", "extractor-bano"],
  ["cada vez que llueve se moja la pared del living", "humedad-lluvia"],
  ["se rebalsa el riel de la ventana cuando llueve y entra agua", "agua-ventana-lluvia"],
  ["la pared que da a la ducha está mojada", "mancha-muro-bano"],
  ["me apareció una grieta en el tabique", "fisura-yeso"],
  ["tengo una trizadura finita donde se junta el muro con el tabique", "fisura-yeso"],
  ["el cielo está todo trizado con rayitas finas", "fisura-retraccion-hormigon"],
  ["después del temblor me salió una grieta grande diagonal en la viga", "grieta-estructural"],
  ["se está saliendo el fragüe de la ducha", "fragüe"],
  ["una cerámica del piso suena hueca y se levantó", "ceramica-suelta"],
  ["se infló el piso flotante cerca de la cocina", "piso-flotante"],
  ["la puerta de la pieza se aprieta y cuesta cerrarla", "puerta-hinchada"],
  ["la chapa de la puerta está dura", "puerta-bisagras"],
  ["la ventana corredera no corre, está trabada", "ventana-corredera-dura"],
  ["entra un chiflón por la ventana", "chiflon-felpas"],
  ["la silicona de la tina está negra", "silicona-bano"],
  ["se rompió una cañería y está saliendo agua", "filtracion-activa"],
  ["gotea del departamento de arriba", "gotera-cielo-vecino"],
  ["la llave del lavaplatos gotea todo el día", "llave-gotea-boca"],
  ["el grifo del baño queda goteando", "llave-gotea-boca"],
  ["está goteando el flexible debajo del lavaplatos", "llave-gotea-base"],
  ["el wáter sigue corriendo agua", "wc-corre-agua"],
  ["se tapó el wc y no baja", "wc-tapado"],
  ["el lavaplatos no traga", "lavaplatos-tapado"],
  ["la ducha no traga, se acumula el agua", "ducha-no-traga"],
  ["hay olor a alcantarilla en el baño", "olor-alcantarilla"],
  ["siento olor a gas en la cocina", "olor-gas"],
  ["no tengo agua caliente, el calefont no prende", "calefon-no-enciende"],
  ["el termo eléctrico no calienta", "termo-electrico"],
  ["saltó el automático y no tengo luz en la cocina", "automatico-salta"],
  ["salta el diferencial cuando prendo la lavadora", "diferencial-salta"],
  ["un enchufe del living no funciona", "enchufe-no-funciona"],
  ["el enchufe está caliente y huele a quemado", "enchufe-quemado"],
  ["dónde está la llave de paso", "llave-de-paso"],
  ["cuánto dura la garantía del departamento", "plazos-garantia"],
  ["quiero cerrar la terraza", "ampliaciones"],
  ["qué mantenciones tengo que hacer antes del invierno", "programa-mantencion"],
  // Más largas, con ruido y enojo, como llegan de verdad.
  [
    "oiga, la casa está llena de agua en las ventanas todas las mañanas, estoy chata",
    "condensacion-vidrios",
  ],
  ["el muro del dormitorio está negro de hongo y tengo una guagua", "hongos-muro"],
  ["se partió la pared del pasillo", "fisura-yeso"],
  ["la puerta del baño no cierra, roza abajo", "puerta-bisagras"],
  ["se cortó la luz del dormitorio", "automatico-salta"],
  ["no sale agua caliente de la ducha", "calefon-no-enciende"],
  ["el baño está tapado y huele horrible", "wc-tapado"],
  ["el agua del wáter no para de llenarse", "wc-corre-agua"],
  ["la lavadora hace saltar la luz", "diferencial-salta"],
  ["tengo una filtración en el techo del baño", "filtracion-activa"],
  ["la pared está pelándose y con ampollas", "pintura-soltandose"],
  ["se me cayó un cuadro con tarugo y todo", "colgar-tabique"],
  ["el closet se salió del riel", "muebles-puertas-cajones"],
  ["¿me cubren esto o no?", "que-no-cubre"],
  ["cuánto tiempo tengo para reclamar por las terminaciones", "plazos-garantia"],
  ["huele a humedad en el closet", "hongos-muro"],
  ["la tina se está separando de la pared y entra agua", "silicona-bano"],
  ["el calefón se apaga a cada rato", "calefon-no-enciende"],
  ["el hervidor hace saltar el automático", "automatico-salta"],
  ["la llave de la ducha no para de gotear", "llave-gotea-boca"],
  ["la campana no funciona", "campana-cocina"],
  ["el horno no calienta", "artefactos-cocina"],
  ["los radiadores están fríos", "calefaccion-central"],
  ["hay un polvo blanco en los ladrillos", "eflorescencia"],
  ["el piso de madera tiene rendijas", "piso-madera"],
  ["la ventana no cierra bien, el pestillo no calza", "ventana-no-cierra"],
  ["el depto de arriba me está mojando el baño", "gotera-cielo-vecino"],
  ["se moja la base del mueble del lavaplatos", "mueble-hinchado"],
  ["aparece agua en el cielo del último piso cuando llueve", "humedad-lluvia"],
  ["el agua sale tibia cuando se ducha alguien más", "agua-caliente-tibia"],
];

const UMBRAL_TOP3 = 0.9;

test("set de evaluación: la ficha esperada sale en el top 3", (t) => {
  const fallas: string[] = [];
  let top1 = 0;
  for (const [consulta, esperada] of EVALUACION) {
    const ids = buscarFichas(consulta, 3).map((r) => r.ficha.id);
    if (ids[0] === esperada) top1++;
    if (!ids.includes(esperada))
      fallas.push(`«${consulta}» → ${ids.join(", ") || "nada"} (esperaba ${esperada})`);
  }
  const n = EVALUACION.length;
  const acierto = (n - fallas.length) / n;
  t.diagnostic(
    `top 3: ${n - fallas.length}/${n} (${(acierto * 100).toFixed(1)} %); top 1: ${top1}/${n} (${((top1 / n) * 100).toFixed(1)} %)`,
  );
  for (const f of fallas) t.diagnostic(`falla: ${f}`);
  assert.ok(n >= 30, "el set debe tener al menos 30 consultas");
  assert.ok(
    acierto >= UMBRAL_TOP3,
    `acierto top 3 ${acierto.toFixed(3)} bajo el umbral ${UMBRAL_TOP3}`,
  );
});

test("cada consulta del set apunta a una ficha que existe", () => {
  const ids = new Set(FICHAS.map((f) => f.id));
  for (const [, esperada] of EVALUACION) assert.ok(ids.has(esperada), esperada);
});

test("fichas: ids únicos, campos completos y fuente declarada", () => {
  assert.ok(FICHAS.length >= 40 && FICHAS.length <= 80, `hay ${FICHAS.length} fichas`);
  const ids = new Set<string>();
  for (const f of FICHAS) {
    assert.ok(!ids.has(f.id), `id repetido ${f.id}`);
    ids.add(f.id);
    assert.match(f.id, /^[a-zñü0-9-]+$/);
    assert.ok(f.claves.length >= 3, f.id);
    assert.ok(f.preguntar.length >= 1 && f.preguntar.every((p) => p.endsWith("?")), f.id);
    assert.ok(f.hacer.length > 10 && f.agendar_si.length > 5 && f.explicacion.length > 10, f.id);
    assert.ok(f.partida in TIPO_DE_PARTIDA, f.id);
    assert.ok((CATEGORIAS as readonly string[]).includes(f.categoria), f.id);
    assert.ok(f.fuente.doc in FUENTES && f.fuente.seccion.length > 3, f.id);
  }
});

test("fichas: las citas son cortas; las del manual, de menos de 15 palabras", () => {
  for (const f of FICHAS) {
    if (!f.cita) continue;
    const palabras = f.cita.split(/\s+/).length;
    const esLey = f.fuente.doc === "lguc" || f.fuente.doc === "oguc";
    assert.ok(esLey ? palabras <= 30 : palabras < 15, f.id);
  }
});

test("lo urgente (gas, agua corriendo, enchufe quemado) queda marcado", () => {
  const urgentes = new Set(FICHAS.filter((f) => f.urgente).map((f) => f.id));
  for (const id of ["olor-gas", "filtracion-activa", "enchufe-quemado"])
    assert.ok(urgentes.has(id), id);
  assert.equal(buscarFichas("huele a gas", 1)[0]?.ficha.id, "olor-gas");
});

test("tokens: sin tildes, sinónimos chilenos y plurales", () => {
  assert.deepEqual(tokens("Los grifos"), ["llave"]);
  assert.deepEqual(tokens("el calefont"), ["calefon"]);
  assert.deepEqual(tokens("saltó el tapón"), ["salta", "automatico"]);
  assert.deepEqual(tokens("el lavaplatos no traga"), ["lavaplato", "tapado"]);
  assert.deepEqual(tokens("Hongos"), ["hongo"]);
});

test("búsqueda: vacía o sin relación no devuelve nada, y es determinista", () => {
  assert.deepEqual(buscarFichas(""), []);
  assert.deepEqual(buscarFichas("¿quién ganó el partido de fútbol?"), []);
  const a = buscarFichas("la llave gotea").map((r) => r.ficha.id);
  const b = buscarFichas("la llave gotea").map((r) => r.ficha.id);
  assert.deepEqual(a, b);
  assert.ok(a.length <= 3);
});

test("las partidas de las fichas son las de garantías, con el mismo tipo de plazo", () => {
  const partidas = new Map(DATOS_GARANTIA.partidas.map((p) => [p.id, p.tipo]));
  for (const [id, tipo] of Object.entries(TIPO_DE_PARTIDA)) {
    if (tipo === null) continue;
    assert.equal(partidas.get(id), tipo, `partida ${id}`);
  }
});

test("tool consultar_manual: fichas cortas para voz, con fuente y guía", async () => {
  const r = await ejecutarTool(
    "/tools/consultar-manual",
    null as never,
    { pregunta: "en las mañanas los vidrios están mojados" },
    new Date(),
  );
  assert.equal(r.ok, true);
  const fichas = r.fichas as Record<string, unknown>[];
  assert.ok(fichas.length >= 1 && fichas.length <= 3);
  const primera = fichas[0]!;
  assert.equal(primera.id, "condensacion-vidrios");
  assert.match(String(primera.fuente), /Cámara Chilena de la Construcción.*C-5.*p\. 32-33/);
  assert.ok(Array.isArray(primera.preguntar));
  assert.match(String(primera.plazo_legal), /^5 años/);
  assert.match(aTexto(r.para_decir), /resuelto_en_llamada: true/);
  assert.match(aTexto(r.para_decir), /sin juicio/);
});

test("tool consultar_manual: lo urgente lo dice primero, y sin pregunta pide una", () => {
  const gas = consultarManual({ pregunta: "huele a gas en la cocina" });
  assert.match(aTexto(gas.para_decir), /urgente/);
  assert.match(aTexto(gas.para_decir), /llave de paso general del gas/);
  const vacia = consultarManual({});
  assert.equal(vacia.ok, false);
  const nada = consultarManual({ pregunta: "quién ganó el partido" });
  assert.equal(nada.encontradas, 0);
  assert.match(aTexto(nada.para_decir), /no tiene nada/);
});

test("tool consultar_manual: la garantía legal sale de la ley, con su plazo", () => {
  const r = consultarManual({ pregunta: "cuánto dura la garantía de las terminaciones" });
  const primera = (r.fichas as Record<string, unknown>[])[0]!;
  assert.equal(primera.id, "plazos-garantia");
  assert.match(String(primera.fuente), /Ley General de Urbanismo y Construcciones.*Artículo 18/);
  assert.equal(primera.plazo_legal, null);
  assert.equal(
    plazoLegal(FICHAS.find((f) => f.id === "grieta-estructural")!),
    "10 años (estructura)",
  );
});

test("tool consultar_manual: nombra la fuente según la ficha (manual o ley)", () => {
  const ley = consultarManual({ pregunta: "cuánto dura la garantía" });
  assert.match(aTexto(ley.para_decir), /Ley General de Urbanismo y Construcciones, artículo 18/);
  const manual = consultarManual({ pregunta: "la ducha no traga" });
  assert.match(aTexto(manual.para_decir), /Cámara Chilena de la Construcción/);
});

test("/manual: busca con la misma búsqueda de la tool y muestra la fuente; escapa la consulta", () => {
  const html = paginaManual("Inmobiliaria X", "los vidrios amanecen mojados");
  assert.match(html, /id="condensacion-vidrios"/);
  assert.match(html, /Fuente: Manual de uso y mantención de la vivienda, versión 2022/);
  assert.match(html, /bcn\.cl\/leychile/);
  const indice = paginaManual("Inmobiliaria X", "");
  assert.equal((indice.match(/<li><a href="\/manual\?q=/g) ?? []).length, FICHAS.length);
  const raro = paginaManual("Inmobiliaria X", '<script>alert("x")</script>');
  assert.ok(!raro.includes("<script>alert"));
});
