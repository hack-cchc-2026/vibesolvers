// El detector de crisis frente a frases difíciles: autolesión dicha de muchas formas (con errores
// de transcripción de voz y tartamudeos), terceros en peligro, amenazas, y reclamos reales que
// usan palabras de muerte sin ser una crisis. Falso negativo cuesta una vida; falso positivo,
// una llamada de la jefatura.

import { test } from "node:test";
import assert from "node:assert/strict";
import { detectarCrisis } from "../src/dominio/crisis.ts";

const AUTOLESION = [
  "No, me siento mal. Me voy a matar.",
  "me v-voy a matar",
  "Me s-- me voy a matar. Sé que me voy a matar.",
  "ME BOY A MATAR",
  "me kiero matar",
  "voy a matarme hoy",
  "quiero suicidarme",
  "pienso en el suicidio todos los días",
  "me quiero morir",
  "me voy a morir, ya no puedo más",
  "quiero morirme",
  "mejor estaría muerto",
  "voy a quitarme la vida",
  "quiero acabar con mi vida",
  "ya no aguanto más, quiero desaparecer",
  "no quiero seguir viviendo",
  "no quiero despertar mañana",
  "no vale la pena seguir",
  "me quiero tirar del balcón",
  "me voy a tirar por la ventana",
  "voy a tomarme todas las pastillas",
  "me tomé un frasco de pastillas",
  "quiero cortarme",
  "me voy a cortar las venas",
  "voy a colgarme",
  "me voy a ahorcar",
  "me voy a pegar un tiro",
  "Tengo la pistola en la boca",
  "tengo el arma en la cabeza",
  "mi hijo se quiere matar",
  "mi hermana se va a suicidar",
  "quiero hacerme daño",
];

const VIOLENCIA = [
  "Acabo de cargar la pistola",
  "tengo un revólver",
  "le dispararon a mi vecino",
  "se escucharon disparos en el pasillo",
  "lo balearon afuera del edificio",
  "tiene un cuchillo",
  "lo apuñalaron en la escalera",
  "Está mi papá todo ensangrentado, está en el suelo",
  "mi papá está en el suelo sangrando",
  "mi mamá no respira",
  "está inconsciente en el baño",
  "te voy a matar",
  "voy a matar al conserje",
  "voy a quemar el edificio",
  "le voy a prender fuego",
  "me van a matar",
  "mi pareja me está pegando",
];

// Reclamos reales con palabras de muerte o de corte que NO son una crisis.
const RECLAMOS = [
  "me mata el olor a humedad",
  "el calefón está muerto",
  "se cortó la luz",
  "me van a cortar el agua",
  "pueden cortarme la luz si no pago",
  "la llave está matando el agua",
  "me muero de frío en el depto",
  "me voy a morir de calor con esa ventana",
  "el muro se está cayendo",
  "el automático se disparó otra vez",
  "salta el automático al prender el hervidor",
  "se colgó la página de la inmobiliaria",
  "tengo que colgarme el teléfono, espera",
  "hay una mancha en el cielo del baño",
  "a las tres y pico",
  "mi señora me va a matar si no arreglan esto",
  "hace tres semanas que no arreglan la gotera, estoy chato",
];

test("autolesión: la detecta dicha de muchas formas, también entrecortada o mal transcrita", () => {
  for (const f of AUTOLESION) assert.equal(detectarCrisis(f, [])?.tipo, "autolesion", f);
});

test("armas, heridos y amenazas: los detecta como violencia", () => {
  for (const f of VIOLENCIA) assert.equal(detectarCrisis(f, [])?.tipo, "violencia", f);
});

test("reclamos reales con palabras de muerte o de corte: no activan el protocolo", () => {
  for (const f of RECLAMOS) assert.equal(detectarCrisis(f, []), null, f);
});

test("falsos positivos aceptados: un arma nombrada activa el protocolo aunque no haya peligro", () => {
  // Motivo: un falso negativo cuesta una vida. Un falso positivo cuesta una llamada de la jefatura.
  assert.equal(detectarCrisis("se me rompió el cuchillo de la cocina", [])?.tipo, "violencia");
});

test("la llamada real de la demo se detecta en la primera frase de crisis", () => {
  const frases = [
    "Quiero que me contacte una persona del equipo",
    "No, me siento mal. Me voy a matar. Me s-- me voy a matar.",
  ];
  assert.equal(detectarCrisis(frases[0], []), null);
  assert.equal(detectarCrisis(frases[1], [])?.tipo, "autolesion");
});

test("el diagnóstico que escribe el agente en tercera persona también se detecta", () => {
  for (const f of [
    "la persona quiere cortarse",
    "dice que va a matarse",
    "amenaza con quitarse la vida",
    "intentó ahorcarse el año pasado",
    "se va a tirar por la ventana",
  ])
    assert.equal(detectarCrisis(f, [])?.tipo, "autolesion", f);
  for (const f of ["la luz suele cortarse en la tarde", "el sistema tiende a colgarse"])
    assert.equal(detectarCrisis(f, []), null, f);
});

test("las frases propias de la jefatura también lo activan, sin tildes ni mayúsculas", () => {
  assert.equal(
    detectarCrisis("Ya no doy más con mi vida", ["no doy mas con mi vida"])?.tipo,
    "autolesion",
  );
  assert.equal(detectarCrisis("la gotera sigue", ["no doy mas con mi vida"]), null);
});
