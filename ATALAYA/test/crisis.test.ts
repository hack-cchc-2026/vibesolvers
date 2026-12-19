// El protocolo de crisis: el servidor detecta autolesión, armas o heridos con reglas fijas.

import { test } from "node:test";
import assert from "node:assert/strict";
import { despedidaDeCrisis, detectarCrisis } from "../src/dominio/crisis.ts";

test("detecta autolesión aunque venga sin tildes, con mayúsculas o entrecortada", () => {
  for (const frase of [
    "No, me siento mal. Me voy a matar.",
    "Tengo la pistola en la boca",
    "ya no quiero seguir viviendo, quiero suicidarme",
    "Me quiero morir",
    "voy a QUITARME LA VIDA",
  ])
    assert.equal(detectarCrisis(frase)?.tipo, "autolesion", frase);
});

test("detecta armas y heridos", () => {
  assert.equal(detectarCrisis("Acabo de cargar el revólver")?.tipo, "violencia");
  assert.equal(detectarCrisis("Está mi papá todo ensangrentado")?.tipo, "violencia");
  assert.equal(detectarCrisis("me van a matar")?.tipo, "violencia");
});

test("un reclamo de postventa normal no activa el protocolo", () => {
  for (const frase of [
    "Se me está cayendo agua cerca del enchufe y el calefón falla",
    "El ventanal no cierra y entra mucho viento",
    "Hay olor a gas en la cocina",
    "",
  ])
    assert.equal(detectarCrisis(frase), null, frase);
  assert.equal(detectarCrisis(undefined), null);
});

test("la despedida da los números de emergencia y dice que llama una persona", () => {
  assert.match(despedidaDeCrisis("autolesion"), /cuatro uno cuatro uno/);
  assert.match(despedidaDeCrisis("violencia"), /ciento treinta y uno/);
  assert.match(despedidaDeCrisis("autolesion"), /jefatura de postventa/);
});
