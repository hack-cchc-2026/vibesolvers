// El dominio no conoce a nadie del demo: funciona igual con otro equipo y otros proyectos.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Agenda, ocupadoDeAntes } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { buscarProyecto } from "../src/dominio/proyectos.ts";
import { ejecutarTool, iniciarConfirmacion } from "../src/dominio/tools.ts";
import { aTexto } from "../src/dominio/texto.ts";
import type { Catalogo } from "../src/dominio/tipos.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

const OTRO: Catalogo = {
  equipo: [
    {
      id: "ana",
      nombre: "Ana Soto",
      cargo: "técnica de todo",
      especialidades: ["electrico"],
      dias: [1, 2, 3, 4, 5],
      color: "#000000",
    },
  ],
  proyectos: ["Torre Norte", "Torre Sur", "Parque Alameda"],
  direcciones: { "Parque Alameda": "Alameda 100" },
};

test("buscarProyecto usa los proyectos que recibe y no adivina si calza con dos", () => {
  assert.equal(buscarProyecto("parque alamda", OTRO.proyectos), "Parque Alameda");
  assert.equal(buscarProyecto("la torre norte", OTRO.proyectos), "Torre Norte");
  // «torre» es genérica: sin «norte» o «sur» no alcanza.
  assert.equal(buscarProyecto("la torre", OTRO.proyectos), null);
  assert.equal(buscarProyecto("norte o sur", OTRO.proyectos), null);
  assert.equal(buscarProyecto("Edificio Mirador Ñuñoa", OTRO.proyectos), null);
});

test("la agenda registra, ofrece y llama con el equipo y los proyectos del catálogo", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, OTRO);
  const consultas = new Consultas(almacen, OTRO);
  const reclamo = {
    nombre_cliente: "Luis",
    proyecto: "parque alameda",
    unidad: "casa 7",
    categoria: "humedad",
    descripcion: "Mancha en el techo",
    urgencia: "media",
    datos_confirmados: true,
  };

  const mal = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...reclamo, proyecto: "Mirador Ñuñoa" },
    AHORA,
  );
  assert.equal(mal.ok, false);
  assert.match(aTexto(mal.error), /Torre Norte; Torre Sur; Parque Alameda/);

  const ok = await ejecutarTool("/tools/registrar-reclamo", agenda, reclamo, AHORA);
  assert.equal(ok.proyecto, "Parque Alameda");

  // Nadie tiene humedad: va el equipo entero, que aquí es Ana (no trabaja sábado).
  const { opciones } = await agenda.disponibilidad("1001", "", AHORA);
  assert.ok(opciones.length > 0);
  assert.ok(opciones.every((o) => o.tecnico_id === "ana"));
  assert.match(opciones[0]?.cuando ?? "", /^el lunes 21 de diciembre/);

  const [opcion] = opciones;
  assert.ok(opcion);
  const r = await iniciarConfirmacion(
    agenda,
    consultas,
    { reclamo_id: "1001", tecnico_id: "ana", inicio: opcion.inicio, confirmado_por_cliente: true },
    AHORA,
    "Rosa",
  );
  assert.ok(r.ok);
  assert.match(r.consulta.pregunta, /^Hola Ana, te habla Rosa, de postventa\./);
  assert.match(r.consulta.detalle, /Dirección: Alameda 100/);

  const estado = await agenda.estado(AHORA);
  assert.deepEqual(
    estado.equipo.map((t) => t.id),
    ["ana"],
  );
});

test("las horas ocupadas de antes son fijas y dejan libre más de la mitad", () => {
  assert.equal(ocupadoDeAntes("jorge", 2026, 12, 21, 9), ocupadoDeAntes("jorge", 2026, 12, 21, 9));
  let ocupadas = 0;
  let total = 0;
  for (let dia = 1; dia <= 28; dia++) {
    for (const hora of [9, 11, 14, 16]) {
      total++;
      if (ocupadoDeAntes("ana", 2027, 2, dia, hora)) ocupadas++;
    }
  }
  assert.ok(ocupadas > 0 && ocupadas < total / 2, `${ocupadas} de ${total}`);
});
