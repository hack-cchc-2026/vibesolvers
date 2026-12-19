import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { HISTORIAL } from "../src/datos/historial.ts";
import { CONFIG_RETENCIONES } from "../src/datos/retenciones.ts";
import { armarCierre, type ReclamoConDecision } from "../src/dominio/cierre.ts";
import { casoDeReclamo, type CasoPanel } from "../src/dominio/panel.ts";
import { Traza } from "../src/dominio/traza.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import {
  armarRetenciones,
  clp,
  contratoDe,
  costoImputable,
  decidir,
  estadoContrato,
  eventoRetencion,
  REGLAS_RETENCION,
  type ConfigRetenciones,
  type Contrato,
} from "../src/dominio/retenciones.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

const CONTRATO: Contrato = {
  proyecto: "P1",
  subcontratista: "Sub A",
  monto: 62_000_000,
  retencion: 0.05,
  recepcion: "2025-06-30",
  libera_anios: 2,
};

const CONFIG: ConfigRetenciones = {
  contratos: [CONTRATO],
  costos: { Grifería: { visita: 45_000, reparacion: 140_000 } },
  costoPorDefecto: { visita: 50_000, reparacion: 100_000 },
};

let n = 0;
function caso(c: Partial<CasoPanel>): CasoPanel {
  n++;
  return {
    id: `C-${String(n)}`,
    creado: AHORA.toISOString(),
    proyecto: "P1",
    partida: "Grifería",
    subcontratista: "Sub A",
    canal: "voz",
    primera_respuesta_min: 0,
    resuelto_en_llamada: false,
    causa: "falla_construccion",
    corregido: false,
    vigente: true,
    nota: null,
    ...c,
  };
}

const repetir = (k: number, c: Partial<CasoPanel> = {}) => Array.from({ length: k }, () => caso(c));

test("clp: pesos chilenos con punto de miles y sin decimales", () => {
  assert.equal(clp(1_240_000), "$1.240.000");
  assert.equal(clp(0), "$0");
  assert.equal(clp(999), "$999");
  assert.equal(clp(1000), "$1.000");
  assert.equal(clp(3_099_999.6), "$3.100.000");
  assert.equal(clp(-940_000), "-$940.000");
});

test("decidir: retiene hasta la retención disponible y cobra la diferencia", () => {
  assert.deepEqual(decidir(1_240_000, 3_100_000), {
    tipo: "retener",
    retener: 1_240_000,
    cobrar: 0,
    liberar: 1_860_000,
  });
  // El tope: nunca se retiene más de lo disponible.
  assert.deepEqual(decidir(2_840_000, 1_900_000), {
    tipo: "retener_y_cobrar",
    retener: 1_900_000,
    cobrar: 940_000,
    liberar: 0,
  });
  assert.equal(decidir(500_000, 0).tipo, "cobrar");
  assert.equal(decidir(500_000, 0).cobrar, 500_000);
  assert.deepEqual(decidir(0, 3_100_000), {
    tipo: "liberar",
    retener: 0,
    cobrar: 0,
    liberar: 3_100_000,
  });
  assert.equal(decidir(0, 0).tipo, "nada");
  assert.equal(decidir(3_100_000, 3_100_000).tipo, "retener");
});

test("solo se imputa lo confirmado como falla en /cierre y con garantía vigente", () => {
  const casos = [
    ...repetir(2), // confirmados: 2 × (45.000 + 140.000)
    caso({ causa: null }), // lo dijo el agente, sin cierre: no cuenta
    caso({ causa: "mal_uso" }),
    caso({ causa: "mantencion" }),
    caso({ causa: null, resuelto_en_llamada: true }),
    caso({ vigente: false }), // confirmado pero fuera de plazo
    caso({ partida: "Otra" }), // sin costo configurado: el por defecto
  ];
  assert.equal(REGLAS_RETENCION.soloVigentes, true);
  assert.equal(costoImputable(casos, CONFIG), 2 * 185_000 + 150_000);
  const e = estadoContrato(CONTRATO, casos, CONFIG, AHORA);
  assert.equal(e.reclamos, 8);
  assert.equal(e.confirmados, 4);
  assert.equal(e.imputables, 3);
  assert.equal(e.fueraDePlazo, 1);
  assert.equal(e.descartados, 2);
  assert.equal(e.sinCerrar, 1);
  assert.equal(e.resueltosEnLlamada, 1);
  assert.equal(e.retenido, 3_100_000);
  assert.equal(e.libera, "2027-06-30");
  assert.equal(e.liberada, false);
  assert.equal(e.decision.tipo, "retener");
  assert.equal(e.decision.retener, 520_000);
  assert.match(
    e.decision.texto,
    /^Retener \$520\.000 de la liquidación de Sub A en P1: 8 reclamos de su partida, 4 confirmados como falla en \/cierre; costo imputable estimado \$520\.000 ≤ retención disponible \$3\.100\.000\.$/,
  );
  assert.match(e.decision.porque, /Solo cuenta lo confirmado por el técnico en \/cierre/);
  assert.match(e.decision.porque, /1 sin cerrar \(lo que dijo el agente aún no cuenta\)/);
  assert.match(e.decision.porque, /1 fuera de plazo/);
});

test("sin fallas confirmadas se libera; con la retención ya liberada se cobra aparte", () => {
  const limpio = estadoContrato(CONTRATO, [caso({ causa: "mal_uso" })], CONFIG, AHORA);
  assert.equal(limpio.decision.tipo, "liberar");
  assert.match(limpio.decision.texto, /^Liberar la retención de Sub A en P1 \(\$3\.100\.000\)/);

  const viejo = { ...CONTRATO, recepcion: "2019-08-20" };
  const cobrar = estadoContrato(viejo, repetir(2), CONFIG, AHORA);
  assert.equal(cobrar.liberada, true);
  assert.equal(cobrar.disponible, 0);
  assert.equal(cobrar.decision.tipo, "cobrar");
  assert.equal(cobrar.decision.cobrar, 370_000);
  assert.equal(estadoContrato(viejo, [], CONFIG, AHORA).decision.tipo, "nada");
});

test("el costo que supera la retención: retener todo y cobrar la diferencia", () => {
  const chico = { ...CONTRATO, monto: 6_000_000 }; // retiene 300.000
  const e = estadoContrato(chico, repetir(3), CONFIG, AHORA);
  assert.equal(e.costo, 555_000);
  assert.equal(e.decision.tipo, "retener_y_cobrar");
  assert.equal(e.decision.retener, 300_000);
  assert.equal(e.decision.cobrar, 255_000);
  assert.match(e.decision.texto, /cobrarle \$255\.000 de diferencia/);
  assert.match(e.decision.texto, /\$555\.000 > retención disponible \$300\.000/);
});

test("el total no usa la retención de un proyecto para pagar el costo de otro", () => {
  const config: ConfigRetenciones = {
    ...CONFIG,
    contratos: [
      { ...CONTRATO, monto: 6_000_000 }, // P1: retiene 300.000
      { ...CONTRATO, proyecto: "P2" }, // P2: retiene 3.100.000, sin fallas
    ],
  };
  const r = armarRetenciones(repetir(3), config, AHORA);
  const [sub] = r.subcontratistas;
  assert.ok(sub);
  assert.equal(sub.contratos.length, 2);
  assert.equal(sub.decision.tipo, "retener_y_cobrar");
  assert.equal(sub.decision.retener, 300_000);
  assert.equal(sub.decision.cobrar, 255_000);
  assert.match(
    sub.decision.texto,
    /en P1 el costo \(\$555\.000\) supera la retención disponible \(\$300\.000\)/,
  );
  assert.equal(r.totales.retener, 300_000);
  assert.equal(r.totales.cobrar, 255_000);
  assert.equal(contratoDe(r, caso({ proyecto: "P2" }))?.decision.tipo, "liberar");
  assert.equal(contratoDe(r, caso({ subcontratista: "Nadie" })), null);
});

test("lo corregido en /cierre manda: la falla se le imputa a quien ejecutó la partida corregida", () => {
  const reclamo: ReclamoConDecision & { decision: { vigente: boolean } } = {
    id: "REC-1001",
    creado: AHORA.toISOString(),
    nombre_cliente: "Pedro",
    telefono_contacto: null,
    proyecto: "Edificio Parque Providencia",
    unidad: "304",
    categoria: "gasfiteria",
    descripcion: "Gotea la llave",
    urgencia: "media",
    diagnostico: null,
    resuelto_en_llamada: false,
    decision: {
      partida: { id: "griferia_sanitarios", nombre: "Grifería y artefactos sanitarios" },
      responsable: { tipo: "subcontratista", nombre: "Gasfitería Los Aromos" },
      vigente: true,
    },
  };
  const costoDe = (c: CasoPanel, empresa: string) =>
    armarRetenciones([c], CONFIG_RETENCIONES, AHORA).subcontratistas.find(
      (s) => s.subcontratista === empresa,
    )?.costo ?? -1;
  // Sin cierre, lo que dijo el agente no mueve plata.
  const abierto = casoDeReclamo(reclamo, undefined, DATOS_GARANTIA);
  assert.equal(costoDe(abierto, "Gasfitería Los Aromos"), 0);

  const cerrar = (cuerpo: Record<string, unknown>) =>
    casoDeReclamo(
      reclamo,
      armarCierre(reclamo, null, { por_nombre: "X", resuelto: true, ...cuerpo }, AHORA, {
        id: "CIE-701",
        partidas: DATOS_GARANTIA.partidas.map(({ id, nombre }) => ({ id, nombre })),
      }),
      DATOS_GARANTIA,
    );
  const confirmado = cerrar({ causa: "falla_construccion", partida_id: "griferia_sanitarios" });
  assert.equal(costoDe(confirmado, "Gasfitería Los Aromos"), 185_000);
  // El técnico lo descarta por mal uso: no se imputa.
  const malUso = cerrar({ causa: "mal_uso", partida_id: "griferia_sanitarios" });
  assert.equal(costoDe(malUso, "Gasfitería Los Aromos"), 0);
  // El técnico corrige la partida a electricidad: el costo pasa al eléctrico.
  const electrico = cerrar({ causa: "falla_construccion", partida_id: "electrico" });
  assert.equal(costoDe(electrico, "Gasfitería Los Aromos"), 0);
  assert.equal(costoDe(electrico, "Electro Quillay"), 165_000);
});

test("los datos del demo: cada subcontrato tiene contrato y cada partida subcontratada su costo", () => {
  for (const p of DATOS_GARANTIA.proyectos)
    for (const s of p.subcontratos) {
      const empresa = DATOS_GARANTIA.subcontratistas.find(
        (x) => x.id === s.subcontratista,
      )?.empresa;
      assert.ok(
        CONFIG_RETENCIONES.contratos.some(
          (c) => c.proyecto === p.proyecto && c.subcontratista === empresa,
        ),
        `${p.proyecto} / ${String(empresa)}`,
      );
      const partida = DATOS_GARANTIA.partidas.find((x) => x.id === s.partida);
      assert.ok(partida && CONFIG_RETENCIONES.costos[partida.nombre], s.partida);
    }
});

test("el historial del demo: Gasfitería Los Aromos retiene, Puelche además se cobra", () => {
  const r = armarRetenciones(HISTORIAL, CONFIG_RETENCIONES, AHORA);
  const aromos = r.subcontratistas.find((s) => s.subcontratista === "Gasfitería Los Aromos");
  assert.equal(aromos?.decision.tipo, "retener");
  assert.ok(aromos.decision.retener > 0);
  assert.ok(aromos.fueraDePlazo > 0, "Los Robles ya no está en garantía de instalaciones");
  const puelche = r.subcontratistas.find(
    (s) => s.subcontratista === "Impermeabilizaciones Puelche",
  );
  assert.equal(puelche?.decision.tipo, "retener_y_cobrar");
  assert.ok(r.subcontratistas.some((s) => s.decision.tipo === "liberar"));
  // Los Robles ya liberó la retención.
  assert.ok(
    r.subcontratistas.every((s) =>
      s.contratos.every((c) => c.proyecto !== "Condominio Los Robles, Chicureo" || c.liberada),
    ),
  );
});

test("el evento de la traza: una regla recalculó la decisión de retención, con sus montos", async () => {
  const e = estadoContrato({ ...CONTRATO, monto: 6_000_000 }, repetir(3), CONFIG, AHORA);
  const ev = eventoRetencion(e, "REC-1001");
  assert.equal(ev.actor, "regla");
  assert.equal(ev.tipo, "decision_retencion");
  assert.equal(ev.reclamo_id, "REC-1001");
  assert.match(
    ev.resumen,
    /^Retención de Sub A en P1: retener todo y cobrar la diferencia \(costo imputable \$555\.000, retención disponible \$300\.000\)$/,
  );
  assert.equal(ev.regla?.id, "retencion_imputacion");
  const guardado = await new Traza(almacenEnMemoria()).registrar(ev, AHORA);
  assert.equal(guardado.tipo, "decision_retencion");
  assert.equal(guardado.datos.retener_clp, 300_000);
  assert.equal(guardado.datos.cobrar_clp, 255_000);
  assert.equal(guardado.datos.decision, "retener_y_cobrar");
});
