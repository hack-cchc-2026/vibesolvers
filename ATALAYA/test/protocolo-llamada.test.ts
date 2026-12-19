// El protocolo de crisis en la llamada: una sola alerta por llamada, una despedida que no promete
// lo que no pasó, reintentos sin doble conteo y la crisis que se sabe después, por la transcripción.

import { test } from "node:test";
import assert from "node:assert/strict";
import { almacenEnMemoria } from "./apoyo.ts";
import { PRECIOS_POR_DEFECTO } from "../src/dominio/costos.ts";
import { Gobernanza, type Pausa } from "../src/dominio/gobernanza.ts";
import { LlamadaEnVivo, type Llamada } from "../src/dominio/llamada.ts";
import type { PostLlamada } from "../src/dominio/postllamada.ts";
import { fijarProtocolos, PROTOCOLOS_INICIALES } from "../src/dominio/protocolos.ts";
import { decidirSalida, SalidaControlada } from "../src/dominio/salida.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { Trazador } from "../src/dominio/trazador.ts";
import { ProtocoloLlamada } from "../src/transporte/protocolo-llamada.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

function armar(salidaFalla = false) {
  fijarProtocolos(PROTOCOLOS_INICIALES);
  const almacen = almacenEnMemoria();
  const trazador = new Trazador(almacen, PRECIOS_POR_DEFECTO);
  const salida = new SalidaControlada(almacen, new Gobernanza(almacen));
  if (salidaFalla) salida.enviarCon = () => Promise.reject(new Error("bandeja caída"));
  const vivo = new LlamadaEnVivo(almacen);
  const protocolo = new ProtocoloLlamada({
    almacen,
    trazador: () => trazador,
    salida: () => salida,
    llamada: () => vivo,
  });
  const crisis = async () =>
    (await new Tareas(almacen).lista()).filter((t) => t.tipo === "crisis").length;
  return { almacen, trazador, salida, vivo, protocolo, crisis };
}

let n = 0;
async function frase(vivo: LlamadaEnVivo, id: string, texto: string, mismoN = false) {
  if (!mismoN) n++;
  const r = await vivo.evento({ llamada_id: id, tipo: "mensaje", fuente: "user", texto, n }, AHORA);
  assert.ok(r.ok);
  return r;
}

async function llamada(vivo: LlamadaEnVivo, id: string): Promise<void> {
  await vivo.evento({ llamada_id: id, tipo: "inicio" }, AHORA);
}

async function actual(vivo: LlamadaEnVivo, id: string): Promise<Llamada> {
  const l = await vivo.deId(id);
  assert.ok(l);
  return l;
}

test("el servidor y el agente detectan la misma crisis: una sola alerta y una sola tarea", async () => {
  const { salida, vivo, protocolo, trazador, crisis } = armar();
  await llamada(vivo, "uuid-1");
  // /llamada avisa el id que ElevenLabs le dio a la conversación.
  await trazador.llamada(
    { llamada_id: "uuid-1", tipo: "conversacion", conversacion_id: "conv_el_1" },
    AHORA,
  );
  const r = await frase(vivo, "uuid-1", "me voy a matar");
  assert.equal((await protocolo.revisar(r.llamada, AHORA))?.accion, "crisis");
  await protocolo.alertaDelAgente(
    { tipo: "autolesion", frase: "me voy a matar", conversation_id: "conv_el_1" },
    AHORA,
  );
  assert.equal((await salida.lista()).length, 1);
  assert.equal(await crisis(), 1);
});

test("el agente sin id de conversación que reintenta no repite la alerta", async () => {
  const { salida, protocolo } = armar();
  await protocolo.alertaDelAgente({ tipo: "autolesion", frase: "me quiero morir" }, AHORA);
  await protocolo.alertaDelAgente(
    { tipo: "autolesion", frase: "me quiero morir" },
    new Date(AHORA.getTime() + 1000),
  );
  assert.equal((await salida.lista()).length, 1);
});

test("si la alerta no sale, la tarea queda y el agente no promete que llaman de inmediato", async () => {
  const { vivo, protocolo, crisis } = armar(true);
  await llamada(vivo, "uuid-2");
  const r = await frase(vivo, "uuid-2", "me voy a matar");
  const a = await protocolo.revisar(r.llamada, AHORA);
  assert.ok(a?.accion === "crisis");
  assert.doesNotMatch(a.decir, /de inmediato/);
  assert.match(a.decir, /cuatro uno cuatro uno/);
  assert.equal(await crisis(), 1);
});

test("con la alerta en la bandeja, el agente dice que avisó", async () => {
  const { vivo, protocolo } = armar();
  await llamada(vivo, "uuid-3");
  const a = await protocolo.revisar((await frase(vivo, "uuid-3", "me voy a matar")).llamada, AHORA);
  assert.ok(a?.accion === "crisis");
  assert.match(a.decir, /te van a llamar de inmediato/);
});

test("el reintento de una frase recibe la misma orden y no cuenta otro aviso", async () => {
  const { vivo, protocolo } = armar();
  await llamada(vivo, "uuid-4");
  const r = await frase(vivo, "uuid-4", "eres un bot culiao");
  const a = await protocolo.revisar(r.llamada, AHORA);
  assert.ok(a?.accion === "advertir");
  const reintento = await frase(vivo, "uuid-4", "eres un bot culiao", true);
  assert.equal(reintento.repetido, true);
  assert.deepEqual(reintento.llamada.ultimoControl, a);
  assert.equal((await actual(vivo, "uuid-4")).control?.avisos, 1);
});

test("después de un corte por loops, una frase de crisis activa igual el protocolo", async () => {
  const { salida, vivo, protocolo } = armar();
  await llamada(vivo, "uuid-5");
  for (let i = 0; i < 4; i++)
    await protocolo.revisar((await frase(vivo, "uuid-5", "eres un bot culiao")).llamada, AHORA);
  assert.ok((await actual(vivo, "uuid-5")).corte);
  const a = await protocolo.revisar((await frase(vivo, "uuid-5", "me voy a matar")).llamada, AHORA);
  assert.equal(a?.accion, "crisis");
  assert.equal((await salida.lista()).length, 1);
});

test("la crisis que detecta el agente marca la llamada: la defensa contra loops ya no la corta", async () => {
  const { vivo, protocolo, trazador } = armar();
  await llamada(vivo, "uuid-6");
  await trazador.llamada(
    { llamada_id: "uuid-6", tipo: "conversacion", conversacion_id: "conv_el_6" },
    AHORA,
  );
  await protocolo.alertaDelAgente(
    { tipo: "autolesion", frase: "nadie me quiere", conversation_id: "conv_el_6" },
    AHORA,
  );
  assert.ok((await actual(vivo, "uuid-6")).crisis);
  for (let i = 0; i < 10; i++) {
    const a = await protocolo.revisar(
      (await frase(vivo, "uuid-6", `todos estarían mejor sin mí aquí, de verdad ${String(i)}`))
        .llamada,
      AHORA,
    );
    assert.notEqual(a?.accion, "cortar");
  }
});

const postLlamada = (id: string, cliente: string): PostLlamada => ({
  conversacion_id: id,
  agente_id: "agente",
  duracion_s: 60,
  costo_creditos: null,
  llm: null,
  resumen: "",
  exito: null,
  turnos: [
    { rol: "agente", texto: "Hola, ¿qué pasó?" },
    { rol: "cliente", texto: cliente },
  ],
  reclamos: [],
  consultas: [],
  termino: { razon: "", estado: "done", error: null, resultado_llamada: null, end_call: false },
  telefono: null,
});

test("una llamada del teléfono con crisis que el agente no alertó: la alerta sale al llegar la transcripción", async () => {
  const { salida, protocolo, crisis } = armar();
  const texto = await protocolo.revisarTranscripcion(
    postLlamada("conv_tel_1", "ya no aguanto más, me voy a matar"),
    AHORA,
  );
  assert.match(texto ?? "", /^autolesion/);
  assert.equal((await salida.lista()).length, 1);
  assert.equal(await crisis(), 1);
  // Si el agente ya la había alertado, la transcripción no repite la alerta.
  await protocolo.revisarTranscripcion(postLlamada("conv_tel_1", "me voy a matar"), AHORA);
  assert.equal((await salida.lista()).length, 1);
});

test("una alerta de crisis interna sale también con pausa global y en modo observación", () => {
  const pausa: Pausa = {
    alcance: "global",
    id: "",
    autor: "jefatura",
    motivo: "mantención",
    desde: AHORA.toISOString(),
  };
  const g = { pausas: [pausa], edificios_piloto: [], telefonia_verificada: true };
  const critica = { urgente: true, interno: true };
  for (const modo of ["observacion", "produccion"] as const) {
    const d = decidirSalida({ ...g, modo }, critica);
    assert.ok(!("estado" in d) || !["detenido_pausa", "bloqueado_observacion"].includes(d.estado));
  }
  // Una salida que no es crítica sigue detenida por la pausa.
  const comun = decidirSalida({ ...g, modo: "produccion" }, {});
  assert.ok("estado" in comun && comun.estado === "detenido_pausa");
});

test("una llamada sin señal del navegador en 3 minutos se ve terminada", async () => {
  const { vivo } = armar();
  await llamada(vivo, "uuid-7");
  await frase(vivo, "uuid-7", "hola, tengo una gotera");
  const enUnMinuto = await vivo.todas(new Date(AHORA.getTime() + 60_000));
  assert.equal(enUnMinuto.find((l) => l.id === "uuid-7")?.estado, "en_curso");
  const enCuatro = await vivo.todas(new Date(AHORA.getTime() + 4 * 60_000));
  const l = enCuatro.find((x) => x.id === "uuid-7");
  assert.equal(l?.estado, "terminada");
  assert.equal(l.corte, "sin señal del navegador");
});

test("el silencio en /llamada pasa por la defensa: dos avisos y al tercero corta", async () => {
  const { vivo, protocolo } = armar();
  await llamada(vivo, "uuid-8");
  await frase(vivo, "uuid-8", "hola");
  const acciones: (string | undefined)[] = [];
  for (let i = 0; i < 3; i++) {
    const r = await vivo.evento({ llamada_id: "uuid-8", tipo: "silencio" }, AHORA);
    assert.ok(r.ok);
    acciones.push((await protocolo.alEvento("silencio", r.llamada, AHORA))?.accion);
  }
  assert.deepEqual(acciones, ["advertir", "advertir", "cortar"]);
  assert.equal((await actual(vivo, "uuid-8")).corte, "silencio");
});
