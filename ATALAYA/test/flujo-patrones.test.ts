// La memoria de patrones en el flujo: el reclamo que cae en un foco del edificio hace que el
// agente avise con cuidado al cliente (sin datos de otros) y que la ficha del técnico lleve el
// antecedente con qué revisar y qué llevar. Sin patrones, nada cambia.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { HISTORIAL } from "../src/datos/historial.ts";
import { CONFIG_PATRONES } from "../src/datos/patrones.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { armarPatrones } from "../src/dominio/patrones.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { ejecutarTool, iniciarConfirmacion } from "../src/dominio/tools.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const PATRONES = armarPatrones(HISTORIAL, CONFIG_PATRONES, AHORA);

async function registrar(conPatrones: boolean, datos: Record<string, unknown> = {}) {
  const almacen = almacenEnMemoria();
  const catalogo = conPatrones ? { ...CATALOGO, patrones: PATRONES } : CATALOGO;
  const agenda = new Agenda(almacen, catalogo);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...RECLAMO_PRUEBA, datos_confirmados: true, ...datos },
    AHORA,
  );
  assert.equal(r.ok, true, aTexto(r.error));
  return { agenda, consultas: new Consultas(almacen, catalogo), r };
}

test("reclamo en un foco: el agente avisa que hay casos parecidos, sin datos de otros clientes", async () => {
  const { r } = await registrar(true);
  const decir = aTexto(r.para_decir);
  assert.match(decir, /otros casos parecidos en el edificio y los estamos revisando en conjunto/);
  // Ni cuántos, ni qué pisos o deptos: la frase del aviso no trae números.
  const aviso = /Tenemos otros casos[^.]*\./.exec(decir)?.[0] ?? "";
  assert.ok(aviso);
  assert.doesNotMatch(aviso, /\d|piso|vertical|depto/);
  // La regla que se usó va en la respuesta para que la traza la anote.
  assert.deepEqual(r.patron, {
    id: "patron_foco",
    texto: "≥ 4 casos del mismo rubro en ≤ 5 pisos seguidos en 45 días",
  });
  // Sin memoria de patrones, nada de eso.
  const sin = await registrar(false);
  assert.doesNotMatch(aTexto(sin.r.para_decir), /casos parecidos/);
  assert.equal(sin.r.patron, undefined);
  // Lejos del foco (piso 3) tampoco.
  const lejos = await registrar(true, { unidad: "depto 302" });
  assert.doesNotMatch(aTexto(lejos.r.para_decir), /casos parecidos/);
});

test("la ficha y la llamada al técnico llevan el antecedente del edificio en una frase", async () => {
  const { agenda, consultas, r } = await registrar(true);
  const { opciones } = await agenda.disponibilidad(r.reclamo_id, "", AHORA);
  const [opcion] = opciones;
  assert.ok(opcion);
  const inicio = await iniciarConfirmacion(
    agenda,
    consultas,
    {
      reclamo_id: r.reclamo_id,
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
    "Javi",
  );
  assert.ok(inicio.ok);
  const { consulta } = inicio;
  assert.equal(consulta.antecedente?.regla.id, "patron_foco");
  const linea = consulta.detalle.split("\n").find((l) => l.startsWith("Antecedente"));
  assert.equal(
    linea,
    "Antecedente del edificio: 5 casos de agua y humedad en los pisos 8 a 11 en los últimos 28 días, en la misma vertical (posible causa común): " +
      "revisa el shaft sanitario y la montante de la vertical y lleva cámara de inspección, medidor de humedad y llaves para abrir el shaft.",
  );

  // Sin patrones la ficha no dice nada de eso.
  const sin = await registrar(false);
  const otra = await sin.agenda.disponibilidad(sin.r.reclamo_id, "", AHORA);
  const [o] = otra.opciones;
  assert.ok(o);
  const r2 = await iniciarConfirmacion(
    sin.agenda,
    sin.consultas,
    {
      reclamo_id: sin.r.reclamo_id,
      tecnico_id: o.tecnico_id,
      inicio: o.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
    "Javi",
  );
  assert.ok(r2.ok);
  assert.equal(r2.consulta.antecedente, null);
  assert.doesNotMatch(r2.consulta.detalle, /Antecedente/);
});
