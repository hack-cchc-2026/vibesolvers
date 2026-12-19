// Clima y mudanza con reloj de prueba: datos vencidos y proveedor caído suspenden; una predicción
// aislada solo genera una tarea para administración; después de la lluvia, seguimiento solo a
// unidades con antecedentes; la mudanza se contacta 48 h después, y se omite o reprograma con motivo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { lecturaDePrueba } from "../src/datos/proactivo.ts";
import { decidirClima, FuenteOpenMeteo, lecturaOpenMeteo } from "../src/dominio/clima.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import {
  horaDelContacto,
  planificarMudanza,
  type ContextoMudanza,
  type Mudanza,
} from "../src/dominio/mudanza.ts";
import { SalidaControlada } from "../src/dominio/salida.ts";
import { Tareas } from "../src/dominio/tareas.ts";
import { partesLocales } from "../src/dominio/tiempo.ts";
import { aplicarProactivo, vistaProactivo } from "../src/transporte/proactivo.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const RELOJ = new Date("2026-12-21T12:00:00Z"); // lunes 9:00 en Chile
const UMBRAL = { mm_relevante: 10, probabilidad_min: 60, horas_anticipacion: 24 };
const ANTECEDENTES = new Map([["1204", "filtración en INC-1"]]);

test("clima vencido y proveedor caído: se suspende y se muestra la causa", () => {
  const vencido = decidirClima(
    "P",
    lecturaDePrueba("datos_vencidos", "Ñuñoa", RELOJ),
    null,
    UMBRAL,
    [],
    ANTECEDENTES,
    RELOJ,
  );
  assert.equal(vencido.estado, "suspendido");
  assert.match(vencido.causa, /Datos vencidos/);
  assert.equal(vencido.tarea, null);
  const caido = decidirClima("P", null, "timeout", UMBRAL, [], ANTECEDENTES, RELOJ);
  assert.equal(caido.estado, "suspendido");
  assert.match(caido.causa, /Proveedor caído: timeout/);
});

test("una predicción aislada solo genera una tarea preventiva para administración", () => {
  const d = decidirClima(
    "P",
    lecturaDePrueba("lluvia_pronosticada", "Ñuñoa", RELOJ),
    null,
    UMBRAL,
    ["fachada norte"],
    ANTECEDENTES,
    RELOJ,
  );
  assert.equal(d.estado, "preventiva");
  assert.match(d.tarea?.texto ?? "", /fachada norte.*1204/);
  assert.deepEqual(d.seguimiento, []);
  assert.match(d.causa, /sin reclamos, visitas ni llamadas/);
  const seco = decidirClima(
    "P",
    lecturaDePrueba("seco", "Ñuñoa", RELOJ),
    null,
    UMBRAL,
    [],
    ANTECEDENTES,
    RELOJ,
  );
  assert.equal(seco.estado, "sin_accion");
});

test("después de una lluvia observada: seguimiento solo a las unidades con antecedentes", () => {
  const d = decidirClima(
    "P",
    lecturaDePrueba("lluvia_observada", "Ñuñoa", RELOJ),
    null,
    UMBRAL,
    [],
    ANTECEDENTES,
    RELOJ,
  );
  assert.equal(d.estado, "seguimiento");
  assert.deepEqual(
    d.seguimiento.map((s) => s.unidad),
    ["1204"],
  );
});

test("el adaptador real lee Open-Meteo sin llamarlo en las pruebas", async () => {
  const horas = Array.from({ length: 48 }, (_, i) =>
    new Date(RELOJ.getTime() + (i - 24) * 3_600_000).toISOString().slice(0, 16),
  );
  const json = {
    hourly: {
      time: horas,
      precipitation: horas.map((_, i) => (i >= 30 && i < 36 ? 3 : 0)),
      precipitation_probability: horas.map((_, i) => (i >= 30 && i < 36 ? 90 : 5)),
    },
  };
  let pedido = "";
  const fuente = new FuenteOpenMeteo((url) => {
    pedido = url;
    return Promise.resolve(json);
  });
  const l = await fuente.leer({ latitud: -33.45, longitud: -70.6, nombre: "Ñuñoa" }, RELOJ);
  assert.match(pedido, /latitude=-33.45/);
  assert.equal(l.proveedor, "Open-Meteo");
  assert.equal(
    l.observado.reduce((s, v) => s + v.mm, 0),
    0,
  );
  assert.equal(
    l.pronostico.reduce((s, v) => s + v.mm, 0),
    18,
  );
  assert.equal(decidirClima("P", l, null, UMBRAL, [], ANTECEDENTES, RELOJ).estado, "preventiva");
  assert.throws(() => lecturaOpenMeteo({}, "Ñuñoa", RELOJ, 3), /sin datos horarios/);
});

const CTX: ContextoMudanza = {
  preferencia: { canal: "whatsapp", horario: "tarde" },
  autorizado: true,
  incidente_critico: false,
  caso_en_curso: null,
};

test("mudanza: una llamada 48 h después, en horario autorizado; el domingo pasa al lunes", () => {
  const p = planificarMudanza(
    { proyecto: "P", unidad: "1304", fecha: "2026-12-16", estado: "confirmada" },
    CTX,
    "Inmobiliaria Demo",
    RELOJ,
  );
  assert.equal(p.accion, "programar");
  const local = partesLocales(new Date(p.cuando));
  assert.deepEqual([local.dia, local.hora], [18, 16]);
  assert.equal(p.canal, "whatsapp");
  assert.match(p.mensaje, /¿Cómo estuvo la mudanza\?/);
  // Viernes 18 + 48 h = domingo 20: se llama el lunes 21.
  assert.equal(partesLocales(horaDelContacto("2026-12-18", "manana")).dia, 21);
});

test("mudanza sin fecha, aplazada, con rechazo, con caso en curso o con incidente crítico", () => {
  const m: Mudanza = { proyecto: "P", unidad: "1304", fecha: "2026-12-19", estado: "confirmada" };
  const plan = (extra: Partial<ContextoMudanza>, mm = m) =>
    planificarMudanza(mm, { ...CTX, ...extra }, "X", RELOJ);
  assert.match(plan({}, { ...m, fecha: null, estado: "sin_fecha" }).motivo, /Falta la fecha/);
  assert.equal(plan({}, { ...m, estado: "aplazada" }).accion, "reprogramar");
  assert.match(plan({ autorizado: false }).motivo, /exclusión/);
  assert.match(plan({ caso_en_curso: "INC-1" }).motivo, /no se duplica/);
  const critico = plan({ incidente_critico: true });
  assert.equal(critico.accion, "reprogramar");
  assert.match(critico.motivo, /incidente crítico/);
});

test("aplicar con reloj de prueba: tareas sin duplicar, nada sale, y la mudanza reprogramada cancela la anterior", async () => {
  const almacen = almacenEnMemoria();
  const vista = await vistaProactivo(almacen, RELOJ, "lluvia_pronosticada", "Inmobiliaria Demo");
  const mirador = vista.clima.find((c) => c.proyecto === "Edificio Mirador Ñuñoa");
  assert.equal(mirador?.estado, "preventiva");
  const planes = Object.fromEntries(vista.mudanzas.map((x) => [x.mudanza.unidad, x.plan.accion]));
  assert.deepEqual(planes, {
    "1304": "programar",
    "1104": "programar",
    "1004": "omitir",
    "1504": "reprogramar",
    "905": "omitir",
  });
  const a = await aplicarProactivo(almacen, "ejecutivo", {}, vista);
  const b = await aplicarProactivo(almacen, "ejecutivo", {}, vista);
  assert.ok((a.creadas as string[]).length >= 3);
  assert.deepEqual(b.creadas, []);
  assert.equal((await new SalidaControlada(almacen, new Gobernanza(almacen)).lista()).length, 0);
  // La mudanza del 1304 cambia de hora: la tarea anterior se cancela con motivo.
  const otra = {
    ...vista,
    mudanzas: vista.mudanzas.map((x) =>
      x.mudanza.unidad === "1304" && x.plan.accion === "programar"
        ? { ...x, plan: { ...x.plan, cuando: "2026-12-23T19:00:00.000Z" } }
        : x,
    ),
  };
  await aplicarProactivo(almacen, "ejecutivo", {}, otra);
  const tareas = (await new Tareas(almacen).lista()).filter(
    (t) => t.clave === "mudanza:Edificio Mirador Ñuñoa:1304",
  );
  assert.deepEqual(
    tareas.map((t) => t.estado),
    ["cancelada", "pendiente"],
  );
  assert.match(tareas[0]?.historial.at(-1)?.detalle ?? "", /Mudanza reprogramada/);
});
