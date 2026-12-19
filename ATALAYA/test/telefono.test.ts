import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, reclamoDePrueba } from "../src/datos/demo.ts";
import { TODOS, type Consulta } from "../src/dominio/consultas.ts";
import { llamadaPara, proximoDiaHabil, vistaTelefono } from "../src/dominio/telefono.ts";
import { partesLocales } from "../src/dominio/tiempo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z"); // viernes 15:00 en Chile

function consulta(cambios: Partial<Consulta>): Consulta {
  return {
    id: "TEL-1",
    tecnico_id: "jorge",
    tecnico: "Jorge Pérez",
    reclamo_id: "REC-1001",
    inicio: "2026-12-19T12:00:00.000Z",
    estado: "sonando",
    simulada: false,
    creado: AHORA.toISOString(),
    contestada: null,
    resuelta: null,
    pregunta: "¿Puedes ir?",
    detalle: "",
    respuesta: null,
    dialogo: [],
    ...cambios,
  };
}

test("/tecnico muestra la última llamada real para ese técnico, o para cualquiera con «todos»", () => {
  const lista = [
    consulta({ id: "TEL-1", tecnico_id: "jorge" }),
    consulta({ id: "TEL-2", tecnico_id: "felipe" }),
    consulta({ id: "TEL-3", tecnico_id: "jorge", simulada: true }),
  ];
  assert.equal(llamadaPara(lista, "jorge")?.id, "TEL-1");
  assert.equal(llamadaPara(lista, "felipe")?.id, "TEL-2");
  assert.equal(llamadaPara(lista, TODOS)?.id, "TEL-2");
  assert.equal(llamadaPara(lista, "carolina"), null);
  assert.equal(llamadaPara([], TODOS), null);
});

test("la ficha de /tecnico trae la dirección del proyecto, y la despedida solo al terminar", () => {
  const reclamo = reclamoDePrueba(AHORA);
  const sonando = vistaTelefono(AHORA, consulta({}), reclamo, CATALOGO.direcciones);
  assert.equal(sonando.ahora, AHORA.toISOString());
  assert.equal(sonando.cierre, null);
  assert.deepEqual(sonando.reclamo, {
    nombre_cliente: "Pedro",
    proyecto: "Edificio Mirador Ñuñoa",
    unidad: "depto 1204",
    direccion: "Av. Irarrázaval 3450, Ñuñoa",
    descripcion: reclamo.descripcion,
    diagnostico: reclamo.diagnostico,
    urgencia: "alta",
    garantia:
      "Red de agua potable y desagües · 5 años, vigente hasta 2028-03-10 · responde Gasfitería Los Aromos",
    antecedente: null,
  });
  // Si la ficha de la llamada trae un antecedente del edificio (memoria de patrones), se muestra.
  const conAntecedente = consulta({
    antecedente: { frase: "Antecedente del edificio: …", regla: { id: "patron_foco", texto: "…" } },
  });
  assert.equal(
    vistaTelefono(AHORA, conAntecedente, reclamo, {}).reclamo?.antecedente,
    "Antecedente del edificio: …",
  );

  const aceptada = vistaTelefono(AHORA, consulta({ estado: "aceptada" }), reclamo, {});
  assert.equal(aceptada.reclamo?.direccion, null);
  assert.match(aceptada.cierre ?? "", /^Perfecto, gracias Jorge\./);
  const noPuede = vistaTelefono(AHORA, consulta({ estado: "no_puede" }), reclamo, {});
  assert.match(noPuede.cierre ?? "", /le busco otra hora/);

  const sinLlamada = vistaTelefono(AHORA, null, undefined, CATALOGO.direcciones);
  assert.deepEqual(
    { consulta: sinLlamada.consulta, cierre: sinLlamada.cierre, reclamo: sinLlamada.reclamo },
    { consulta: null, cierre: null, reclamo: null },
  );
});

test("la llamada de prueba propone el próximo día hábil: nunca hoy ni domingo", () => {
  // Viernes → sábado.
  const sabado = partesLocales(proximoDiaHabil(AHORA, 11));
  assert.deepEqual([sabado.dia, sabado.diaSemana, sabado.hora, sabado.minuto], [19, 6, 11, 0]);
  // Sábado → lunes (se salta el domingo).
  const lunes = partesLocales(proximoDiaHabil(new Date("2026-12-19T15:00:00Z"), 9));
  assert.deepEqual([lunes.dia, lunes.diaSemana, lunes.hora], [21, 1, 9]);
  // Casi medianoche del viernes en Chile (ya sábado en UTC): sigue siendo el sábado.
  const tarde = partesLocales(proximoDiaHabil(new Date("2026-12-19T02:30:00Z"), 11));
  assert.deepEqual([tarde.dia, tarde.diaSemana], [19, 6]);
});
