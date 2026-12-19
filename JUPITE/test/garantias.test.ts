// Reglas de garantía: plazos del art. 18 LGUC, quién responde, mal uso y urgencia.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import {
  type EntradaGarantia,
  PLAZOS_ANIOS,
  RIESGOS,
  SENALES_MAL_USO,
  correspondeVisita,
  evaluarGarantia,
  sumarAnios,
} from "../src/dominio/garantias.ts";

// Viernes 18 de diciembre de 2026, 15:00 en Chile.
const AHORA = new Date("2026-12-18T18:00:00Z");

const MIRADOR = "Edificio Mirador Ñuñoa";
const ROBLES = "Condominio Los Robles, Chicureo";
const PROVIDENCIA = "Edificio Parque Providencia";

function evaluar(entrada: Partial<EntradaGarantia>, ahora = AHORA) {
  const d = evaluarGarantia(
    { proyecto: MIRADOR, unidad: "depto 1204", descripcion: "", ...entrada },
    DATOS_GARANTIA,
    ahora,
  );
  assert.ok(d, "debería haber decisión");
  return d;
}

test("plazos legales: terminaciones 3, instalaciones 5, obra gruesa 10 y otras fallas 5 años", () => {
  assert.deepEqual(PLAZOS_ANIOS, {
    terminaciones: 3,
    instalaciones: 5,
    obra_gruesa: 10,
    otras: 5,
  });
});

test("sumarAnios: suma años y un 29 de febrero pasa al 28", () => {
  assert.equal(sumarAnios("2023-03-10", 5), "2028-03-10");
  assert.equal(sumarAnios("2024-02-29", 3), "2027-02-28");
  assert.equal(sumarAnios("2024-02-29", 4), "2028-02-29");
});

test("instalación vigente: va el subcontratista de la partida, con su contacto", () => {
  const d = evaluar({
    partida: "griferia_sanitarios",
    descripcion: "Gotea la llave del lavamanos",
  });
  assert.deepEqual(d.partida, {
    id: "griferia_sanitarios",
    nombre: "Grifería y artefactos sanitarios",
  });
  assert.equal(d.tipo, "instalaciones");
  assert.equal(d.plazoAnios, 5);
  assert.equal(d.entrega, "2023-03-10"); // recepción definitiva del proyecto
  assert.equal(d.vence, "2028-03-10");
  assert.equal(d.vigente, true);
  assert.equal(d.responsable.tipo, "subcontratista");
  assert.equal(d.responsable.nombre, "Gasfitería Los Aromos");
  assert.match(d.responsable.contacto ?? "", /Rodrigo Salas/);
  assert.equal(d.responsable.tecnico_id, "rodrigo");
  assert.equal(correspondeVisita(d), true);
  assert.equal(d.consejo, null);
  assert.ok(
    d.reglas.includes(
      "Instalaciones y elementos constructivos: 5 años desde la recepción definitiva 2023-03-10 → vigente hasta 2028-03-10 (plazo para reclamar, art. 18 LGUC)",
    ),
    d.reglas.join("\n"),
  );
  assert.ok(
    d.reglas.some((r) =>
      r.startsWith("Va a terreno el subcontratista de la partida: Gasfitería Los Aromos"),
    ),
  );
  // Ante el propietario responde la inmobiliaria; el subcontratista es coordinación interna.
  assert.ok(d.reglas.some((r) => r.startsWith("Ante el propietario responde la inmobiliaria")));
});

test("terminaciones: corren desde la inscripción en el Conservador, no desde la recepción", () => {
  // El 803 se inscribió el 2023-05-12: el plazo para reclamar por la pintura venció en mayo de 2026.
  const vencida = evaluar({
    unidad: "depto 803",
    partida: "pinturas_revestimientos",
    descripcion: "Se descascara la pintura",
  });
  assert.equal(vencida.entrega, "2023-05-12");
  assert.equal(vencida.vence, "2026-05-12");
  assert.equal(vencida.vigente, false);
  assert.equal(vencida.responsable.tipo, "propietario");
  assert.equal(correspondeVisita(vencida), false);
  assert.match(vencida.consejo ?? "", /cotizar/);
  assert.ok(vencida.reglas.some((r) => r.includes("venció el 2026-05-12")));
  assert.ok(vencida.reglas.some((r) => r.includes("inscripción en el Conservador")));
  assert.match(vencida.consejo ?? "", /plazo legal para reclamar/);

  // El 1501 se entregó en 2024: la misma pintura sigue en garantía.
  const vigente = evaluar({
    unidad: "departamento 1501",
    partida: "pinturas_revestimientos",
    descripcion: "Se descascara la pintura",
  });
  assert.equal(vigente.entrega, "2024-03-08");
  assert.equal(vigente.vence, "2027-03-08");
  assert.equal(vigente.vigente, true);
  assert.equal(vigente.responsable.nombre, "Terminaciones Llaima");
});

test("unidad sin fecha propia: usa la entrega general del proyecto y lo dice", () => {
  const d = evaluar({ unidad: "depto 999", partida: "pisos", descripcion: "Se levantó el piso" });
  assert.equal(d.entrega, "2024-01-15");
  assert.ok(d.reglas.some((r) => r.includes("fecha general del proyecto")));
});

test("el último día del plazo sigue vigente; el día siguiente ya no", () => {
  const ultimo = new Date("2028-03-10T15:00:00Z"); // 10 de marzo de 2028 en Chile
  assert.equal(evaluar({ partida: "electrico" }, ultimo).vigente, true);
  const despues = new Date("2028-03-11T15:00:00Z");
  assert.equal(evaluar({ partida: "electrico" }, despues).vigente, false);
});

test("fuera de plazo: nadie responde y no hay visita (Los Robles, instalaciones de 2019)", () => {
  const d = evaluar({
    proyecto: ROBLES,
    unidad: "casa 12",
    partida: "electrico",
    descripcion: "No funciona un enchufe",
  });
  assert.equal(d.vence, "2024-08-20");
  assert.equal(d.vigente, false);
  assert.equal(d.responsable.tipo, "propietario");
  assert.ok(d.reglas.some((r) => r.startsWith("Fuera de plazo")));
});

test("obra gruesa: 10 años, y sin subcontratista responde la constructora", () => {
  const d = evaluar({
    proyecto: ROBLES,
    unidad: "casa 27",
    descripcion: "Una grieta en la losa del living",
  });
  assert.equal(d.partida.id, "estructura");
  assert.equal(d.tipo, "obra_gruesa");
  assert.equal(d.vence, "2029-08-20");
  assert.equal(d.vigente, true);
  assert.equal(d.responsable.tipo, "constructora");
  assert.equal(d.responsable.nombre, "Constructora Cordillera Azul");
  assert.equal(d.responsable.tecnico_id, undefined); // va el equipo de postventa de la constructora
  assert.ok(d.reglas.some((r) => r.includes("no tiene subcontratista")));
});

test("subcontratista que ya no opera: responde la constructora", () => {
  const d = evaluar({
    proyecto: PROVIDENCIA,
    unidad: "depto 304",
    partida: "pisos",
    descripcion: "Se soltó una cerámica",
  });
  assert.equal(d.vigente, true);
  assert.equal(d.responsable.tipo, "constructora");
  assert.ok(d.reglas.some((r) => r.includes("Pisos Calafate ya no opera")));
});

test("contrato del subcontratista vencido: responde la constructora aunque la garantía legal siga", () => {
  const d = evaluar({
    partida: "impermeabilizacion",
    descripcion: "Entra agua por la terraza cuando llueve",
  });
  assert.equal(d.vigente, true);
  assert.equal(d.responsable.tipo, "constructora");
  assert.ok(
    d.reglas.some((r) => r.includes("Impermeabilizaciones Puelche cubría hasta 2025-03-10")),
  );
  // En otro proyecto el mismo subcontratista sí responde.
  const otro = evaluar({
    proyecto: PROVIDENCIA,
    unidad: "depto 1102",
    partida: "impermeabilizacion",
  });
  assert.equal(otro.responsable.nombre, "Impermeabilizaciones Puelche");
});

test("mal uso: condensación por no ventilar queda fuera de la garantía, con consejo", () => {
  const d = evaluar({
    unidad: "depto 1501",
    partida: "pinturas_revestimientos",
    descripcion: "Hongos negros en la esquina del dormitorio",
    malUso: ["no_ventila"],
  });
  assert.equal(d.vigente, true); // el plazo está vigente, pero no lo cubre
  assert.equal(d.responsable.tipo, "propietario");
  assert.deepEqual(d.malUso, ["no_ventila"]);
  assert.match(d.consejo ?? "", /ventilando/);
  assert.equal(correspondeVisita(d), false);
  assert.ok(d.reglas.some((r) => r.startsWith("Mal uso o mantención reconocidos (no ventila)")));
});

test("mal uso: lo perforó el propietario o falta mantención (con la mantención de la partida)", () => {
  const perforo = evaluar({ partida: "agua_desagues", malUso: ["intervencion propietario"] });
  assert.equal(perforo.responsable.tipo, "propietario");
  assert.match(perforo.consejo ?? "", /intervenida/);

  const caldera = evaluar({ partida: "gas_calefaccion", malUso: ["falta_mantencion"] });
  assert.equal(caldera.responsable.tipo, "propietario");
  assert.match(caldera.consejo ?? "", /mantención anual del calefón/);
});

test("una señal de mal uso que no aplica a la partida no cambia la garantía", () => {
  // No ventilar no tiene nada que ver con un enchufe.
  const d = evaluar({
    partida: "electrico",
    descripcion: "El enchufe del living no funciona",
    malUso: ["no_ventila", "inventada"],
  });
  assert.equal(d.responsable.tipo, "subcontratista");
  assert.equal(d.responsable.nombre, "Electro Quillay");
  assert.deepEqual(d.malUso, []);
  assert.ok(
    d.reglas.some((r) => r.startsWith("No cambia la garantía") && r.includes("no ventila")),
  );
});

test("fuera de plazo pesa más que el mal uso", () => {
  const d = evaluar({
    proyecto: ROBLES,
    unidad: "12",
    partida: "pinturas_revestimientos",
    malUso: ["no_ventila"],
  });
  assert.equal(d.vigente, false);
  assert.match(d.responsable.nombre, /fuera del plazo legal/);
});

test("partida por palabras de la descripción, por nombre o por categoría", () => {
  assert.equal(
    evaluar({ descripcion: "Se cortó la luz y salta el automático" }).partida.id,
    "electrico",
  );
  assert.equal(
    evaluar({ descripcion: "La ventana corredera no cierra" }).partida.id,
    "ventanas_aluminios",
  );
  assert.equal(
    evaluar({ descripcion: "Huele raro cerca de la llave de gas" }).partida.id,
    "gas_calefaccion",
  );
  assert.equal(
    evaluar({ descripcion: "La losa radiante no calienta" }).partida.id,
    "gas_calefaccion",
  );
  assert.equal(evaluar({ partida: "Instalación eléctrica" }).partida.id, "electrico");
  const porCategoria = evaluar({ descripcion: "algo raro", categoria: "filtracion" });
  assert.equal(porCategoria.partida.id, "impermeabilizacion");
  assert.ok(porCategoria.reglas[0]?.includes("supuesta por la categoría filtracion"));
});

test("sin partida identificada: plazo más largo y revisa la constructora", () => {
  const d = evaluar({ descripcion: "algo raro", categoria: "otro" });
  assert.equal(d.partida.id, "sin_identificar");
  assert.equal(d.tipo, "obra_gruesa");
  assert.equal(d.vigente, true);
  assert.equal(d.responsable.tipo, "constructora");
});

test("urgencia por reglas: riesgos marcados o en la descripción → alta", () => {
  assert.equal(evaluar({ partida: "agua_desagues", riesgos: ["sin_agua"] }).urgencia, "alta");
  assert.equal(evaluar({ descripcion: "Gotea el techo del baño del vecino" }).urgencia, "alta");
  assert.equal(evaluar({ descripcion: "Sale una chispa del enchufe" }).urgencia, "alta");
  assert.equal(evaluar({ descripcion: "Hay olor a gas en la cocina" }).urgencia, "alta");
  const salud = evaluar({ partida: "agua_desagues", riesgos: ["riesgo salud"] });
  assert.equal(salud.urgencia, "alta");
  assert.ok(salud.reglas.includes("Urgencia alta: riesgo para la salud"));
});

test("urgencia por reglas: una señal negada en la descripción no cuenta («no gotea»)", () => {
  const d = evaluar({
    partida: "agua_desagues",
    descripcion: "Mancha en el muro del baño; no gotea",
  });
  assert.equal(d.urgencia, "media");
  assert.equal(
    evaluar({ descripcion: "Ya no gotea, pero ahora chorrea por el techo" }).urgencia,
    "alta",
  );
});

test("urgencia por reglas: terminaciones sin riesgo → baja; instalaciones sin riesgo → media", () => {
  assert.equal(
    evaluar({
      unidad: "1501",
      partida: "puertas_quincalleria",
      descripcion: "La manilla está suelta",
    }).urgencia,
    "baja",
  );
  assert.equal(
    evaluar({ partida: "electrico", descripcion: "Un enchufe no funciona" }).urgencia,
    "media",
  );
});

test("proyecto sin datos de garantía: no hay decisión", () => {
  assert.equal(
    evaluarGarantia({ proyecto: "Otro", unidad: "1", descripcion: "x" }, DATOS_GARANTIA, AHORA),
    null,
  );
});

test("los datos de garantía son coherentes: subcontratos con partidas y empresas que existen", () => {
  const partidas = new Set(DATOS_GARANTIA.partidas.map((p) => p.id));
  const subs = new Set(DATOS_GARANTIA.subcontratistas.map((s) => s.id));
  assert.equal(partidas.size, DATOS_GARANTIA.partidas.length);
  for (const p of DATOS_GARANTIA.proyectos) {
    assert.ok(p.entrega >= p.recepcion, p.proyecto);
    for (const u of p.unidades) assert.ok(u.entrega >= p.recepcion, `${p.proyecto} ${u.numero}`);
    for (const s of p.subcontratos) {
      assert.ok(partidas.has(s.partida), s.partida);
      assert.ok(subs.has(s.subcontratista), s.subcontratista);
    }
  }
  for (const id of Object.values(DATOS_GARANTIA.porCategoria)) assert.ok(partidas.has(id), id);
});

test("la tool registrar_reclamo de crear-agente.mjs nombra las mismas partidas y señales que las reglas", () => {
  const script = readFileSync("scripts/crear-agente.mjs", "utf8");
  for (const p of DATOS_GARANTIA.partidas)
    assert.ok(script.includes(p.id), `falta la partida ${p.id}`);
  for (const s of [...SENALES_MAL_USO, ...RIESGOS])
    assert.ok(script.includes(s), `falta la señal ${s}`);
});

test("otras fallas: 5 años desde la recepción definitiva, aunque la unidad se haya inscrito después", () => {
  const datos = {
    ...DATOS_GARANTIA,
    partidas: [
      ...DATOS_GARANTIA.partidas,
      {
        id: "cierre_perimetral",
        nombre: "Cierre perimetral",
        tipo: "otras" as const,
        palabras: ["reja perimetral"],
        malUso: [],
      },
    ],
  };
  const d = evaluarGarantia(
    {
      proyecto: MIRADOR,
      unidad: "depto 1501",
      descripcion: "Se está soltando la reja perimetral",
    },
    datos,
    AHORA,
  );
  assert.ok(d);
  assert.equal(d.tipo, "otras");
  assert.equal(d.plazoAnios, 5);
  assert.equal(d.entrega, "2023-03-10"); // recepción definitiva, no la inscripción del 1501
  assert.equal(d.vence, "2028-03-10");
  assert.equal(d.urgencia, "media");
});

test("sin partida identificada: plazo más largo, y la regla recuerda el plazo residual de 5 años", () => {
  const d = evaluar({ descripcion: "Algo raro en la casa" });
  assert.equal(d.partida.id, "sin_identificar");
  assert.equal(d.plazoAnios, 10);
  assert.ok(d.reglas.some((r) => r.includes("el art. 18 da 5 años")));
});
