// Los protocolos de la llamada (crisis y loops): solo la jefatura los cambia, con motivo; se
// guardan en D1 (aquí, un repositorio en memoria), quedan vigentes y en el registro.

import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { ErrorDeDatos } from "../src/dominio/agenda.ts";
import { despedidaDeCrisis, detectarCrisis } from "../src/dominio/crisis.ts";
import { ErrorDePermiso, Gobernanza } from "../src/dominio/gobernanza.ts";
import {
  cargarProtocolos,
  editarProtocolos,
  fijarProtocolos,
  PROTOCOLOS_INICIALES,
  protocolosVigentes,
  type Protocolos,
  type RepositorioProtocolos,
} from "../src/dominio/protocolos.ts";
import { paginaGobernanza } from "../src/paginas/gobernanza.ts";
import { vistaGobernanza } from "../src/transporte/operacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

/** D1 de mentira: la única fila de la tabla protocolos. */
function repoEnMemoria(): RepositorioProtocolos & { fila: Protocolos | null } {
  return {
    fila: null,
    leer() {
      return Promise.resolve(this.fila);
    },
    guardar(p: Protocolos) {
      this.fila = p;
      return Promise.resolve();
    },
  };
}

const BUENO = {
  responsable: "Director de postventa",
  destino: "+56 9 5550 3999",
  cortar: ["si"],
  frases: "me quiero ir de este mundo\nya no aguanto más",
  avisos_max: "2",
  motivo: "Protocolo aprobado por gerencia",
};

afterEach(() => {
  fijarProtocolos(null);
});

test("solo la jefatura cambia los protocolos, y siempre con motivo", async () => {
  const almacen = almacenEnMemoria();
  const g = new Gobernanza(almacen);
  const repo = repoEnMemoria();
  await assert.rejects(editarProtocolos(repo, g, "ejecutivo", BUENO, AHORA), ErrorDePermiso);
  await assert.rejects(editarProtocolos(repo, g, "agente", BUENO, AHORA), ErrorDePermiso);
  await assert.rejects(
    editarProtocolos(repo, g, "jefatura", { ...BUENO, motivo: "" }, AHORA),
    /motivo/,
  );
  assert.equal(repo.fila, null);
});

test("rechaza un destino inválido, una frase muy corta y avisos fuera de rango", async () => {
  const g = new Gobernanza(almacenEnMemoria());
  const repo = repoEnMemoria();
  const intentar = (cambio: Record<string, unknown>) =>
    editarProtocolos(repo, g, "jefatura", { ...BUENO, ...cambio }, AHORA);
  await assert.rejects(intentar({ destino: "llamar a Juan" }), ErrorDeDatos);
  await assert.rejects(intentar({ responsable: "  " }), /a quién se avisa/);
  await assert.rejects(intentar({ frases: "no\nme quiero ir" }), /muy corta/);
  // El largo se mide sin signos: «¡no!» queda en «no». Una sola palabra tampoco basta.
  await assert.rejects(intentar({ frases: "¡no!" }), /muy corta/);
  await assert.rejects(intentar({ frases: "a-b-c-d" }), /muy corta/);
  await assert.rejects(intentar({ frases: "arma" }), /muy corta/);
  // Todavía no hay proveedor de correo: un correo dejaría la alerta en la cola manual.
  await assert.rejects(intentar({ destino: "jefe@inmo.cl" }), /teléfono/);
  await assert.rejects(intentar({ avisos_max: "0" }), /de 1 a 5/);
  await assert.rejects(intentar({ avisos_max: "6" }), /de 1 a 5/);
  assert.equal(repo.fila, null);
});

test("guarda en D1, deja vigentes los protocolos y lo anota en el registro", async () => {
  const almacen = almacenEnMemoria();
  const g = new Gobernanza(almacen);
  const repo = repoEnMemoria();
  const { protocolos } = await editarProtocolos(repo, g, "jefatura", BUENO, AHORA);
  assert.deepEqual(protocolos, {
    responsable: "Director de postventa",
    destino: "+56 9 5550 3999",
    cortar: true,
    frases: ["me quiero ir de este mundo", "ya no aguanto más"],
    avisos_max: 2,
  });
  assert.deepEqual(repo.fila, protocolos);
  assert.deepEqual(protocolosVigentes(), protocolos);
  // La frase propia activa el protocolo y la despedida nombra a quien se avisa.
  assert.equal(detectarCrisis("Ya no aguanto más, de verdad")?.tipo, "autolesion");
  // Calza con palabras completas, no con pedazos de otra palabra.
  assert.equal(detectarCrisis("la alarma del edificio no para", ["tiene arma"]), null);
  assert.equal(detectarCrisis("quiero irme lejos de todo", ["lejos de todo"])?.tipo, "autolesion");
  assert.equal(detectarCrisis("está a lejos de todolandia", ["lejos de todo"]), null);
  assert.match(despedidaDeCrisis("autolesion"), /director de postventa/);
  const cambio = (await g.estado()).cambios.at(-1);
  assert.equal(cambio?.accion, "editar_protocolos");
  assert.equal(cambio.autor, "jefatura");
  assert.equal(cambio.motivo, "Protocolo aprobado por gerencia");
  assert.match(cambio.detalle, /Director de postventa/);
  assert.match(cambio.detalle, /2 avisos antes de cortar/);
  // La casilla sin marcar llega como lista vacía: no corta.
  const sinCorte = await editarProtocolos(repo, g, "jefatura", { ...BUENO, cortar: [] }, AHORA);
  assert.equal(sinCorte.protocolos.cortar, false);
  // Al despertar, AgendaDO carga lo guardado; sin fila, rigen los iniciales.
  fijarProtocolos(null);
  await cargarProtocolos(repo);
  assert.equal(protocolosVigentes().cortar, false);
  await cargarProtocolos(repoEnMemoria());
  assert.deepEqual(protocolosVigentes(), PROTOCOLOS_INICIALES);
});

test("/gobernanza muestra los protocolos vigentes, con JS válido", async () => {
  const almacen = almacenEnMemoria();
  await editarProtocolos(repoEnMemoria(), new Gobernanza(almacen), "jefatura", BUENO, AHORA);
  const html = paginaGobernanza("Altamira", await vistaGobernanza(almacen, AHORA));
  assert.ok(html.includes('id="protocolos"'));
  assert.ok(html.includes("Protocolos de la llamada"));
  assert.ok(html.includes('data-api="/api/protocolos"'));
  assert.ok(html.includes('value="Director de postventa"'));
  assert.ok(html.includes('value="+56 9 5550 3999"'));
  assert.ok(html.includes("me quiero ir de este mundo\nya no aguanto más</textarea>"));
  assert.ok(html.includes('<option value="2" selected>'));
  assert.ok(html.includes("Avisa hasta 2 veces y a la siguiente corta"));
  assert.ok(html.indexOf('id="permisos"') < html.indexOf('id="protocolos"'));
  for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
});
