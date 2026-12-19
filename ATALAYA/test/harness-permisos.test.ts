// El harness del agente: cada acción de la tabla de permisos (Gobernanza) se revisa en el
// servidor. Una casilla apagada en la tabla apaga la acción, sin deploy.

import { test } from "node:test";
import assert from "node:assert/strict";
import { EJEMPLOS_CSV } from "../src/datos/importacion.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Solicitudes } from "../src/dominio/constructora.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import {
  type Accion,
  type ActorGobernanza,
  ErrorDePermiso,
  fijarPermisos,
  PERMISOS,
} from "../src/dominio/gobernanza.ts";
import { Importaciones } from "../src/dominio/importacion.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { aTexto } from "../src/dominio/texto.ts";
import {
  ejecutarTool,
  iniciarConfirmacion,
  registrarRespuestaTecnico,
} from "../src/dominio/tools.ts";
import { aprobarCampana } from "../src/transporte/proactivo.ts";
import { CATALOGO_BASE as CATALOGO, almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

/** La tabla de fábrica sin `actor` en `accion`, como si la jefatura apagara esa casilla. */
function sin(accion: Accion, actor: ActorGobernanza) {
  const regla = PERMISOS[accion];
  return {
    ...PERMISOS,
    [accion]: { ...regla, actores: regla.actores.filter((a: string) => a !== actor) },
  };
}

test("sin registrar_caso, el agente no registra y ofrece que llame una persona", async () => {
  fijarPermisos(sin("registrar_caso", "agente"));
  try {
    const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
    const r = await ejecutarTool("/tools/registrar-reclamo", agenda, {}, AHORA);
    assert.equal(r.ok, false);
    assert.match(aTexto(r.para_decir), /jefatura no habilitó/);
    assert.equal((await agenda.estado(AHORA)).reclamos.length, 0);
  } finally {
    fijarPermisos(PERMISOS);
  }
});

test("sin coordinar_visita, el agente no busca horas ni llama al técnico", async () => {
  fijarPermisos(sin("coordinar_visita", "agente"));
  try {
    const almacen = almacenEnMemoria();
    const agenda = new Agenda(almacen, CATALOGO);
    const buscar = await ejecutarTool("/tools/buscar-disponibilidad", agenda, {}, AHORA);
    assert.equal(buscar.ok, false);
    assert.match(aTexto(buscar.para_decir), /coordinar visita/);
    const llamar = await iniciarConfirmacion(
      agenda,
      new Consultas(almacen, CATALOGO),
      {},
      AHORA,
      "Javi",
    );
    assert.equal(llamar.ok, false);
  } finally {
    fijarPermisos(PERMISOS);
  }
});

test("con la tabla de fábrica, la tool del manual no depende de la tabla", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const r = await ejecutarTool("/tools/consultar-manual", agenda, { pregunta: "" }, AHORA);
  assert.doesNotMatch(aTexto(r.para_decir), /jefatura no habilitó/);
});

test("sin responder_hora, el «sí, puedo» del técnico no cuenta", async () => {
  fijarPermisos(sin("responder_hora", "tecnico"));
  try {
    const consultas = new Consultas(almacenEnMemoria(), CATALOGO);
    await assert.rejects(consultas.responder("C-1", "puedo", AHORA), ErrorDePermiso);
    // Contestar el teléfono no es responder la hora: no pasa por la tabla.
    assert.equal(await consultas.responder("C-1", "contestar", AHORA), null);
    const r = await registrarRespuestaTecnico(
      consultas,
      { consulta_id: "C-1", puede: true },
      AHORA,
    );
    assert.equal(r.ok, false);
  } finally {
    fijarPermisos(PERMISOS);
  }
});

test("aprobar la campaña tras la lluvia exige aprobar_campana", async () => {
  const almacen = almacenEnMemoria();
  const { tarea } = await new Tareas(almacen).programar(
    {
      clave: "lluvia:Edificio Mirador Ñuñoa:2026-12-18",
      tipo: "seguimiento",
      datos: {},
      responsable: "ejecutivo",
      siguiente_paso: "Aprobar seguimiento tras la lluvia",
      vence: AHORA,
    },
    AHORA,
  );
  await assert.rejects(
    aprobarCampana(almacen, "ejecutivo", { id: tarea.id, motivo: "x" }, AHORA),
    ErrorDePermiso,
  );
  await assert.rejects(aprobarCampana(almacen, "jefatura", { id: tarea.id }, AHORA), /motivo/);
  await aprobarCampana(almacen, "jefatura", { id: tarea.id, motivo: "Lluvia fuerte" }, AHORA);
  const hecha = (await new Tareas(almacen).lista()).find((t) => t.id === tarea.id);
  assert.equal(hecha?.estado, "hecha");
  assert.match(
    hecha.historial.at(-1)?.detalle ?? "",
    /aprobada por Jefatura de postventa: Lluvia fuerte/,
  );
});

test("cargar turnos exige asignar_turnos además de importar_datos", async () => {
  const imp = new Importaciones(almacenEnMemoria());
  await assert.rejects(
    imp.importar("ejecutivo", { tipo: "turnos", csv: EJEMPLOS_CSV.turnos }, AHORA),
    /no puede asignar turnos/,
  );
});

test("completar antecedentes exige confirmar_antecedentes", async () => {
  const solicitudes = new Solicitudes(almacenEnMemoria());
  await assert.rejects(
    solicitudes.completarAntecedentes("tecnico", { id: "S-1", antecedente: "Foto" }, AHORA),
    /no puede confirmar antecedentes/,
  );
});
