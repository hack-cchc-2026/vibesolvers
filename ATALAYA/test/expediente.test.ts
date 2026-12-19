// Expediente de recupero: solo se cobra lo confirmado como falla de construcción con la garantía
// vigente; el costo se descuenta de la retención disponible y el resto se cobra aparte; si el
// cierre corrigió la partida, se le cobra a quien ejecutó la partida corregida. No envía nada.

import { test } from "node:test";
import assert from "node:assert/strict";
import { DATOS_GARANTIA } from "../src/datos/garantias.ts";
import { armarCierre, type Partida } from "../src/dominio/cierre.ts";
import {
  armarExpediente,
  expedienteEnMarkdown,
  type DatosExpediente,
} from "../src/dominio/expediente.ts";
import { evaluarGarantia, type ReclamoConGarantia } from "../src/dominio/garantias.ts";
import type { Visita } from "../src/dominio/tipos.ts";
import { paginaExpediente } from "../src/paginas/expediente.ts";
import { expedienteDe } from "../src/transporte/expedientes.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const PARTIDAS: Partida[] = DATOS_GARANTIA.partidas.map((p) => ({ id: p.id, nombre: p.nombre }));

function reclamo(proyecto: string, unidad: string, partida: string): ReclamoConGarantia {
  return {
    id: "REC-1001",
    creado: AHORA.toISOString(),
    nombre_cliente: "Pedro",
    telefono_contacto: null,
    proyecto,
    unidad,
    categoria: "gasfiteria",
    descripcion: "Gotea la llave del lavaplatos",
    urgencia: "media",
    diagnostico: "Gotea por la base",
    resuelto_en_llamada: false,
    conversacion: null,
    decision: evaluarGarantia(
      { proyecto, unidad, descripcion: "gotea la llave del lavaplatos", partida },
      DATOS_GARANTIA,
      AHORA,
    ),
  };
}

const VISITA: Visita = {
  id: "VIS-501",
  reclamo_id: "REC-1001",
  tecnico_id: "rodrigo",
  inicio: AHORA.toISOString(),
  fin: AHORA.toISOString(),
  creado: AHORA.toISOString(),
};

function datos(r: ReclamoConGarantia, cierre: Record<string, unknown> | null): DatosExpediente {
  return {
    reclamo: r,
    visita: VISITA,
    asignado: "Rodrigo Salas",
    cierre: cierre
      ? armarCierre(r, VISITA, cierre, AHORA, { id: "CIE-701", partidas: PARTIDAS })
      : null,
    eventos: [
      {
        hora: AHORA.toISOString(),
        actor: "agente_ia",
        tipo: "reclamo_registrado",
        resumen: "Registró",
      },
      { hora: AHORA.toISOString(), actor: "agente_ia", tipo: "tool_llamada", resumen: "Interno" },
    ],
    costo: { visita: 45_000, reparacion: 140_000 },
    ejecutor: "Gasfitería Los Aromos",
    constructora: "Constructora Cordillera Azul",
    contrato: { disponible: 100_000, liberada: false, libera: "2027-03-10" },
    inmobiliaria: "Inmobiliaria X",
  };
}

const R = reclamo("Edificio Mirador Ñuñoa", "depto 1204", "griferia_sanitarios");

test("sin cierre, el expediente queda incompleto: lo que dijo el agente no basta", () => {
  const e = armarExpediente(datos(R, null), AHORA);
  assert.equal(e.estado, "incompleto");
  assert.equal(e.cobro.a, null);
  assert.match(e.cobro.texto, /Falta el cierre/);
});

test("falla confirmada y vigente: retiene lo disponible y cobra el resto al ejecutor", () => {
  const e = armarExpediente(
    datos(R, { por_nombre: "Rodrigo Salas", causa: "falla_construccion", resuelto: true }),
    AHORA,
  );
  assert.equal(e.estado, "listo");
  assert.equal(e.cobro.a, "Gasfitería Los Aromos");
  assert.equal(e.cobro.retener, 100_000);
  assert.equal(e.cobro.cobrar, 85_000);
  assert.match(e.cobro.texto, /\$100\.000.*\$85\.000/);
  // La evidencia deja fuera los pasos internos.
  assert.deepEqual(
    e.evidencia.map((x) => x.resumen),
    ["Registró"],
  );
});

test("mal uso o garantía vencida: no se cobra, con la regla a la vista", () => {
  const malUso = armarExpediente(
    datos(R, { por_nombre: "Rodrigo Salas", causa: "mal_uso", resuelto: true }),
    AHORA,
  );
  assert.equal(malUso.estado, "no_se_cobra");
  assert.match(malUso.cobro.texto, /mal uso/);
  const vencida = reclamo("Condominio Los Robles, Chicureo", "casa 12", "griferia_sanitarios");
  assert.equal(vencida.decision?.vigente, false);
  const e = armarExpediente(
    datos(vencida, { por_nombre: "Rodrigo Salas", causa: "falla_construccion", resuelto: true }),
    AHORA,
  );
  assert.equal(e.estado, "no_se_cobra");
  assert.match(e.cobro.texto, /venció/);
});

test("si el cierre corrigió la partida, se cobra a quien ejecutó la partida corregida", () => {
  const cierre = armarCierre(
    R,
    VISITA,
    {
      por_nombre: "Rodrigo Salas",
      causa: "falla_construccion",
      resuelto: true,
      partida_id: "electrico",
    },
    AHORA,
    { id: "CIE-702", partidas: PARTIDAS },
  );
  const e = expedienteDe(
    "REC-1001",
    {
      reclamos: [R],
      visitas: [VISITA],
      cierres: [cierre],
      eventos: [],
      casos: [],
      equipo: [],
      inmobiliaria: "Inmobiliaria X",
    },
    AHORA,
  );
  assert.ok(e);
  assert.equal(e.cobro.a, "Electro Quillay");
  assert.equal(e.garantia?.partida, "Instalación eléctrica");
  assert.equal(
    expedienteDe(
      "REC-9999",
      {
        reclamos: [R],
        visitas: [],
        cierres: [],
        eventos: [],
        casos: [],
        equipo: [],
        inmobiliaria: "X",
      },
      AHORA,
    ),
    null,
  );
});

test("el Markdown y la página llevan el cobro, la regla y el relato citado", () => {
  const e = armarExpediente(
    datos(R, { por_nombre: "Rodrigo Salas", causa: "falla_construccion", resuelto: false }),
    AHORA,
  );
  assert.equal(e.estado, "incompleto");
  assert.match(e.cobro.texto, /puede crecer/);
  const md = expedienteEnMarkdown(e);
  assert.match(md, /# Expediente de recupero REC-1001/);
  assert.match(md, /## Quién paga/);
  assert.match(md, /«Gotea la llave del lavaplatos»/);
  const html = paginaExpediente(e);
  assert.match(html, /Expediente de recupero REC-1001/);
  assert.match(html, /REC-1001\.md/);
});
