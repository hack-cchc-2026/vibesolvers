// El reclamo pasa por las reglas de garantía: la IA manda datos crudos, el Worker decide quién
// va (el subcontratista de la partida, la constructora o nadie) y lo que el agente debe decir.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, RECLAMO_PRUEBA } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import { Consultas } from "../src/dominio/consultas.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { ejecutarTool, iniciarConfirmacion } from "../src/dominio/tools.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

const BASE = {
  nombre_cliente: "Marta",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  datos_confirmados: true,
};

async function registrar(datos: Record<string, unknown>) {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, { ...BASE, ...datos }, AHORA);
  assert.equal(r.ok, true, aTexto(r.error));
  return { agenda, r };
}

test("en garantía con subcontratista: lo dice, guarda la decisión y solo ofrece a su persona", async () => {
  const { agenda, r } = await registrar({
    categoria: "gasfiteria",
    partida: "griferia_sanitarios",
    descripcion: "Gotea la llave del lavaplatos",
    urgencia: "baja", // la IA no decide: la urgencia sale de las reglas
  });
  assert.equal(r.urgencia, "alta"); // «gotea» = filtración activa
  // La decisión completa va en la respuesta: /traza la anota como «decisión de garantía».
  assert.equal(
    (r.decision as { responsable: { nombre: string } }).responsable.nombre,
    "Gasfitería Los Aromos",
  );
  assert.deepEqual(r.garantia, {
    partida: "Grifería y artefactos sanitarios",
    vigente: true,
    vence: "2028-03-10",
    responde: "Gasfitería Los Aromos",
    corresponde_visita: true,
  });
  const decir = aTexto(r.para_decir);
  assert.match(decir, /Gasfitería Los Aromos/);
  assert.match(decir, /va Rodrigo/);
  assert.match(decir, /10 de marzo de 2028/);
  // Evaluación preliminar, no una aceptación: la cobertura queda pendiente de revisión.
  assert.match(decir, /Cobertura preliminar/);
  assert.match(decir, /pendiente de revisión/);
  assert.doesNotMatch(decir, /Está en garantía/i);

  const [guardado] = (await agenda.estado(AHORA)).reclamos;
  assert.equal(guardado?.decision?.responsable.tipo, "subcontratista");
  assert.ok(guardado.decision.reglas.length);

  const { opciones } = await agenda.disponibilidad(r.reclamo_id, "", AHORA);
  assert.ok(opciones.length > 0);
  assert.ok(opciones.every((o) => o.tecnico_id === "rodrigo"));

  // No se puede mandar a otra persona del equipo.
  const otra = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    {
      reclamo_id: r.reclamo_id,
      tecnico_id: "jorge",
      inicio: opciones[0]?.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
  );
  assert.equal(otra.ok, false);
  assert.match(aTexto(otra.error), /Gasfitería Los Aromos/);
});

test("responde la constructora: va su equipo de postventa, nunca un subcontratista", async () => {
  const { agenda, r } = await registrar({
    categoria: "filtracion",
    partida: "impermeabilizacion", // el contrato del impermeabilizador ya terminó
    descripcion: "Entra agua por la terraza cuando llueve",
  });
  // Los técnicos sin empresa son el equipo propio: «el equipo de postventa», sin nombrar a la constructora.
  assert.match(aTexto(r.para_decir), /la haría el equipo de postventa/);
  assert.doesNotMatch(aTexto(r.para_decir), /Constructora Cordillera Azul/);
  const { opciones } = await agenda.disponibilidad(r.reclamo_id, "", AHORA);
  const equipo = Object.fromEntries(CATALOGO.equipo.map((t) => [t.id, t]));
  assert.ok(opciones.length > 0);
  assert.ok(
    opciones.every((o) => !equipo[o.tecnico_id]?.empresa),
    JSON.stringify(opciones),
  );
});

test("mal uso: se registra, el agente explica qué hacer y no se agenda ni se ofrece contacto", async () => {
  const { agenda, r } = await registrar({
    categoria: "humedad",
    partida: "pinturas_revestimientos",
    descripcion: "Hongos en la esquina del dormitorio",
    mal_uso: "no_ventila",
  });
  assert.equal(
    r.garantia && (r.garantia as { corresponde_visita: boolean }).corresponde_visita,
    false,
  );
  const decir = aTexto(r.para_decir);
  assert.match(decir, /podría no estar cubierto; queda registrado para revisión/);
  assert.doesNotMatch(decir, /no lo cubre/);
  assert.match(decir, /ventilando/);
  assert.match(decir, /sin juicio/);
  assert.match(decir, /No busques horario ni agendes/);

  const buscar = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    agenda,
    { reclamo_id: r.reclamo_id },
    AHORA,
  );
  assert.equal(buscar.ok, false);
  assert.match(aTexto(buscar.error), /no tiene visita en garantía/);
  const contacto = await ejecutarTool(
    "/tools/solicitar-contacto",
    agenda,
    { reclamo_id: r.reclamo_id, telefono: "+56 9 1234 5678" },
    AHORA,
  );
  assert.equal(contacto.ok, false);
});

test("mal uso como lista (arreglo) también se entiende", async () => {
  const { r } = await registrar({
    partida: "agua_desagues",
    descripcion: "Perforé una cañería al colgar un cuadro",
    mal_uso: ["intervencion_propietario"],
  });
  assert.match(aTexto(r.para_decir), /intervenida/);
});

test("fuera de plazo: dice cuándo venció y no agenda", async () => {
  const { agenda, r } = await registrar({
    proyecto: "Los Robles",
    unidad: "casa 12",
    categoria: "electrico",
    partida: "electrico",
    descripcion: "No funciona el enchufe del living",
  });
  const decir = aTexto(r.para_decir);
  assert.match(decir, /venció el 20 de agosto de 2024/);
  assert.match(decir, /No busques horario ni agendes/);
  await assert.rejects(
    agenda.disponibilidad(r.reclamo_id, "", AHORA),
    /no tiene visita en garantía/,
  );
});

test("resuelto en la llamada: no importa la garantía, no hace falta visita", async () => {
  const { r } = await registrar({
    partida: "griferia_sanitarios",
    descripcion: "La llave goteaba; la apretó y paró",
    resuelto_en_llamada: true,
  });
  assert.match(aTexto(r.para_decir), /resuelto en la llamada/);
});

test("la llamada va a la persona del subcontratista: se presenta con la empresa, la partida y la garantía", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    { ...BASE, ...RECLAMO_PRUEBA, datos_confirmados: true },
    AHORA,
  );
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
  const c = inicio.consulta;
  assert.equal(c.tecnico_id, "rodrigo");
  assert.equal(c.empresa, "Gasfitería Los Aromos");
  assert.match(
    c.pregunta,
    /^Hola Rodrigo, te habla Javi, de postventa\. Te llamo por una garantía de Gasfitería Los Aromos, de red de agua potable y desagües\. Estoy en línea con Pedro/,
  );
  assert.match(c.detalle, /Rodrigo Salas, maestro gasfíter, de Gasfitería Los Aromos/);
  assert.match(c.detalle, /5 años de garantía legal desde 2023-03-10, vigente hasta 2028-03-10/);
});

test("al equipo de la constructora no se le habla de subcontratistas", async () => {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO);
  const consultas = new Consultas(almacen, CATALOGO);
  const r = await ejecutarTool(
    "/tools/registrar-reclamo",
    agenda,
    {
      ...BASE,
      categoria: "terminaciones",
      partida: "estructura",
      descripcion: "Grieta en la losa",
    },
    AHORA,
  );
  const [opcion] = (await agenda.disponibilidad(r.reclamo_id, "", AHORA)).opciones;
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
  assert.equal(inicio.consulta.empresa, null);
  assert.doesNotMatch(inicio.consulta.pregunta, /garantía de/);
  assert.match(inicio.consulta.detalle, /del equipo de postventa/);
});

test("agendar dice de qué empresa es quien va", async () => {
  const { agenda, r } = await registrar({
    partida: "electrico",
    descripcion: "No funciona un enchufe",
  });
  const [opcion] = (await agenda.disponibilidad(r.reclamo_id, "", AHORA)).opciones;
  assert.ok(opcion);
  const v = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    {
      reclamo_id: r.reclamo_id,
      tecnico_id: opcion.tecnico_id,
      inicio: opcion.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
  );
  assert.equal(v.empresa, "Electro Quillay");
  assert.match(aTexto(v.para_decir), /Daniela Fuentes, técnica electricista de Electro Quillay/);
});
