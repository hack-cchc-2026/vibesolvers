// El historial de llamadas (src/dominio/historial-llamadas.ts) con un repositorio en memoria en
// lugar de D1.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Conversaciones,
  HistorialLlamadas,
  type LlamadaGuardada,
  type RepositorioHistorial,
  type ResumenLlamada,
  type VinculosLlamada,
} from "../src/dominio/historial-llamadas.ts";
import { LlamadaEnVivo } from "../src/dominio/llamada.ts";
import type { PostLlamada } from "../src/dominio/postllamada.ts";
import type { NuevoEvento } from "../src/dominio/traza.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const T0 = new Date("2026-12-18T18:00:00Z");
const despues = (s: number) => new Date(T0.getTime() + s * 1000);

class RepoEnMemoria implements RepositorioHistorial {
  readonly filas = new Map<string, LlamadaGuardada>();
  guardados = 0;
  falla = false;

  guardar(l: LlamadaGuardada): Promise<void> {
    if (this.falla) return Promise.reject(new Error("D1 no responde"));
    this.guardados++;
    this.filas.set(l.id, structuredClone(l));
    return Promise.resolve();
  }
  deId(id: string): Promise<LlamadaGuardada | null> {
    return Promise.resolve(structuredClone(this.filas.get(id) ?? null));
  }
  porConversacion(c: string): Promise<LlamadaGuardada | null> {
    const f = [...this.filas.values()].find((x) => x.conversacion_id === c);
    return Promise.resolve(f ? structuredClone(f) : null);
  }
  ultimas(cuantas: number): Promise<ResumenLlamada[]> {
    return Promise.resolve(
      [...this.filas.values()]
        .sort((a, b) => b.inicio.localeCompare(a.inicio))
        .slice(0, cuantas)
        .map(({ transcripcion, ...r }) => ({ ...r, frases: transcripcion.length })),
    );
  }
}

/** Los vínculos de la traza: la llamada «pag-1» de /llamada es «conv_el» en ElevenLabs. */
function vinculos(alias: Record<string, string> = {}, reclamo: string | null = null) {
  const v: VinculosLlamada = {
    propia: (c) => Promise.resolve(Object.entries(alias).find(([, el]) => el === c)?.[0] ?? c),
    aliasDe: (p) => Promise.resolve(alias[p] ?? null),
    reclamoDeConversacion: () => Promise.resolve(reclamo),
  };
  return v;
}

function postLlamada(p: Partial<PostLlamada> = {}): PostLlamada {
  return {
    conversacion_id: "conv_widget",
    agente_id: "agente",
    duracion_s: 40,
    costo_creditos: null,
    llm: null,
    resumen: "La persona reporta una filtración en el baño.",
    exito: "success",
    turnos: [
      { rol: "agente", texto: "Hola, ¿en qué le ayudo?", segundo: 0 },
      { rol: "cliente", texto: "Se filtra el baño.", segundo: 4 },
    ],
    inicio: T0.toISOString(),
    reclamos: ["REC-1009"],
    consultas: [],
    termino: { razon: "", estado: "done", error: null, resultado_llamada: null, end_call: false },
    telefono: null,
    ...p,
  };
}

async function llamadaDePrueba(vivo: LlamadaEnVivo) {
  await vivo.evento({ tipo: "inicio", llamada_id: "pag-1", prueba: true }, T0);
  await vivo.evento({ tipo: "conectada", llamada_id: "pag-1" }, despues(2));
  const a = await vivo.evento(
    { tipo: "mensaje", llamada_id: "pag-1", fuente: "ai", texto: "Hola" },
    despues(3),
  );
  const b = await vivo.evento(
    { tipo: "mensaje", llamada_id: "pag-1", fuente: "user", texto: "Tengo humedad" },
    despues(6),
  );
  return [a, b] as const;
}

test("la llamada de /llamada se guarda con cada frase y al terminar, en una sola fila", async () => {
  const repo = new RepoEnMemoria();
  const h = new HistorialLlamadas(repo, vinculos({ "pag-1": "conv_el" }, "REC-1001"));
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  for (const r of await llamadaDePrueba(vivo)) {
    assert.ok(r.ok);
    assert.equal(await h.guardarEnVivo(r.llamada, despues(7)), null);
  }
  assert.equal(repo.filas.get("pag-1")?.fin, null);
  assert.equal(repo.filas.get("pag-1")?.transcripcion.length, 2);

  const fin = await vivo.evento({ tipo: "fin", llamada_id: "pag-1" }, despues(20));
  assert.ok(fin.ok);
  await h.guardarEnVivo(fin.llamada, despues(20));

  assert.equal(repo.filas.size, 1, "el upsert no duplica la llamada");
  assert.equal(repo.guardados, 3);
  const g = repo.filas.get("pag-1");
  assert.ok(g);
  assert.equal(g.origen, "pagina");
  assert.equal(g.conversacion_id, "conv_el");
  assert.equal(g.reclamo_id, "REC-1001");
  assert.equal(g.prueba, true);
  assert.equal(g.fin, despues(20).toISOString());
  assert.deepEqual(
    g.transcripcion.map((f) => [f.fuente, f.texto]),
    [
      ["agente", "Hola"],
      ["cliente", "Tengo humedad"],
    ],
  );
});

test("el webhook guarda la transcripción de ElevenLabs de una llamada por el widget", async () => {
  const repo = new RepoEnMemoria();
  const h = new HistorialLlamadas(repo, vinculos());
  assert.equal(await h.alRecibirPostLlamada(postLlamada(), despues(60)), null);
  const g = repo.filas.get("conv_widget");
  assert.ok(g);
  assert.equal(g.origen, "elevenlabs");
  assert.equal(g.reclamo_id, "REC-1009");
  assert.equal(g.inicio, T0.toISOString());
  assert.equal(g.fin, despues(40).toISOString());
  assert.equal(g.resumen, "La persona reporta una filtración en el baño.");
  assert.deepEqual(g.transcripcion, [
    { fuente: "agente", texto: "Hola, ¿en qué le ayudo?", t: "0 s" },
    { fuente: "cliente", texto: "Se filtra el baño.", t: "4 s" },
  ]);

  // El webhook repetido no duplica la fila.
  await h.alRecibirPostLlamada(postLlamada(), despues(90));
  assert.equal(repo.filas.size, 1);
});

test("el webhook de una llamada de /llamada completa su fila y no crea otra", async () => {
  const repo = new RepoEnMemoria();
  const h = new HistorialLlamadas(repo, vinculos({ "pag-1": "conv_el" }));
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  const [, b] = await llamadaDePrueba(vivo);
  assert.ok(b.ok);
  await h.guardarEnVivo(b.llamada, despues(7));

  await h.alRecibirPostLlamada(postLlamada({ conversacion_id: "conv_el" }), despues(60));
  assert.deepEqual([...repo.filas.keys()], ["pag-1"]);
  const g = repo.filas.get("pag-1");
  assert.ok(g);
  assert.equal(g.origen, "pagina");
  assert.equal(g.conversacion_id, "conv_el");
  assert.equal(g.resumen, "La persona reporta una filtración en el baño.");
  assert.equal(g.reclamo_id, "REC-1009");
  assert.equal(g.transcripcion.length, 2, "la transcripción de la página se conserva");

  // Una frase después del webhook no borra el resumen.
  await h.guardarEnVivo(b.llamada, despues(61));
  assert.equal(repo.filas.get("pag-1")?.resumen, "La persona reporta una filtración en el baño.");
});

test("si D1 falla, la llamada sigue y el error queda en la traza", async () => {
  const repo = new RepoEnMemoria();
  repo.falla = true;
  const eventos: NuevoEvento[] = [];
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  const c = new Conversaciones({
    historial: new HistorialLlamadas(repo, vinculos()),
    vivo,
    reclamoDe: () => Promise.resolve(null),
    trazador: {
      evento: (e) => {
        eventos.push(e);
        return Promise.resolve();
      },
    },
  });
  const [a] = await llamadaDePrueba(vivo);
  assert.ok(a.ok);
  await c.guardar(a.llamada, despues(3));
  await c.postLlamada(postLlamada(), despues(60));
  assert.equal(eventos.length, 2);
  assert.equal(eventos[0]?.tipo, "error");
  assert.match(eventos[0].resumen, /D1 no responde/);
});

test("la lista une las llamadas vivas y las guardadas sin repetir, la más nueva primero", async () => {
  const repo = new RepoEnMemoria();
  const vivo = new LlamadaEnVivo(almacenEnMemoria());
  const historial = new HistorialLlamadas(repo, vinculos());
  const c = new Conversaciones({
    historial,
    vivo,
    reclamoDe: () => Promise.resolve("REC-1001"),
    trazador: { evento: () => Promise.resolve() },
  });
  await historial.alRecibirPostLlamada(
    postLlamada({ inicio: despues(-3600).toISOString() }),
    despues(-3500),
  );
  const [, b] = await llamadaDePrueba(vivo);
  assert.ok(b.ok);
  await c.guardar(b.llamada, despues(7));

  const lista = await c.lista(despues(8));
  assert.deepEqual(
    lista.map((l) => [l.id, l.estado, l.frases]),
    [
      ["pag-1", "en_curso", 2],
      ["conv_widget", "terminada", 2],
    ],
  );
  assert.equal(lista[0]?.reclamo_id, "REC-1001");

  // En curso se lee del DO; terminada y podada del DO, se lee de D1.
  assert.equal((await c.una("pag-1", despues(8)))?.estado, "en_curso");
  const fin = await vivo.evento({ tipo: "fin", llamada_id: "pag-1" }, despues(10));
  assert.ok(fin.ok);
  await c.guardar(fin.llamada, despues(10));
  const sinDo = new Conversaciones({
    historial,
    vivo: new LlamadaEnVivo(almacenEnMemoria()),
    reclamoDe: () => Promise.resolve(null),
    trazador: { evento: () => Promise.resolve() },
  });
  const una = await sinDo.una("pag-1", despues(1000));
  assert.ok(una);
  assert.equal(una.estado, "terminada");
  assert.equal(una.transcripcion.length, 2);
  const v = await sinDo.ver(null, despues(1000));
  assert.deepEqual(
    v.llamadas?.map((l) => l.id),
    ["pag-1", "conv_widget"],
  );
});
