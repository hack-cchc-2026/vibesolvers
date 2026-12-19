// Controles de activación: modos, pausas (también de los pendientes), permisos en el servidor y
// reglas versionadas con autor, vigencia y restauración.

import { test } from "node:test";
import assert from "node:assert/strict";
import { REGLAS_INICIALES } from "../src/datos/reglas.ts";
import type { MensajeSaliente } from "../src/dominio/documentos.ts";
import { ErrorDePermiso, exigirPermiso, Gobernanza } from "../src/dominio/gobernanza.ts";
import { Reglas } from "../src/dominio/reglas.ts";
import { decidirSalida, SalidaControlada } from "../src/dominio/salida.ts";
import { accionGobernanza } from "../src/transporte/operacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const MAS_TARDE = new Date("2026-12-18T19:00:00Z");

const MENSAJE: MensajeSaliente = {
  para: "cliente",
  canal: "sms",
  destino: "+56 9 0000 0000",
  asunto: "Visita",
  texto: "Prueba",
  adjuntos: [],
  reclamo_id: "REC-1001",
};

test("los permisos se revisan en el servidor, por actor y con motivo cuando hace falta", () => {
  assert.throws(() => exigirPermiso("agente", "cambiar_modo", "porque sí"), ErrorDePermiso);
  assert.throws(() => exigirPermiso("ejecutivo", "pausar_global", "x"), ErrorDePermiso);
  assert.throws(() => exigirPermiso("constructora", "aprobar_accion"), ErrorDePermiso);
  assert.throws(() => exigirPermiso("", "registrar_caso"), /x-actor/);
  // La jefatura puede, pero toda excepción requiere motivo.
  assert.throws(() => exigirPermiso("jefatura", "cambiar_modo", ""), /motivo/);
  assert.equal(exigirPermiso("jefatura", "cambiar_modo", "Piloto del lunes").actor, "jefatura");
  assert.equal(
    exigirPermiso("ejecutivo", "pausar_caso", "Residente pidió no llamar").motivo,
    "Residente pidió no llamar",
  );
});

test("la API responde 403 sin hacer nada si el actor no puede (aunque la llame directo)", async () => {
  const almacen = almacenEnMemoria();
  const r = await accionGobernanza(
    almacen,
    "agente",
    { accion: "cambiar_modo", modo: "piloto", motivo: "x" },
    AHORA,
  );
  assert.deepEqual(r.ok ? null : r.status, 403);
  assert.equal((await new Gobernanza(almacen).estado()).modo, "demo");
  const ok = await accionGobernanza(
    almacen,
    "jefatura",
    { accion: "cambiar_modo", modo: "observacion", motivo: "Semana de observación" },
    AHORA,
  );
  assert.equal(ok.ok, true);
  const g = await new Gobernanza(almacen).estado();
  assert.equal(g.modo, "observacion");
  assert.deepEqual(
    g.cambios.map((c) => [c.autor, c.accion, c.detalle, c.motivo]),
    [["jefatura", "cambiar_modo", "demo → observacion", "Semana de observación"]],
  );
});

test("la revalidación antes de enviar: demo a la bandeja, observación bloquea, piloto con límites", () => {
  const base = {
    modo: "demo" as const,
    pausas: [],
    edificios_piloto: [],
    telefonia_verificada: false,
  };
  assert.equal(decidirSalida(base, {}).estado, "enviado_demo");
  assert.equal(decidirSalida({ ...base, modo: "observacion" }, {}).estado, "bloqueado_observacion");
  const piloto = { ...base, modo: "piloto" as const, edificios_piloto: ["Edificio A"] };
  assert.equal(decidirSalida(piloto, { proyecto: "Edificio B" }).estado, "fuera_de_piloto");
  // Sin edificio no se sabe si está en el piloto: no sale.
  assert.equal(decidirSalida(piloto, { caso: "REC-1001" }).estado, "fuera_de_piloto");
  assert.equal(decidirSalida({ ...piloto, modo: "produccion" }, {}).estado, "cola_manual");
  // Sin telefonía verificada, la propuesta va a gestión manual y queda como no enviada.
  const manual = decidirSalida(piloto, { proyecto: "Edificio A" });
  assert.equal(manual.estado, "cola_manual");
  assert.match(manual.motivo, /no enviado/);
  // La pausa del caso manda sobre todo lo demás, también sobre una alerta urgente.
  const pausa = {
    alcance: "caso" as const,
    id: "INC-1",
    autor: "jefatura" as const,
    motivo: "Revisión",
    desde: "",
  };
  assert.equal(
    decidirSalida({ ...base, pausas: [pausa] }, { caso: "INC-1", urgente: true }).estado,
    "detenido_pausa",
  );
  assert.equal(
    decidirSalida({ ...base, pausas: [pausa] }, { caso: "INC-2" }).estado,
    "enviado_demo",
  );
});

test("pausa con cola activa: los pendientes no salen hasta que la jefatura reanuda", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  const salida = new SalidaControlada(almacen, gobernanza);
  await salida.programar(MENSAJE, { caso: "REC-1001" }, MAS_TARDE, AHORA);
  await salida.programar(
    { ...MENSAJE, reclamo_id: "REC-1002" },
    { caso: "REC-1002" },
    MAS_TARDE,
    AHORA,
  );
  await gobernanza.pausar("jefatura", { alcance: "global", motivo: "Corte de telefonía" }, AHORA);
  // Un ejecutivo no puede reanudar lo que pausó la jefatura.
  await assert.rejects(
    gobernanza.reanudar("ejecutivo", { alcance: "global", motivo: "x" }, AHORA),
    ErrorDePermiso,
  );

  assert.deepEqual(await salida.procesarPendientes(MAS_TARDE), []);
  const retenidos = await salida.lista();
  assert.deepEqual(
    retenidos.map((m) => m.estado),
    ["pendiente", "pendiente"],
  );
  assert.match(retenidos[0]?.motivo ?? "", /Retenido: Pausa global/);
  // Un envío inmediato durante la pausa tampoco sale.
  const ahora = await salida.enviarCon(MENSAJE, { caso: "REC-1003" }, MAS_TARDE);
  assert.equal(ahora.estado, "detenido_pausa");
  assert.equal(ahora.via, "ninguna");

  await gobernanza.reanudar(
    "jefatura",
    { alcance: "global", motivo: "Volvió la telefonía" },
    MAS_TARDE,
  );
  const salieron = await salida.procesarPendientes(MAS_TARDE);
  assert.deepEqual(
    salieron.map((m) => [m.caso, m.estado]),
    [
      ["REC-1001", "enviado_demo"],
      ["REC-1002", "enviado_demo"],
    ],
  );
});

test("pausar un caso detiene solo ese caso", async () => {
  const almacen = almacenEnMemoria();
  const gobernanza = new Gobernanza(almacen);
  const salida = new SalidaControlada(almacen, gobernanza);
  await gobernanza.pausar(
    "ejecutivo",
    { alcance: "caso", id: "REC-1001", motivo: "Pidió no ser contactado" },
    AHORA,
  );
  assert.equal(
    (await salida.enviarCon(MENSAJE, { caso: "REC-1001" }, AHORA)).estado,
    "detenido_pausa",
  );
  assert.equal(
    (await salida.enviarCon(MENSAJE, { caso: "REC-1002" }, AHORA)).estado,
    "enviado_demo",
  );
});

test("las reglas se publican con autor y vigencia, y la anterior se recupera sin borrar nada", async () => {
  const reglas = new Reglas(almacenEnMemoria(), REGLAS_INICIALES);
  const id = "contacto_preventivo_conexion";
  assert.equal((await reglas.vigente(id, AHORA)).version, 1);
  await assert.rejects(
    reglas.publicar("ejecutivo", { id, parametros: { reintentos_max: 5 }, motivo: "x" }, AHORA),
    ErrorDePermiso,
  );
  await assert.rejects(
    reglas.publicar("jefatura", { id, parametros: { inventado: 1 }, motivo: "x" }, AHORA),
    /no tiene el parámetro/,
  );

  const v2 = await reglas.publicar(
    "jefatura",
    { id, parametros: { reintentos_max: "3" }, motivo: "Acuerdo con administración" },
    AHORA,
  );
  assert.equal(v2.version, 2);
  assert.equal(v2.autor, "jefatura");
  assert.equal(await reglas.parametro(id, "reintentos_max", AHORA, 0), 3);

  // Una versión con vigencia futura no manda todavía.
  await reglas.publicar(
    "jefatura",
    {
      id,
      parametros: { reintentos_max: 9 },
      motivo: "Desde enero",
      vigente_desde: "2027-01-01T00:00:00Z",
    },
    AHORA,
  );
  assert.equal((await reglas.vigente(id, AHORA)).version, 2);

  const v4 = await reglas.restaurar(
    "jefatura",
    { id, version: 1, motivo: "Volver al valor inicial" },
    MAS_TARDE,
  );
  assert.equal(v4.version, 4);
  assert.equal(v4.restaura, 1);
  assert.equal(await reglas.parametro(id, "reintentos_max", MAS_TARDE, 0), 2);
  const historial = (await reglas.lista(MAS_TARDE)).find((r) => r.vigente.id === id);
  assert.deepEqual(
    historial?.versiones.map((v) => v.version),
    [1, 2, 3, 4],
  );
});

test("cada regla inicial trae todos los campos que exige la gobernanza", () => {
  for (const r of REGLAS_INICIALES)
    for (const campo of [
      "disparador",
      "datos_minimos",
      "exclusiones",
      "accion",
      "aprobador",
      "responsable",
      "plazo_interno",
      "alternativa",
      "cierre",
    ] as const)
      assert.ok(r[campo].length > 3, `${r.id}: falta ${campo}`);
});
