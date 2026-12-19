import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { HISTORIAL } from "../src/datos/historial.ts";
import { CONFIG_PATRONES } from "../src/datos/patrones.ts";
import { armarCierre, type ReclamoConDecision } from "../src/dominio/cierre.ts";
import { armarPanel, casoDeReclamo } from "../src/dominio/panel.ts";
import {
  antecedenteParaTecnico,
  armarPatrones,
  avisoParaCliente,
  ubicacion,
  type CasoPatron,
  type ConfigPatrones,
} from "../src/dominio/patrones.ts";
import { paginaPanel } from "../src/paginas/panel.ts";
import { seccionPatrones } from "../src/paginas/patrones.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const DIA = 86_400_000;

const CONFIG: ConfigPatrones = {
  umbrales: { ...CONFIG_PATRONES.umbrales },
  rubros: [
    {
      partida: "Agua",
      rubro: "agua",
      especialidad: "gasfíter",
      revisar: "el shaft",
      llevar: "cámara",
    },
    {
      partida: "Luz",
      rubro: "electricidad",
      especialidad: "electricista",
      revisar: "el tablero",
      llevar: "pinza",
    },
  ],
};

let n = 0;
function caso(diasAtras: number, c: Partial<CasoPatron>): CasoPatron {
  n++;
  return {
    id: `C-${String(n)}`,
    creado: new Date(AHORA.getTime() - diasAtras * DIA).toISOString(),
    proyecto: "P1",
    partida: "Agua",
    subcontratista: "Sub Agua",
    canal: "voz",
    primera_respuesta_min: 0,
    resuelto_en_llamada: false,
    causa: null,
    corregido: null,
    vigente: true,
    nota: null,
    ...c,
  };
}

test("ubicacion: piso y vertical de un depto; las casas no tienen piso", () => {
  assert.deepEqual(ubicacion("1204"), { piso: 12, columna: "04" });
  assert.deepEqual(ubicacion("depto 805"), { piso: 8, columna: "05" });
  assert.equal(ubicacion("27"), null);
  assert.equal(ubicacion(undefined), null);
});

test("foco: casos del mismo rubro en pisos vecinos y recientes; con la misma vertical apunta al shaft", () => {
  const casos = [
    caso(5, { unidad: "805" }),
    caso(10, { unidad: "905" }),
    caso(20, { unidad: "1105" }),
    caso(30, { unidad: "1205" }),
    // Lejos (piso 3), viejo (90 días) o de otro rubro: no suman al foco.
    caso(3, { unidad: "305" }),
    caso(90, { unidad: "1005" }),
    caso(2, { unidad: "1005", partida: "Luz", subcontratista: "Sub Luz" }),
  ];
  const [foco] = armarPatrones(casos, CONFIG, AHORA).proyectos[0]?.focos ?? [];
  assert.ok(foco);
  assert.deepEqual(foco.pisos, { desde: 8, hasta: 12 });
  assert.equal(foco.casos, 4);
  assert.equal(foco.columna, "05");
  assert.equal(foco.dias, 30);
  assert.equal(
    foco.texto,
    "P1, pisos 8–12: 4 casos de agua en 30 días; misma vertical (deptos terminados en 05) → posible causa común en el shaft o la montante",
  );
  // Con un caso menos ya no hay foco: el umbral manda.
  assert.deepEqual(armarPatrones(casos.slice(1), CONFIG, AHORA).proyectos[0]?.focos, []);
  // Y el umbral es un dato: con focoCasos 3 sí lo hay.
  const config = { ...CONFIG, umbrales: { ...CONFIG.umbrales, focoCasos: 3 } };
  assert.equal(armarPatrones(casos.slice(1), config, AHORA).proyectos[0]?.focos.length, 1);
});

test("lo corregido en el cierre manda: el caso cuenta en la partida que dejó el técnico", () => {
  // El agente dijo humedad (impermeabilización); al cerrar, el técnico dejó instalación eléctrica.
  const casos = ["801", "901", "1001", "1101"].map((unidad, i) => {
    const reclamo: ReclamoConDecision = {
      id: `REC-${String(i)}`,
      creado: new Date(AHORA.getTime() - (i + 1) * DIA).toISOString(),
      nombre_cliente: "X",
      telefono_contacto: null,
      proyecto: "Edificio Mirador Ñuñoa",
      unidad,
      categoria: "humedad",
      descripcion: "Mancha en el cielo",
      urgencia: "media",
      diagnostico: null,
      resuelto_en_llamada: false,
      decision: {
        partida: { id: "impermeabilizacion", nombre: "Impermeabilización y techumbre" },
        responsable: { tipo: "constructora", nombre: "Constructora" },
      },
    };
    const cierre = armarCierre(
      reclamo,
      null,
      { por_nombre: "X", resuelto: true, causa: "falla_construccion", partida_id: "electrico" },
      AHORA,
      { id: `CIE-${String(i)}`, partidas: [{ id: "electrico", nombre: "Instalación eléctrica" }] },
    );
    return { ...casoDeReclamo(reclamo, cierre, DATOS_GARANTIA), unidad };
  });
  const p = armarPatrones(casos, CONFIG_PATRONES, AHORA);
  assert.deepEqual(
    p.proyectos[0]?.rubros.map((r) => [r.rubro, r.casos]),
    [["electricidad", 4]],
  );
  assert.equal(p.proyectos[0].focos[0]?.rubro, "electricidad");
});

test("concentración entre proyectos, tendencia, unidad repetida y subcontratistas por proyecto", () => {
  const casos = [
    ...[1, 3, 5, 8, 12].map((d) =>
      caso(d, { proyecto: "P1", partida: "Luz", subcontratista: "Sub Luz" }),
    ),
    caso(15, {
      proyecto: "P1",
      partida: "Luz",
      subcontratista: "Sub Luz",
      causa: "falla_construccion",
    }),
    caso(40, { proyecto: "P2", partida: "Luz", subcontratista: "Sub Luz" }),
    caso(10, { proyecto: "P2", unidad: "12" }),
    caso(50, { proyecto: "P2", unidad: "12", resuelto_en_llamada: true }),
  ];
  const p = armarPatrones(casos, CONFIG, AHORA);
  assert.deepEqual(
    p.concentraciones.map((c) => [c.rubro, c.proyecto, c.casos, c.total]),
    [["electricidad", "P1", 6, 7]],
  );
  const concentracion = p.recomendaciones.find((r) => r.tipo === "concentracion");
  assert.equal(
    concentracion?.texto,
    "P1 concentra 86 % de los reclamos de electricidad (6 de 7) → priorizar electricista en la dotación de enero, o pedir a Sub Luz una revisión general de la partida en el proyecto.",
  );
  assert.match(concentracion.regla, /≥ 45 %/);
  const p1 = p.proyectos.find((x) => x.proyecto === "P1");
  assert.deepEqual(p1?.rubros[0], {
    rubro: "electricidad",
    casos: 6,
    fraccion: 1,
    recientes: 6,
    anteriores: 0,
    tendencia: "sube",
  });
  assert.deepEqual(p1.subcontratistas, [{ nombre: "Sub Luz", casos: 6, fallas: 1 }]);
  const p2 = p.proyectos.find((x) => x.proyecto === "P2");
  assert.deepEqual(p2?.repetidas, [{ unidad: "12", casos: 2, partidas: ["Agua"] }]);
  // La casa 12 no tiene piso: no hay foco ahí.
  assert.deepEqual(p2.focos, []);
  // Cada recomendación trae su regla en texto.
  assert.ok(p.recomendaciones.every((r) => r.regla.length > 10));
});

test("dotación: visitas sin resolver en la llamada por especialidad, en jornadas al mes", () => {
  // 8 visitas de gasfíter en los últimos 30 días (≈1,9 a la semana) y una resuelta en la llamada que no cuenta.
  const casos = [
    ...[1, 4, 8, 11, 15, 19, 22, 26].map((d) => caso(d, {})),
    caso(2, { resuelto_en_llamada: true }),
  ];
  const p = armarPatrones(casos, CONFIG, AHORA);
  // 1,9 visitas × 52/12 semanas × 2,5 h / 8 h = 2,6 → 3 jornadas.
  assert.deepEqual(p.dotacion, [{ especialidad: "gasfíter", visitasSemana: 1.9, jornadasMes: 3 }]);
  assert.match(
    p.recomendaciones.find((r) => r.tipo === "dotacion")?.texto ?? "",
    /^Dotación sugerida para enero, según la demanda de visitas: gasfíter 3 jornadas al mes \(~1,9 visitas a la semana\)\.$/,
  );
});

test("antecedente para el técnico solo si es relevante, y el aviso al cliente sin datos de otros", () => {
  const casos = [
    caso(5, { unidad: "805" }),
    caso(10, { unidad: "905" }),
    caso(20, { unidad: "1005" }),
    caso(25, { unidad: "1105" }),
    caso(10, { unidad: "301", partida: "Luz" }),
    caso(40, { unidad: "301", partida: "Luz" }),
  ];
  const p = armarPatrones(casos, CONFIG, AHORA);
  const enFoco = { proyecto: "P1", unidad: "1204", partida: "Agua" };
  assert.deepEqual(antecedenteParaTecnico(p, enFoco), {
    frase:
      "Antecedente del edificio: 4 casos de agua en los pisos 8 a 11 en los últimos 25 días, en la misma vertical (posible causa común): revisa el shaft y lleva cámara.",
    regla: {
      id: "patron_foco",
      texto: "≥ 4 casos del mismo rubro en ≤ 5 pisos seguidos en 45 días",
    },
  });
  const aviso = avisoParaCliente(p, enFoco);
  assert.ok(aviso);
  // Nunca cuántos, dónde ni quiénes.
  assert.doesNotMatch(aviso.frase, /\d|piso|depto|vertical/i);
  assert.equal(aviso.regla.id, "patron_foco");
  // Fuera del foco (piso 14, otro rubro u otro proyecto): ni antecedente de foco ni aviso.
  assert.equal(avisoParaCliente(p, { ...enFoco, unidad: "1404" }), null);
  assert.equal(avisoParaCliente(p, { ...enFoco, partida: "Luz" }), null);
  assert.equal(antecedenteParaTecnico(p, { ...enFoco, proyecto: "P9" }), null);
  // Unidad con reclamos anteriores.
  assert.equal(
    antecedenteParaTecnico(p, { proyecto: "P1", unidad: "301", partida: "Luz" })?.regla.id,
    "patron_repetida",
  );
  // Nada relevante: null (la ficha no dice nada).
  assert.equal(antecedenteParaTecnico(p, { proyecto: "P1", unidad: "1501", partida: "Luz" }), null);
});

test("el historial del demo tiene patrones distintos por proyecto", () => {
  const p = armarPatrones(HISTORIAL, CONFIG_PATRONES, AHORA);
  const principal = (proyecto: string) =>
    p.concentraciones.find((c) => c.proyecto === proyecto)?.rubro;
  assert.equal(principal("Edificio Mirador Ñuñoa"), "agua y humedad");
  assert.equal(principal("Edificio Parque Providencia"), "electricidad");
  assert.equal(principal("Condominio Los Robles, Chicureo"), "ventanas");
  const mirador = p.proyectos.find((x) => x.proyecto === "Edificio Mirador Ñuñoa");
  assert.equal(mirador?.focos[0]?.columna, "04");
  assert.deepEqual(mirador.focos[0].pisos, { desde: 8, hasta: 11 });
  // El reclamo de /llamada?prueba (Mirador 1204, agua) cae en el foco: el técnico y el cliente lo saben.
  const prueba = {
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "1204",
    partida: "Red de agua potable y desagües",
  };
  assert.equal(antecedenteParaTecnico(p, prueba)?.regla.id, "patron_foco");
  assert.ok(avisoParaCliente(p, prueba));
  const providencia = p.proyectos.find((x) => x.proyecto === "Edificio Parque Providencia");
  assert.equal(providencia?.rubros[0]?.tendencia, "sube");
  assert.ok(providencia.repetidas.some((r) => r.unidad === "1206"));
});

test("/panel muestra la sección de patrones aparte, sin scripts y con el texto escapado", () => {
  const panel = armarPanel(HISTORIAL);
  const sin = paginaPanel("Inmo", { panel, cierres: [] });
  assert.doesNotMatch(sin, /Patrones y recomendaciones/);
  const html = paginaPanel("Inmo", {
    panel,
    cierres: [],
    patrones: armarPatrones(HISTORIAL, CONFIG_PATRONES, AHORA),
  });
  assert.match(html, /<h2>Patrones y recomendaciones/);
  assert.ok(html.includes("Edificio Mirador Ñuñoa, pisos 8–11: 5 casos de agua y humedad"));
  assert.ok(html.includes("priorizar electricista en la dotación de enero"));
  assert.ok(html.includes("Regla: ≥ 4 casos del mismo rubro"));
  assert.doesNotMatch(html, /<script/);
  // La sección del panel original sigue igual, antes de la nueva.
  assert.ok(html.indexOf("Decisiones sugeridas") < html.indexOf("Patrones y recomendaciones"));
  const raro = armarPatrones(
    [caso(1, { proyecto: "<b>P</b>" }), caso(2, { proyecto: "<b>P</b>" })],
    CONFIG,
    AHORA,
  );
  assert.ok(!seccionPatrones(raro).includes("<b>P</b>"));
});
