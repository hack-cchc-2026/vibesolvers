// La tabla de permisos editable: solo la jefatura la cambia, con motivo, el cambio queda en el
// registro, el servidor revisa con lo guardado y nadie le quita a la jefatura editar permisos.

import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { ErrorDeDatos } from "../src/dominio/agenda.ts";
import {
  ErrorDePermiso,
  exigirPermiso,
  fijarPermisos,
  Gobernanza,
  PERMISOS,
  permisosVigentes,
  type Accion,
  type MatrizPermisos,
} from "../src/dominio/gobernanza.ts";
import {
  cargarPermisos,
  editarPermisos,
  matrizDe,
  type PermisosGuardados,
  type RepositorioPermisos,
} from "../src/dominio/permisos.ts";
import { paginaGobernanza } from "../src/paginas/gobernanza.ts";
import { vistaGobernanza } from "../src/transporte/operacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");

afterEach(() => {
  fijarPermisos(PERMISOS);
});

function repoEnMemoria(): RepositorioPermisos & { guardado: PermisosGuardados | null } {
  const repo = {
    guardado: null as PermisosGuardados | null,
    leer: () => Promise.resolve(repo.guardado),
    guardar(p: PermisosGuardados) {
      repo.guardado = structuredClone(p);
      return Promise.resolve();
    },
  };
  return repo;
}

/** La tabla como la manda el formulario de /gobernanza. */
function cuerpo(m: MatrizPermisos, motivo = "Ajuste de la operación") {
  const acciones = Object.keys(m) as Accion[];
  return {
    accion: "editar_permisos",
    motivo,
    puede: acciones.flatMap((a) => m[a].actores.map((actor) => `${a}:${actor}`)),
    con_motivo: acciones.filter((a) => m[a].motivo),
  };
}

function con(
  m: MatrizPermisos,
  accion: Accion,
  cambio: { actores?: string[]; motivo?: boolean },
): MatrizPermisos {
  return { ...m, [accion]: { ...m[accion], ...cambio } };
}

test("solo la jefatura edita los permisos, y con motivo", async () => {
  const repo = repoEnMemoria();
  const g = new Gobernanza(almacenEnMemoria());
  const nueva = cuerpo(con(PERMISOS, "pausar_global", { actores: ["jefatura", "ejecutivo"] }));
  await assert.rejects(editarPermisos(repo, g, "ejecutivo", nueva, AHORA), ErrorDePermiso);
  await assert.rejects(
    editarPermisos(repo, g, "jefatura", { ...nueva, motivo: "" }, AHORA),
    ErrorDePermiso,
  );
  assert.equal(repo.guardado, null);
});

test("un cambio guardado cambia lo que el servidor permite y queda en el registro", async () => {
  const repo = repoEnMemoria();
  const almacen = almacenEnMemoria();
  const g = new Gobernanza(almacen);
  assert.throws(() => exigirPermiso("ejecutivo", "pausar_global", "x"), ErrorDePermiso);
  const r = await editarPermisos(
    repo,
    g,
    "jefatura",
    cuerpo(
      con(
        con(PERMISOS, "pausar_global", { actores: ["jefatura", "ejecutivo"] }),
        "coordinar_visita",
        { actores: ["ejecutivo"] },
      ),
    ),
    AHORA,
  );
  assert.equal(r.cambios.length, 2);
  assert.equal(exigirPermiso("ejecutivo", "pausar_global", "Lluvia").actor, "ejecutivo");
  assert.throws(() => exigirPermiso("agente", "coordinar_visita"), ErrorDePermiso);
  const ultimo = (await g.estado()).cambios.at(-1);
  assert.equal(ultimo?.accion, "editar_permisos");
  assert.equal(ultimo.autor, "jefatura");
  assert.equal(ultimo.motivo, "Ajuste de la operación");
  assert.match(ultimo.detalle, /Ejecutivo de postventa \+ pausar global/);
  // Al despertar de nuevo, el servidor carga lo guardado y no la lista del código.
  fijarPermisos(PERMISOS);
  await cargarPermisos(repo);
  assert.equal(exigirPermiso("ejecutivo", "pausar_global", "Lluvia").actor, "ejecutivo");
  // La página muestra la tabla vigente, no la del código.
  const html = paginaGobernanza("Altamira", await vistaGobernanza(almacen, AHORA));
  assert.ok(
    html.includes(
      'value="pausar_global:ejecutivo" aria-label="Ejecutivo de postventa: Pausar global" checked',
    ),
  );
});

test("nadie le quita a la jefatura el permiso de editar permisos", async () => {
  const repo = repoEnMemoria();
  const g = new Gobernanza(almacenEnMemoria());
  const sinJefatura = cuerpo(con(PERMISOS, "editar_permisos", { actores: ["ejecutivo"] }));
  await assert.rejects(editarPermisos(repo, g, "jefatura", sinJefatura, AHORA), ErrorDeDatos);
  assert.equal(repo.guardado, null);
  // Aunque lo guardado diga otra cosa (o llegue directo a D1), la jefatura sigue pudiendo, con motivo.
  const m = matrizDe({ acciones: [{ accion: "editar_permisos", motivo: false }], puede: [] });
  assert.deepEqual(m.editar_permisos, { actores: ["jefatura"], motivo: true });
});

test("lo guardado manda; una acción nueva del código parte con sus permisos del código", () => {
  const m = matrizDe({
    acciones: [
      { accion: "registrar_caso", motivo: true },
      { accion: "ya_no_existe", motivo: false },
    ],
    puede: [{ accion: "registrar_caso", actor: "ejecutivo" }],
  });
  assert.deepEqual(m.registrar_caso, { actores: ["ejecutivo"], motivo: true });
  assert.deepEqual(m.cambiar_modo.actores, PERMISOS.cambiar_modo.actores);
  assert.deepEqual(matrizDe(null).pausar_global.actores, ["jefatura"]);
  assert.equal(permisosVigentes(), PERMISOS);
});

test("datos que no son permisos se rechazan, y sin cambios no se guarda nada", async () => {
  const repo = repoEnMemoria();
  const g = new Gobernanza(almacenEnMemoria());
  const base = cuerpo(PERMISOS);
  await assert.rejects(
    editarPermisos(
      repo,
      g,
      "jefatura",
      { ...base, puede: [...base.puede, "volar:jefatura"] },
      AHORA,
    ),
    ErrorDeDatos,
  );
  await assert.rejects(
    editarPermisos(
      repo,
      g,
      "jefatura",
      { ...base, puede: [...base.puede, "reanudar:vecino"] },
      AHORA,
    ),
    ErrorDeDatos,
  );
  await assert.rejects(editarPermisos(repo, g, "jefatura", base, AHORA), /No cambiaste/);
  assert.equal(repo.guardado, null);
});
