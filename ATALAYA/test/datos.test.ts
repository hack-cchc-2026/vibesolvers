// Los datos del demo tienen que calzar entre sí: el guion de /llamada?prueba, el reclamo que
// registra, la visita que pide y el equipo que la atiende.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATALOGO,
  EQUIPO,
  GUION,
  PROYECTOS,
  PROYECTOS_EN_TEXTO,
  RECLAMO_PRUEBA,
  VISITA_DEL_GUION,
} from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import {
  contenidoDeSolicitud,
  motivoSinAutorizacion,
  Solicitudes,
} from "../src/dominio/constructora.ts";
import { primerNombre } from "../src/dominio/consultas.ts";
import { horaTrasAceptar } from "../src/dominio/coordinacion.ts";
import { filtrar } from "../src/dominio/filtro.ts";
import { buscarProyecto } from "../src/dominio/proyectos.ts";
import { partesLocales } from "../src/dominio/tiempo.ts";
import { ejecutarTool } from "../src/dominio/tools.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

test("el equipo y los proyectos del demo están completos", () => {
  assert.equal(new Set(EQUIPO.map((t) => t.id)).size, EQUIPO.length);
  for (const t of EQUIPO) {
    assert.match(t.color, /^#[0-9a-f]{6}$/);
    assert.ok(t.dias.length > 0 && t.dias.every((d) => d >= 1 && d <= 6), t.id);
    assert.ok(t.especialidades.length > 0, t.id);
  }
  for (const p of PROYECTOS) {
    assert.ok(CATALOGO.direcciones[p], `falta la dirección de ${p}`);
    assert.equal(buscarProyecto(p, PROYECTOS), p);
  }
  // La página de inicio nombra los mismos proyectos.
  const nombrados = PROYECTOS_EN_TEXTO.split(/, | y /).map((p) => buscarProyecto(p, PROYECTOS));
  assert.deepEqual(nombrados, PROYECTOS);
});

test("el guion de /llamada?prueba registra, pide a la constructora y la hora llega tras aceptar", async () => {
  const acciones = GUION.flatMap(([, , accion]) => (accion ? [accion] : []));
  assert.deepEqual(acciones, ["simular_reclamo", "simular_visita"]);
  const dicho = GUION.map(([, texto]) => texto).join("\n");
  assert.ok(dicho.includes(RECLAMO_PRUEBA.nombre_cliente));
  assert.ok(dicho.includes(RECLAMO_PRUEBA.unidad.replace(/\D/g, "")));
  assert.ok(dicho.includes("asistente virtual"));
  assert.ok(!/72|está en garantía|a más tardar/.test(dicho));

  const almacen = almacenEnMemoria();
  const solicitudes = new Solicitudes(almacen);
  const agenda = new Agenda(almacen, CATALOGO, {
    autorizar: async (r, t) => motivoSinAutorizacion(await solicitudes.deReclamo(r.id), t),
  });
  const registro = await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO_PRUEBA, AHORA);
  assert.equal(registro.ok, true);
  const reclamo = await agenda.reclamo("1001");
  const filtro = filtrar(reclamo, RECLAMO_PRUEBA, CATALOGO.equipo);
  assert.equal(filtro.ruta, "constructora");
  const tecnico = CATALOGO.equipo.find(
    (t) => t.id === filtro.antecedentes.destinatario?.tecnico_id,
  );
  assert.ok(tecnico?.empresa && dicho.includes(tecnico.empresa), "el guion nombra a la empresa");
  const { solicitud } = await solicitudes.crear(
    {
      clave: reclamo.id,
      reclamo,
      tecnico,
      contenido: contenidoDeSolicitud(reclamo, filtro, "r@v1"),
    },
    AHORA,
  );

  // Lo mismo que hace AgendaDO.simularVisita con VISITA_DEL_GUION: anota la preferencia.
  const { fecha, preferencia, hora } = VISITA_DEL_GUION;
  await solicitudes.anotarPreferencia(reclamo.id, { fecha, preferencia, hora }, AHORA);
  assert.ok(dicho.includes(`el ${fecha} a las ${String(hora)}`));
  // Intento de agendar directo antes de que acepte: rechazado.
  const { opciones } = await agenda.disponibilidad(reclamo.id, preferencia, AHORA, { fecha });
  const directa = opciones.find((o) => partesLocales(new Date(o.inicio)).hora === hora);
  assert.ok(directa, "el día del guion tiene que tener la hora que elige el cliente");
  const intento = await ejecutarTool(
    "/tools/agendar-visita",
    agenda,
    {
      reclamo_id: reclamo.id,
      tecnico_id: directa.tecnico_id,
      inicio: directa.inicio,
      confirmado_por_cliente: true,
    },
    AHORA,
  );
  assert.equal(intento.ok, false);

  // La constructora acepta: se pide al técnico exactamente la hora que eligió el residente.
  await solicitudes.responder("constructora", { id: solicitud.id, respuesta: "aceptar" }, AHORA);
  const tras = await horaTrasAceptar(
    agenda,
    (await solicitudes.deReclamo(reclamo.id)) ?? solicitud,
    AHORA,
  );
  assert.ok(tras.ok);
  assert.match(tras.opcion.cuando, new RegExp(`^el ${fecha} `));
  assert.equal(tras.opcion.tecnico_id, tecnico.id);
  assert.equal(primerNombre(tras.opcion.tecnico), primerNombre(tecnico.nombre));
});
