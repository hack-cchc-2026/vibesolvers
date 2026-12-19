// Las acciones de operación que pasan por el Durable Object (gobernanza, reglas, bandeja): cada
// una revisa el permiso del actor en el servidor. AgendaDO solo delega aquí para no crecer.

import { REGLAS_INICIALES, reglasDeLaTool } from "../datos/reglas.ts";
import { ErrorDeDatos } from "../dominio/agenda.ts";
import { ErrorDePermiso, Gobernanza, PERMISOS } from "../dominio/gobernanza.ts";
import { citaRegla, Reglas } from "../dominio/reglas.ts";
import { SalidaControlada } from "../dominio/salida.ts";
import { aTexto } from "../dominio/texto.ts";
import type { Almacen } from "../dominio/tipos.ts";

/** Lo que devuelve una acción: ok con datos, o el error con su código HTTP (400 o 403). */
export type ResultadoAccion =
  { ok: true; [clave: string]: unknown } | { ok: false; error: string; status: 400 | 403 };

export function reglasDe(almacen: Almacen): Reglas {
  return new Reglas(almacen, REGLAS_INICIALES);
}

/** Las reglas vigentes que gobiernan una tool, citadas «id@vN» para la traza de cada intento. */
export async function citasDeTool(almacen: Almacen, ruta: string, ahora: Date): Promise<string[]> {
  const reglas = reglasDe(almacen);
  return Promise.all(
    reglasDeLaTool(ruta).map(async (id) => citaRegla(await reglas.vigente(id, ahora))),
  );
}

export function salidaDe(almacen: Almacen): SalidaControlada {
  return new SalidaControlada(almacen, new Gobernanza(almacen));
}

/** Convierte los errores esperados (permiso o datos) en una respuesta; el resto se lanza. */
export async function conPermisos(
  accion: () => Promise<Record<string, unknown>>,
): Promise<ResultadoAccion> {
  try {
    return { ok: true, ...(await accion()) };
  } catch (e) {
    if (e instanceof ErrorDePermiso) return { ok: false, error: e.message, status: 403 };
    if (e instanceof ErrorDeDatos) return { ok: false, error: e.message, status: 400 };
    throw e;
  }
}

/** Lo que muestra /gobernanza y devuelve /api/gobernanza. */
export async function vistaGobernanza(almacen: Almacen, ahora: Date) {
  return {
    estado: await new Gobernanza(almacen).estado(),
    reglas: await reglasDe(almacen).lista(ahora),
    bandeja: [...(await salidaDe(almacen).lista())].reverse(),
    permisos: PERMISOS,
  };
}

/** POST /api/gobernanza: cambiar modo, pausar, reanudar, publicar o restaurar una regla. */
export async function accionGobernanza(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  ahora: Date,
): Promise<ResultadoAccion> {
  const gobernanza = new Gobernanza(almacen);
  return conPermisos(async () => {
    const accion = aTexto(body.accion);
    if (accion === "cambiar_modo")
      return { estado: await gobernanza.cambiarModo(actor, body, ahora) };
    if (accion === "pausar") return { estado: await gobernanza.pausar(actor, body, ahora) };
    if (accion === "reanudar") {
      const estado = await gobernanza.reanudar(actor, body, ahora);
      // Al reanudar, los pendientes vencidos se revalidan y salen si ya corresponde.
      const procesados = await salidaDe(almacen).procesarPendientes(ahora);
      return { estado, procesados: procesados.length };
    }
    if (accion === "publicar_regla" || accion === "restaurar_regla") {
      const reglas = reglasDe(almacen);
      const version =
        accion === "publicar_regla"
          ? await reglas.publicar(actor, body, ahora)
          : await reglas.restaurar(actor, body, ahora);
      await gobernanza.registrar(
        {
          autor: version.autor === "inicial" ? "jefatura" : version.autor,
          accion,
          detalle: `${version.id} v${String(version.version)}${version.restaura ? ` (recupera v${String(version.restaura)})` : ""}`,
          motivo: version.motivo,
        },
        ahora,
      );
      return { version };
    }
    throw new ErrorDeDatos(`Acción desconocida: ${accion}`);
  });
}
