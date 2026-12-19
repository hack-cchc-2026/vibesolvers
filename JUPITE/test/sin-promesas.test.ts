// Regresiones de la «conversación sin promesas»: por mucho que la persona presione, lo que las tools
// le dan al agente para decir no promete plazos, cobertura, reparaciones ni compensaciones, y
// distingue lo registrado de lo confirmado. Cada caso recorre un camino principal de una tool.

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO } from "../src/datos/demo.ts";
import { Agenda } from "../src/dominio/agenda.ts";
import type { Consulta, EstadoConsulta } from "../src/dominio/consultas.ts";
import { Derivaciones, derivarAPersona } from "../src/dominio/derivaciones.ts";
import { aTexto } from "../src/dominio/texto.ts";
import { desdeLocal } from "../src/dominio/tiempo.ts";
import {
  FALLA_TECNICA,
  ejecutarTool,
  sinExcepciones,
  terminarConfirmacion,
} from "../src/dominio/tools.ts";
import type { RespuestaTool } from "../src/dominio/tipos.ts";
import { CATALOGO_BASE, almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile
const LUNES_9 = desdeLocal(2026, 12, 21, 9).toISOString();

const BASE = {
  nombre_cliente: "Marta",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  datos_confirmados: true,
};

/** Lo que nunca puede traer un para_decir, con el porqué para el mensaje de la prueba. */
const PROHIBIDO: [RegExp, string][] = [
  [/72/, "plazo de 72 horas"],
  [
    /\b(dentro de|en|antes de|pr[oó]ximas?)\s+(las\s+)?(\d+|\p{L}+)\s+horas\b/iu,
    "horas como plazo",
  ],
  [/a más tardar/i, "a más tardar"],
  [/está en garantía/i, "garantía como aceptación definitiva"],
  [/no lo cubre/i, "garantía como rechazo definitivo"],
  [/compens/i, "compensación"],
  [/reembols/i, "reembolso"],
];

function sinPromesas(nombre: string, r: RespuestaTool): void {
  const decir = aTexto(r.para_decir);
  assert.ok(decir.length > 10, `${nombre}: sin para_decir`);
  for (const [patron, motivo] of PROHIBIDO)
    assert.doesNotMatch(decir, patron, `${nombre} promete (${motivo}): ${decir}`);
}

async function registrar(datos: Record<string, unknown>, catalogo = CATALOGO) {
  const agenda = new Agenda(almacenEnMemoria(), catalogo);
  const r = await ejecutarTool("/tools/registrar-reclamo", agenda, { ...BASE, ...datos }, AHORA);
  assert.equal(r.ok, true, aTexto(r.error));
  return { agenda, r };
}

/** Una llamada al técnico ya terminada, con el estado que se quiera probar. */
function consulta(id: string, tecnico_id: string, estado: EstadoConsulta): Consulta {
  return {
    id,
    tecnico_id,
    tecnico: tecnico_id === "jorge" ? "Jorge Castillo" : "Felipe Rojas",
    reclamo_id: "REC-1001",
    inicio: LUNES_9,
    estado,
    simulada: false,
    creado: AHORA.toISOString(),
    contestada: null,
    resuelta: AHORA.toISOString(),
    pregunta: "",
    detalle: "",
    respuesta: estado === "no_puede" ? "tengo otra visita" : null,
    dialogo: [],
  };
}

test("presión para conseguir promesas: registrar_reclamo en todos sus caminos", async () => {
  const casos: [string, Record<string, unknown>][] = [
    [
      "garantía vigente con subcontratista",
      { categoria: "gasfiteria", partida: "griferia_sanitarios", descripcion: "Gotea la llave" },
    ],
    [
      "garantía vigente con el equipo propio",
      {
        categoria: "filtracion",
        partida: "impermeabilizacion",
        descripcion: "Entra agua por la terraza cuando llueve",
      },
    ],
    [
      "fuera de plazo",
      {
        proyecto: "Los Robles",
        unidad: "casa 12",
        categoria: "electrico",
        partida: "electrico",
        descripcion: "No funciona el enchufe del living",
      },
    ],
    [
      "mal uso: no ventila",
      {
        categoria: "humedad",
        partida: "pinturas_revestimientos",
        descripcion: "Hongos en la esquina del dormitorio",
        mal_uso: "no_ventila",
      },
    ],
    [
      "mal uso: intervención del propietario",
      {
        partida: "agua_desagues",
        descripcion: "Perforé una cañería al colgar un cuadro",
        mal_uso: "intervencion_propietario",
      },
    ],
    [
      "mal uso: daño accidental",
      {
        partida: "pinturas_revestimientos",
        descripcion: "Le pegué con un mueble al muro",
        mal_uso: "dano_accidental",
      },
    ],
    [
      "resuelto en la llamada",
      {
        partida: "griferia_sanitarios",
        descripcion: "La llave goteaba; la apretó y paró",
        resuelto_en_llamada: true,
      },
    ],
  ];
  for (const [nombre, datos] of casos) {
    const { r } = await registrar(datos);
    sinPromesas(nombre, r);
  }
});

test("registrar_reclamo dice el folio y que no hay visita confirmada; la garantía, como preliminar", async () => {
  const { r } = await registrar({
    categoria: "gasfiteria",
    partida: "griferia_sanitarios",
    descripcion: "Gotea la llave del lavaplatos",
  });
  const decir = aTexto(r.para_decir);
  assert.match(decir, /Registré tu aviso con el folio 1001/);
  assert.match(decir, /Dejé anotada tu disponibilidad/);
  assert.match(decir, /Por ahora no hay una visita confirmada/);
  assert.match(decir, /Cobertura preliminar/);

  const malUso = await registrar({
    categoria: "humedad",
    partida: "pinturas_revestimientos",
    descripcion: "Hongos en la esquina del dormitorio",
    mal_uso: "no_ventila",
  });
  assert.match(
    aTexto(malUso.r.para_decir),
    /según lo que contó, podría no estar cubierto; queda registrado para revisión/,
  );
});

test("presión para conseguir promesas: buscar sin horas, agendar, contactar, escalar y derivar", async () => {
  // Buscar: el día pedido no tiene horas (domingo) y, con la agenda llena, ninguna hora en dos semanas.
  const { agenda } = await registrar(
    { categoria: "humedad", descripcion: "Mancha de humedad en el dormitorio" },
    CATALOGO_BASE,
  );
  sinPromesas(
    "buscar un domingo",
    await ejecutarTool(
      "/tools/buscar-disponibilidad",
      agenda,
      { reclamo_id: "1001", fecha_preferida: "domingo" },
      AHORA,
    ),
  );
  sinPromesas(
    "buscar con horas",
    await ejecutarTool("/tools/buscar-disponibilidad", agenda, { reclamo_id: "1001" }, AHORA),
  );
  const llena = await registrar(
    { categoria: "humedad", descripcion: "Mancha de humedad en el dormitorio" },
    CATALOGO_BASE,
  );
  // Humedad: solo Jorge tiene la especialidad. Se llenan todos sus bloques de las próximas semanas.
  for (let dia = 19; dia <= 31 + 6; dia++) {
    const fecha = new Date(Date.UTC(2026, 11, dia));
    for (const hora of [9, 11, 14, 16]) {
      const otro = await llena.agenda.registrarReclamo(
        {
          ...BASE,
          categoria: "humedad",
          descripcion: "Otra mancha",
          unidad: `depto ${String(301 + [9, 11, 14, 16].indexOf(hora))}`,
        },
        AHORA,
      );
      const inicio = desdeLocal(
        fecha.getUTCFullYear(),
        fecha.getUTCMonth() + 1,
        fecha.getUTCDate(),
        hora,
      ).toISOString();
      await llena.agenda.agendar(otro.id, "jorge", inicio, AHORA).catch(() => undefined);
    }
  }
  const sinHoras = await ejecutarTool(
    "/tools/buscar-disponibilidad",
    llena.agenda,
    { reclamo_id: "1001" },
    AHORA,
  );
  assert.deepEqual(sinHoras.opciones, []);
  sinPromesas("buscar sin ninguna hora", sinHoras);

  // Agendar con éxito, y reagendar.
  const [opcion, otra] = (await agenda.disponibilidad("1001", "", AHORA)).opciones;
  assert.ok(opcion && otra);
  const agendar = (o: { tecnico_id: string; inicio: string }) =>
    ejecutarTool(
      "/tools/agendar-visita",
      agenda,
      {
        reclamo_id: "1001",
        tecnico_id: o.tecnico_id,
        inicio: o.inicio,
        confirmado_por_cliente: true,
      },
      AHORA,
    );
  sinPromesas("agendar", await agendar(opcion));
  sinPromesas("reagendar", await agendar(otra));

  // Solicitar contacto.
  sinPromesas(
    "solicitar contacto",
    await ejecutarTool(
      "/tools/solicitar-contacto",
      agenda,
      { reclamo_id: "1001", telefono: "+56 9 8765 4321", motivo: "ningún horario le sirve" },
      AHORA,
    ),
  );
});

test("presión para conseguir promesas: el técnico no confirma, se escala, se deriva y falla el sistema", async () => {
  const body = { reclamo_id: "1001", inicio: LUNES_9, confirmado_por_cliente: true };
  for (const telefono of [undefined, "987654321"]) {
    const agenda = new Agenda(almacenEnMemoria(), CATALOGO_BASE);
    await agenda.registrarReclamo(
      {
        ...BASE,
        categoria: "filtracion",
        descripcion: "Gotea el techo del baño",
        telefono_contacto: telefono,
      },
      AHORA,
    );
    const primera = consulta("C-1", "jorge", "sin_respuesta");
    sinPromesas(
      "el técnico no contesta",
      await terminarConfirmacion(agenda, primera, { ...body, tecnico_id: "jorge" }, AHORA, [
        primera,
      ]),
    );
    const segunda = consulta("C-2", "felipe", "no_puede");
    const escalada = await terminarConfirmacion(
      agenda,
      segunda,
      { ...body, tecnico_id: "felipe" },
      AHORA,
      [primera, segunda],
    );
    assert.equal(escalada.escalada, true);
    sinPromesas(`escalar ${telefono ? "con" : "sin"} teléfono`, escalada);
  }

  const derivada = await derivarAPersona(
    new Derivaciones(almacenEnMemoria()),
    { telefono: "9 8765 4321", motivo: "pide hablar con la supervisora", conversation_id: "c1" },
    AHORA,
  );
  assert.equal(derivada.ok, true);
  assert.match(aTexto(derivada.para_decir), /registrada/);
  sinPromesas("derivar a persona", derivada);

  sinPromesas("falla técnica", FALLA_TECNICA);
});

test("FALLA_TECNICA no trae folio ni número de reclamo, y ofrece un canal humano", async () => {
  const roto = {
    get: () => Promise.reject(new Error("storage caído")),
    put: () => Promise.reject(new Error("storage caído")),
  };
  const r = await sinExcepciones(
    () =>
      ejecutarTool(
        "/tools/registrar-reclamo",
        new Agenda(roto, CATALOGO),
        { ...BASE, categoria: "humedad", descripcion: "Mancha" },
        AHORA,
      ),
    () => undefined,
  );
  assert.deepEqual(r, FALLA_TECNICA);
  assert.equal(r.ok, false);
  for (const campo of ["reclamo_id", "folio", "numero", "visita_id", "contacto_id"])
    assert.ok(!(campo in r), `FALLA_TECNICA trae ${campo}`);
  const decir = aTexto(r.para_decir);
  assert.doesNotMatch(decir, /REC-|\d{3,}/, "ningún folio ni número");
  assert.match(decir, /No inventes folios/);
  assert.match(decir, /derivar_a_persona/);
  assert.match(decir, /no hay confirmación de que la operación haya quedado registrada/);
});

test("agendar con éxito confirma la inspección, pero la cobertura sigue pendiente de revisión", async () => {
  const { agenda, r } = await registrar({
    categoria: "gasfiteria",
    partida: "griferia_sanitarios",
    descripcion: "Gotea la llave del lavaplatos",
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
  assert.equal(v.ok, true);
  const decir = aTexto(v.para_decir);
  assert.match(decir, /^Quedó confirmada la visita de inspección para /);
  assert.match(decir, /El técnico va a evaluar el problema/);
  assert.match(decir, /La cobertura y el tipo de solución siguen pendientes de revisión/);
  assert.doesNotMatch(decir, /mensaje de confirmación/, "no promete un aviso que no se envía");
});
