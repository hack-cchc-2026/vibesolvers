// La defensa contra loops: avisa hasta el máximo de /gobernanza y después corta.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTROL_INICIAL,
  revisarFrase,
  revisarSilencio,
  type EstadoControl,
} from "../src/dominio/control-llamada.ts";
import type { Mensaje } from "../src/dominio/llamada.ts";

const T = "2026-12-19T22:00:00.000Z";
const cliente = (texto: string): Mensaje => ({ fuente: "user", texto, t: T });
const agente = (texto: string): Mensaje => ({ fuente: "ai", texto, t: T });

/** Pasa las frases una a una, como llegan, y devuelve cada acción. */
function correr(frases: Mensaje[], max = 3): string[] {
  let estado: EstadoControl = CONTROL_INICIAL;
  const acciones: string[] = [];
  frases.forEach((m, i) => {
    const r = revisarFrase(m, frases.slice(0, i), estado, max);
    estado = r.estado;
    acciones.push(r.decision.accion);
  });
  return acciones;
}

test("un reclamo normal no recibe avisos", () => {
  const acciones = correr([
    agente("Hola, te habla Javi, de postventa. Cuéntame, ¿qué pasó?"),
    cliente("Se me está cayendo agua del techo del baño cerca del enchufe"),
    agente("Uy, eso es urgente. ¿En qué edificio vives y cuál es tu depto?"),
    cliente("En el Edificio Parque Providencia, depto 302"),
    cliente("sí"),
    cliente("sí"),
  ]);
  assert.deepEqual(new Set(acciones), new Set(["seguir"]));
});

test("la misma frase una y otra vez: desde la tercera avisa 3 veces y después corta", () => {
  const loop = "quiero que me digas por qué nadie me contesta el teléfono";
  const acciones = correr([
    cliente(loop),
    cliente(loop),
    cliente(loop),
    cliente(loop),
    cliente(loop),
    cliente(loop),
  ]);
  assert.deepEqual(acciones, ["seguir", "seguir", "advertir", "advertir", "advertir", "cortar"]);
});

test("frases largas seguidas sin nada de postventa cuentan como fuera de tema", () => {
  let estado: EstadoControl = CONTROL_INICIAL;
  const frases = [
    cliente("hola, buenas tardes"),
    cliente("tengo un problema con la ducha del baño"),
    cliente("es en el depto 302"),
    cliente("oye y tú crees que va a ganar el colo colo este fin de semana"),
    cliente("a mí me gusta mucho más el fútbol argentino que el chileno"),
    cliente("y cuál es tu comida favorita de todas las que existen"),
  ];
  let ultima = "";
  frases.forEach((m, i) => {
    const r = revisarFrase(m, frases.slice(0, i), estado, 3);
    estado = r.estado;
    ultima = r.decision.accion === "advertir" ? r.decision.motivo : r.decision.accion;
  });
  assert.equal(ultima, "fuera_de_tema");
  assert.equal(estado.avisos, 1);
});

test("el aviso dice cuántos van y el máximo configurable cambia cuándo se corta", () => {
  const loop = "no me gusta eso no me gusta eso no me gusta eso";
  const r = revisarFrase(cliente(loop), [cliente(loop), cliente(loop)], CONTROL_INICIAL, 1);
  assert.ok(r.decision.accion === "advertir");
  assert.match(r.decision.decir, /aviso 1 de 1/);
  const corte = revisarFrase(cliente(loop), [cliente(loop), cliente(loop)], r.estado, 1);
  assert.equal(corte.decision.accion, "cortar");
});

test("silencio: avisa dos veces y al tercero corta; si la persona habla, vuelve a cero", () => {
  let estado: EstadoControl = CONTROL_INICIAL;
  const acciones: string[] = [];
  for (let i = 0; i < 3; i++) {
    const r = revisarSilencio(estado, 2);
    estado = r.estado;
    acciones.push(r.decision.accion);
  }
  assert.deepEqual(acciones, ["advertir", "advertir", "cortar"]);
  // Dos silencios, la persona habla, y otros dos silencios: no corta.
  estado = CONTROL_INICIAL;
  estado = revisarSilencio(revisarSilencio(estado, 2).estado, 2).estado;
  estado = revisarFrase(cliente("sí, aquí estoy, se me llueve el baño"), [], estado, 2).estado;
  const otra = revisarSilencio(revisarSilencio(estado, 2).estado, 2);
  assert.equal(otra.decision.accion, "advertir");
  assert.equal(otra.decision.motivo, "silencio");
});
