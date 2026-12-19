// Los documentos para una empresa real: .ics (RFC 5545), orden de trabajo, reporte CSV y los
// avisos que salen a cada actor (en el demo, a la bandeja).

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import {
  avisosDeRespuesta,
  datosDeVisita,
  icsDeVisita,
  ordenDeTrabajo,
  reporteCsv,
  type ReclamoConExtras,
} from "../src/dominio/documentos.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { SalidaControlada } from "../src/dominio/salida.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import { paginaOrden } from "../src/paginas/orden.ts";
import { almacenEnMemoria, CATALOGO_BASE } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const RECLAMO = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad; crece, huele a hongo y hay una guagua",
  urgencia: "alta",
  diagnostico: "Muro que da al baño, a 1 metro del suelo; no gotea",
  telefono_contacto: "987654321",
  datos_confirmados: true,
};

async function conVisita() {
  const almacen = almacenEnMemoria();
  const agenda = new Agenda(almacen, CATALOGO_BASE);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const inicio = desdeLocal(2026, 12, 21, 9).toISOString();
  const r = await agenda.agendar("1001", "jorge", inicio, AHORA);
  const estado = await agenda.estado(AHORA);
  const d = datosDeVisita(r.visita.id, estado, CATALOGO_BASE, "Inmobiliaria Altamira");
  assert.ok(d);
  return { agenda, almacen, estado, d };
}

/** Deshace el plegado de líneas de iCalendar (CRLF + espacio). */
const desplegar = (ics: string) => ics.replace(/\r\n /g, "");

test("la visita sale como .ics válido según RFC 5545", async () => {
  const { d } = await conVisita();
  const ics = icsDeVisita(d, AHORA, "postventa.example");
  // Solo CRLF, termina en CRLF, y ninguna línea pasa de 75 octetos.
  assert.ok(!/[^\r]\n/.test(ics), "hay saltos de línea sin CR");
  assert.ok(ics.endsWith("\r\n"));
  for (const linea of ics.split("\r\n"))
    assert.ok(Buffer.byteLength(linea, "utf8") <= 75, `línea de más de 75 octetos: ${linea}`);
  const lineas = desplegar(ics).trimEnd().split("\r\n");
  assert.equal(lineas[0], "BEGIN:VCALENDAR");
  assert.equal(lineas.at(-1), "END:VCALENDAR");
  for (const requerida of [
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "END:VEVENT",
    "UID:REC-1001-visita@postventa.example",
    "DTSTAMP:20261218T180000Z",
    "DTSTART:20261221T120000Z",
    "DTEND:20261221T140000Z",
    "STATUS:CONFIRMED",
  ])
    assert.ok(lineas.includes(requerida), requerida);
  assert.ok(lineas.some((l) => l.startsWith("PRODID:")));
  // Comas, punto y coma y saltos de línea escapados en los TEXT.
  assert.ok(
    lineas.includes(
      "LOCATION:Edificio Mirador Ñuñoa\\, depto 1204 · Av. Irarrázaval 3450\\, Ñuñoa",
    ),
  );
  const descripcion = lineas.find((l) => l.startsWith("DESCRIPTION:Orden"));
  assert.match(descripcion ?? "", /Mancha de humedad\\; crece\\, huele/);
  assert.match(descripcion ?? "", /\\nRevisado en la llamada: /);
  assert.equal(lineas.filter((l) => l.startsWith("BEGIN:")).length, 3);
  assert.equal(lineas.filter((l) => l.startsWith("END:")).length, 3);
});

test("reagendar mantiene el UID del evento y sube el SEQUENCE: el calendario lo actualiza", async () => {
  const { agenda, d } = await conVisita();
  const despues = new Date(AHORA.getTime() + 60_000);
  const r = await agenda.agendar(
    "1001",
    "jorge",
    desdeLocal(2026, 12, 22, 11).toISOString(),
    despues,
  );
  const d2 = datosDeVisita(r.visita.id, await agenda.estado(despues), CATALOGO_BASE, "X");
  assert.ok(d2);
  const campo = (ics: string, nombre: string) =>
    desplegar(ics)
      .split("\r\n")
      .find((l) => l.startsWith(`${nombre}:`));
  const a = icsDeVisita(d, AHORA, "p.example");
  const b = icsDeVisita(d2, despues, "p.example");
  assert.equal(campo(a, "UID"), campo(b, "UID"));
  assert.ok(Number(campo(b, "SEQUENCE")?.slice(9)) > Number(campo(a, "SEQUENCE")?.slice(9)));
});

test("la orden de trabajo trae lo necesario para ir a terreno, con la garantía si está evaluada", async () => {
  const { d } = await conVisita();
  const sin = ordenDeTrabajo(d, AHORA);
  assert.equal(sin.orden, "VIS-501");
  assert.equal(sin.lugar.direccion, "Av. Irarrázaval 3450, Ñuñoa");
  assert.equal(sin.cliente.telefono, "+56 9 8765 4321");
  assert.equal(sin.visita.cuando, "el lunes 21 de diciembre a las 9 de la mañana");
  assert.equal(sin.garantia, null);
  const reclamo: ReclamoConExtras = {
    ...d.reclamo,
    decision: {
      partida: { nombre: "Impermeabilización" },
      tipo: "instalaciones",
      vence: "2029-03-01",
      vigente: true,
      responsable: { tipo: "subcontratista", nombre: "Impermeabilizadora del Sur" },
    },
  };
  const con = ordenDeTrabajo({ ...d, reclamo }, AHORA);
  assert.deepEqual(con.garantia, {
    partida: "Impermeabilización",
    tipo: "instalaciones",
    vence: "2029-03-01",
    vigente: true,
    responsable: "Impermeabilizadora del Sur",
  });
  const html = paginaOrden({ ...con, cliente: { nombre: "<b>x</b>", telefono: null } });
  assert.ok(!html.includes("<b>x</b>"));
  assert.match(html, /href="\/api\/orden\/VIS-501\.ics"/);
});

test("el reporte de la constructora es CSV para Excel chileno, sin datos personales ni fórmulas", async () => {
  const { estado } = await conVisita();
  const reclamos: ReclamoConExtras[] = [
    ...estado.reclamos,
    {
      ...estado.reclamos[0],
      id: "REC-1002",
      descripcion: "x",
      unidad: '=HYPERLINK("http://malo")',
      resuelto_en_llamada: true,
    } as ReclamoConExtras,
  ];
  const csv = reporteCsv(reclamos, estado.visitas, estado.contactos, CATALOGO.equipo);
  assert.ok(csv.startsWith("﻿reclamo;creado;proyecto;unidad;categoria;partida;"));
  const filas = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(filas.length, 3);
  assert.match(
    filas[1] ?? "",
    /^REC-1001;.*;visita_agendada;Jorge Pérez;2026-12-21T12:00:00.000Z;;;;$/,
  );
  // La celda que parece fórmula va como texto y entre comillas.
  assert.match(filas[2] ?? "", /;"'=HYPERLINK\(""http:\/\/malo""\)";/);
  assert.match(filas[2] ?? "", /;resuelto_en_llamada;/);
  assert.ok(!csv.includes("Pedro") && !csv.includes("8765"), "el CSV no lleva nombre ni teléfono");
  // Con la decisión de retención del subcontrato, van sus columnas al final.
  const conDecision = reporteCsv(
    reclamos,
    estado.visitas,
    estado.contactos,
    CATALOGO.equipo,
    (id) =>
      id === "REC-1001"
        ? {
            subcontratista: "Sub A",
            texto: "Retener $185.000 de la liquidación de Sub A",
            retener: 185_000,
            cobrar: 0,
          }
        : null,
  );
  assert.ok(
    conDecision.includes(
      ";subcontratista;decision_retencion;retener_subcontrato_clp;cobrar_subcontrato_clp\r\n",
    ),
  );
  assert.match(conDecision, /;Sub A;Retener \$185\.000 de la liquidación de Sub A;185000;0\r\n/);
});

test("al agendar sale un SMS al cliente y la orden con el .ics al técnico; un reintento no repite", async () => {
  const { almacen, estado, d } = await conVisita();
  const opciones = {
    inmobiliaria: "Inmobiliaria Altamira",
    dominio: "postventa.example",
    destino: (id: string) => `${id}@subcontratista.example`,
  };
  const avisos = avisosDeRespuesta(
    { ok: true, visita_id: d.visita.id },
    estado,
    CATALOGO,
    opciones,
    AHORA,
  );
  assert.deepEqual(
    avisos.map((m) => [m.para, m.canal, m.destino]),
    [
      ["cliente", "sms", "+56 9 8765 4321"],
      ["subcontratista", "correo", "jorge@subcontratista.example"],
    ],
  );
  assert.match(
    avisos[0]?.texto ?? "",
    /visita de inspección confirmada, reclamo 1001: el lunes 21.*pendientes de revisión/,
  );
  assert.ok((avisos[0]?.texto.length ?? 0) <= 320, "el SMS cabe en dos mensajes");
  assert.deepEqual(
    avisos[1]?.adjuntos.map((a) => a.nombre),
    ["VIS-501.ics", "VIS-501.json"],
  );
  assert.deepEqual(
    avisosDeRespuesta(
      { ok: true, visita_id: d.visita.id, repetida: true },
      estado,
      CATALOGO,
      opciones,
      AHORA,
    ),
    [],
  );
  // La bandeja del demo guarda lo que se habría enviado, sin el contenido de los adjuntos.
  const bandeja = new SalidaControlada(almacen, new Gobernanza(almacen));
  for (const m of avisos) await bandeja.enviarCon(m, { caso: m.reclamo_id }, AHORA);
  const lista = await bandeja.lista();
  assert.deepEqual(
    lista.map((m) => [m.id, m.via]),
    [
      ["MSJ-1", "demo"],
      ["MSJ-2", "demo"],
    ],
  );
  assert.match(lista[1]?.adjuntos[0]?.contenido ?? "", /^\(\d+ caracteres\)$/);
});

test("al escalar sale un aviso a la jefatura con el teléfono y el plazo", async () => {
  const { agenda } = await conVisita();
  const { contacto } = await agenda.solicitarContacto(
    "1001",
    {
      telefono: "987654321",
      motivo: "Escalado: 2 llamadas al equipo sin confirmar hora.",
      escalar: true,
    },
    AHORA,
  );
  const estado = await agenda.estado(AHORA);
  const [aviso] = avisosDeRespuesta(
    { ok: false, escalada: true, contacto_id: contacto.id },
    estado,
    CATALOGO,
    { inmobiliaria: "X", dominio: "p.example", destino: () => "supervision@postventa.example" },
    AHORA,
  );
  assert.ok(aviso);
  assert.equal(aviso.para, "jefatura");
  assert.match(aviso.texto, /^Carolina Muñoz: Escalado: 2 llamadas.*\+56 9 8765 4321/);
});

test("con el catálogo de garantías, la orden y el .ics llevan la partida y quién responde", async () => {
  const agenda = new Agenda(almacenEnMemoria(), CATALOGO);
  await agenda.registrarReclamo(RECLAMO, AHORA);
  const [opcion] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion);
  const r = await agenda.agendar("1001", opcion.tecnico_id, opcion.inicio, AHORA);
  const d = datosDeVisita(r.visita.id, await agenda.estado(AHORA), CATALOGO, "X");
  assert.ok(d);
  const orden = ordenDeTrabajo(d, AHORA);
  assert.ok(orden.garantia?.partida, "la orden trae la partida de la decisión de garantía");
  assert.ok(orden.garantia.responsable);
  assert.match(desplegar(icsDeVisita(d, AHORA, "p.example")), /\\nGarantía: /);
});
