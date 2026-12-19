// Lecciones de los cierres: un reclamo parecido a uno que el técnico corrigió lleva el antecedente
// en la ficha; mandan los cierres más parecidos; la lección nunca cambia la decisión de garantía.

import { test } from "node:test";
import assert from "node:assert/strict";
import { LECCIONES_DEMO } from "../src/datos/aprendizaje.ts";
import { CATALOGO, RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { contrastar, leccionesDeCierres, raices } from "../src/dominio/aprendizaje.ts";
import { armarCierre } from "../src/dominio/cierre.ts";
import { detalleParaTecnico } from "../src/dominio/consultas.ts";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T15:00:00Z");
const AGUA = { id: "agua_desagues", nombre: "Red de agua potable y desagües" };
const PINTURAS = { id: "pinturas_revestimientos", nombre: "Pinturas, yeso y revestimientos" };

test("las raíces ignoran tildes, plurales y palabras vacías", () => {
  const r = raices("Manchas de HUMEDAD en el baño de la pieza");
  assert.ok(r.has("manch"));
  assert.ok(r.has("humed"));
  assert.ok(r.has("bano"));
  assert.ok(!r.has("pieza"));
});

test("difiere: el cierre más parecido corrigió la partida que vuelve a decir el agente", () => {
  const c = contrastar(
    "Hongos negros en la esquina del techo, muro frío que da a la calle",
    AGUA,
    LECCIONES_DEMO,
  );
  assert.ok(c);
  assert.equal(c.tipo, "difiere");
  assert.equal(c.partida, PINTURAS.nombre);
  assert.deepEqual(c.origenes, ["CIE-618"]);
  assert.match(c.frase, /corrigió la partida a «Pinturas, yeso y revestimientos», por mal uso/);
});

test("coincide: la llamada de prueba se parece a un cierre que confirmó la red de agua", () => {
  const c = contrastar(
    `${RECLAMO_PRUEBA.descripcion} ${RECLAMO_PRUEBA.diagnostico}`,
    AGUA,
    LECCIONES_DEMO,
  );
  assert.ok(c);
  assert.equal(c.tipo, "coincide");
  assert.equal(c.partida, AGUA.nombre);
});

test("sin cierres parecidos o sin partida, no hay antecedente", () => {
  assert.equal(contrastar("No funciona el citófono", AGUA, LECCIONES_DEMO), null);
  assert.equal(contrastar("Gotea la llave del lavaplatos", null, LECCIONES_DEMO), null);
});

test("las lecciones en vivo salen del último cierre de cada reclamo", () => {
  const reclamo = {
    id: "REC-1001",
    creado: AHORA.toISOString(),
    nombre_cliente: "Pedro",
    telefono_contacto: null,
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 1204",
    categoria: "humedad" as const,
    descripcion: "Mancha en el muro",
    urgencia: "media" as const,
    diagnostico: null,
    resuelto_en_llamada: false,
    decision: { partida: PINTURAS, responsable: { tipo: "subcontratista", nombre: "X" } },
  };
  const partidas = DATOS_GARANTIA.partidas.map((p) => ({ id: p.id, nombre: p.nombre }));
  const cierre = (id: string, partida: string) =>
    armarCierre(
      reclamo,
      null,
      { por_nombre: "Jorge", resuelto: true, partida_id: partida },
      AHORA,
      {
        id,
        partidas,
      },
    );
  const l = leccionesDeCierres(
    [reclamo],
    [cierre("CIE-701", PINTURAS.id), cierre("CIE-702", AGUA.id)],
  );
  assert.equal(l.length, 1);
  const leccion = l[0];
  assert.ok(leccion);
  assert.equal(leccion.origen, "CIE-702");
  assert.equal(leccion.corrigio, true);
  assert.equal(leccion.partida_agente, PINTURAS.nombre);
});

test("al registrar, el reclamo guarda el antecedente y la garantía queda igual", async () => {
  const datos = {
    ...RECLAMO_PRUEBA,
    descripcion: "Hongos negros en la esquina del techo del dormitorio",
    diagnostico: "Muro frío que da a la calle",
    partida: "agua_desagues",
    riesgos: "",
  };
  const sin = await new Agenda(almacenEnMemoria(), CATALOGO).registrarReclamo(datos, AHORA);
  const con = await new Agenda(almacenEnMemoria(), {
    ...CATALOGO,
    lecciones: LECCIONES_DEMO,
  }).registrarReclamo(datos, AHORA);
  assert.equal(sin.aprendizaje, undefined);
  assert.equal(con.aprendizaje?.tipo, "difiere");
  // La lección no toca la decisión: misma partida, mismo responsable, mismas reglas.
  assert.deepEqual(con.decision, sin.decision);
  assert.equal(con.decision?.partida.id, "agua_desagues");
  // La llamada al técnico lleva el antecedente.
  const tecnico = CATALOGO.equipo[0]!;
  const detalle = detalleParaTecnico(tecnico, con, undefined, AHORA, AHORA);
  assert.match(detalle, /Antecedente de los cierres: En 1 cierre parecido/);
});
