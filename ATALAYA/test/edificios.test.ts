// El mantenedor de edificios del modo producción: quién puede cambiarlos, qué datos valen y cómo se
// vuelven el catálogo del agente, sin caer nunca en los datos del demo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { ErrorDeDatos } from "../src/dominio/agenda.ts";
import {
  accionEdificios,
  catalogoDeEdificios,
  leerNumeros,
  type Edificio,
  type RepositorioEdificios,
} from "../src/dominio/edificios.ts";
import { ErrorDePermiso } from "../src/dominio/gobernanza.ts";
import { decidirSalida } from "../src/dominio/salida.ts";

const AHORA = new Date("2026-12-19T12:00:00Z");

const numeros = (e: Edificio | undefined) => e?.departamentos.map((d) => d.numero);

/** Un repositorio en memoria con la misma forma que el de D1. */
function repoEnMemoria(): RepositorioEdificios & { datos: Edificio[] } {
  let siguiente = 1;
  const datos: Edificio[] = [];
  return {
    datos,
    listar: () => Promise.resolve(structuredClone(datos)),
    crearEdificio(nombre, direccion) {
      datos.push({ id: siguiente++, nombre, direccion, departamentos: [] });
      return Promise.resolve();
    },
    borrarEdificio(id) {
      datos.splice(
        datos.findIndex((e) => e.id === id),
        1,
      );
      return Promise.resolve();
    },
    crearDepartamentos(edificioId, numeros, entrega) {
      const e = datos.find((x) => x.id === edificioId);
      for (const numero of numeros)
        if (e && !e.departamentos.some((d) => d.numero === numero))
          e.departamentos.push({ id: siguiente++, numero, entrega });
      return Promise.resolve();
    },
    borrarDepartamento(id) {
      for (const e of datos) e.departamentos = e.departamentos.filter((d) => d.id !== id);
      return Promise.resolve();
    },
  };
}

test("los números de departamento aceptan rangos y rechazan lo que no es número", () => {
  assert.deepEqual(leerNumeros("101-103, 201 105"), [101, 102, 103, 105, 201]);
  assert.throws(() => leerNumeros("abc"), ErrorDeDatos);
  assert.throws(() => leerNumeros("110-101"), ErrorDeDatos);
  assert.throws(() => leerNumeros("1-600"), ErrorDeDatos);
  assert.throws(() => leerNumeros(""), ErrorDeDatos);
});

test("solo la jefatura cambia los edificios, sin nombres repetidos", async () => {
  const repo = repoEnMemoria();
  await assert.rejects(
    accionEdificios(repo, "ejecutivo", { accion: "crear_edificio", nombre: "Torre Sur" }, AHORA),
    ErrorDePermiso,
  );
  await accionEdificios(
    repo,
    "jefatura",
    { accion: "crear_edificio", nombre: "Torre Sur", direccion: "Av. Sur 100" },
    AHORA,
  );
  await assert.rejects(
    accionEdificios(repo, "jefatura", { accion: "crear_edificio", nombre: "torre sur" }, AHORA),
    ErrorDeDatos,
  );
  await assert.rejects(
    accionEdificios(
      repo,
      "jefatura",
      { accion: "crear_departamentos", edificio_id: 1, numeros: "101", entrega: "19/12/2026" },
      AHORA,
    ),
    ErrorDeDatos,
  );
  await accionEdificios(
    repo,
    "jefatura",
    { accion: "crear_departamentos", edificio_id: 1, numeros: "101-102", entrega: "2026-03-01" },
    AHORA,
  );
  assert.deepEqual(numeros(repo.datos.at(0)), [101, 102]);
  const id = repo.datos.at(0)?.departamentos.at(0)?.id;
  await accionEdificios(repo, "jefatura", { accion: "borrar_departamento", id }, AHORA);
  assert.deepEqual(numeros(repo.datos.at(0)), [102]);
  await accionEdificios(repo, "jefatura", { accion: "borrar_edificio", id: 1 }, AHORA);
  assert.equal(repo.datos.length, 0);
});

test("el catálogo de producción sale de los edificios propios y nunca del demo", () => {
  const vacio = catalogoDeEdificios([], null);
  assert.deepEqual(vacio.proyectos, []);
  assert.deepEqual(vacio.equipo, []);
  const propio = catalogoDeEdificios(
    [
      {
        id: 1,
        nombre: "Torre Sur",
        direccion: "Av. Sur 100",
        departamentos: [{ id: 2, numero: 101, entrega: "" }],
      },
    ],
    null,
  );
  assert.deepEqual(propio.proyectos, ["Torre Sur"]);
  assert.equal(propio.direcciones["Torre Sur"], "Av. Sur 100");
  assert.deepEqual(propio.unidades?.["Torre Sur"], [101]);
});

test("en producción los avisos salen en todos los edificios propios", () => {
  const g = {
    modo: "produccion" as const,
    pausas: [],
    edificios_piloto: [],
    telefonia_verificada: false,
  };
  // Sin telefonía verificada van a gestión manual, pero no quedan fuera por el edificio.
  assert.equal(decidirSalida(g, { proyecto: "Torre Sur" }).estado, "cola_manual");
});
