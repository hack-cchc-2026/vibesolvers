import { test } from "node:test";
import assert from "node:assert/strict";
import { HISTORIAL } from "../src/datos/historial.ts";
import { armarCierre, type ReclamoConDecision } from "../src/dominio/cierre.ts";
import {
  alertaPara,
  armarPanel,
  casoDeReclamo,
  REGLAS,
  type CasoPanel,
} from "../src/dominio/panel.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

let n = 0;
function caso(c: Partial<CasoPanel>): CasoPanel {
  n++;
  return {
    id: `C-${n}`,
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
    ...c,
  };
}

const repetir = (k: number, c: Partial<CasoPanel>) => Array.from({ length: k }, () => caso(c));

test("regla de retención: 5 fallas en 2 proyectos → revisar antes de liquidar la retención", () => {
  const casos = [...repetir(3, { proyecto: "P1" }), ...repetir(2, { proyecto: "P2" })];
  const a = alertaPara("Sub A", "Grifería", casos);
  assert.equal(a?.nivel, "retencion");
  assert.equal(a.texto, "Sub A: 5 fallas de grifería en 2 proyectos");
  assert.match(a.accion, /retención/);
  assert.deepEqual(a.proyectos, ["P1", "P2"]);
  // La regla que se muestra es la que está en REGLAS, para que se pueda revisar.
  assert.ok(a.regla.includes(`≥ ${REGLAS.retencionFallas} fallas`));
});

test("5 fallas en un solo proyecto o 3 fallas: pedir revisión; 2 fallas: nada", () => {
  assert.equal(alertaPara("Sub A", "Grifería", repetir(5, {}))?.nivel, "revision");
  assert.equal(
    alertaPara("Sub A", "Grifería", repetir(3, {}))?.texto,
    "Sub A: 3 fallas de grifería en 1 proyecto",
  );
  assert.equal(alertaPara("Sub A", "Grifería", repetir(2, {})), null);
});

test("si casi todo es mal uso o mantención, la alerta dice que no es del subcontratista", () => {
  const casos = [
    ...repetir(2, { causa: "mal_uso" }),
    ...repetir(2, { causa: "mantencion" }),
    caso({}),
    ...repetir(3, { causa: null, resuelto_en_llamada: true }),
  ];
  const a = alertaPara("Sub A", "Ventanas", casos);
  assert.equal(a?.nivel, "uso");
  assert.equal(a.texto, "Sub A: 4 de 5 reclamos de ventanas son mal uso o mantención");
  // 2 de 4 cerrados son falla: ya no es «sobre todo mal uso».
  assert.equal(
    alertaPara("Sub A", "Ventanas", [...repetir(2, { causa: "mal_uso" }), ...repetir(2, {})]),
    null,
  );
});

test("armarPanel cuenta garantía, acierto, resueltos en la llamada y primera respuesta", () => {
  const p = armarPanel(
    [
      caso({}),
      caso({ corregido: true, causa: "mal_uso" }),
      caso({ causa: "mantencion" }),
      caso({ vigente: false }),
      caso({ causa: null, corregido: null, resuelto_en_llamada: true }),
      caso({ causa: null, corregido: null }),
      caso({ canal: "correo", corregido: null, primera_respuesta_min: 2880 }),
      caso({ canal: "correo", corregido: null, primera_respuesta_min: 1440, subcontratista: null }),
    ],
    1,
  );
  assert.equal(p.total, 8);
  assert.equal(p.enVivo, 1);
  assert.deepEqual(p.resueltosEnLlamada, { n: 1, deVoz: 6 });
  assert.deepEqual(p.acierto, { n: 3, de: 4 });
  assert.deepEqual(p.garantia, {
    cubiertas: 3,
    fueraDePlazo: 1,
    malUso: 1,
    mantencion: 1,
    sinCerrar: 1,
  });
  assert.deepEqual(p.primeraRespuesta, { voz: 0, correo: 2160 });
  assert.deepEqual(
    p.subcontratistas.map((s) => [s.nombre, s.casos, s.fallas, s.corregidas, s.nivel]),
    [["Sub A", 7, 3, 1, "revision"]],
  );
  assert.deepEqual(p.proyectos[0]?.partidas, [{ partida: "Grifería", casos: 8 }]);
});

test("el historial del demo muestra la retención de grifería y que la mitad se resuelve en la llamada", () => {
  const p = armarPanel(HISTORIAL);
  const [primera] = p.alertas;
  assert.equal(primera?.nivel, "retencion");
  assert.equal(primera.texto, "Sanitarios Quillay: 7 fallas de grifería en 2 proyectos");
  assert.ok(p.alertas.some((a) => a.nivel === "revision" && a.partida === "Impermeabilización"));
  assert.ok(p.alertas.some((a) => a.nivel === "uso" && a.partida === "Ventanas de aluminio"));
  assert.ok(p.alertas.some((a) => a.nivel === "uso" && a.partida === "Yeso y pintura"));
  // Eléctrica: 2 fallas, sin alerta.
  assert.equal(p.subcontratistas.find((s) => s.nombre === "Eléctrica Coihue")?.nivel, null);
  assert.equal(p.resueltosEnLlamada.n * 2, p.resueltosEnLlamada.deVoz);
  assert.ok((p.primeraRespuesta.correo ?? 0) >= 2 * 1440);
  assert.equal(p.primeraRespuesta.voz, 0);
  assert.equal(p.proyectos.length, 3);
});

test("casoDeReclamo: un reclamo en vivo cuenta con lo corregido en su cierre", () => {
  const reclamo: ReclamoConDecision & { decision: { vigente: boolean } } = {
    id: "REC-1001",
    creado: AHORA.toISOString(),
    nombre_cliente: "Pedro",
    telefono_contacto: null,
    proyecto: "P1",
    unidad: "1204",
    categoria: "humedad",
    descripcion: "Mancha",
    urgencia: "alta",
    diagnostico: null,
    resuelto_en_llamada: false,
    decision: {
      partida: { id: "impermeabilizacion", nombre: "Impermeabilización" },
      responsable: { tipo: "subcontratista", nombre: "Sub B" },
      vigente: true,
    },
  };
  const abierto = casoDeReclamo(reclamo, undefined);
  assert.equal(abierto.partida, "Impermeabilización");
  assert.equal(abierto.subcontratista, "Sub B");
  assert.equal(abierto.causa, null);
  assert.equal(abierto.corregido, null);
  assert.equal(abierto.primera_respuesta_min, 0);
  const cierre = armarCierre(
    reclamo,
    null,
    { por_nombre: "X", resuelto: true, causa: "mal_uso", partida_id: "pintura" },
    AHORA,
    { id: "CIE-701", partidas: [{ id: "pintura", nombre: "Yeso y pintura" }] },
  );
  const cerrado = casoDeReclamo(reclamo, cierre);
  assert.equal(cerrado.partida, "Yeso y pintura");
  assert.equal(cerrado.causa, "mal_uso");
  assert.equal(cerrado.corregido, true);
  const { decision: _, ...sinDecision } = reclamo;
  const sinGarantia = casoDeReclamo(sinDecision, undefined);
  assert.equal(sinGarantia.partida, "humedad");
  assert.equal(sinGarantia.subcontratista, null);
  assert.equal(sinGarantia.vigente, true);
});
