// Las acciones de operación que pasan por el Durable Object (gobernanza, reglas, bandeja): cada
// una revisa el permiso del actor en el servidor. AgendaDO solo delega aquí para no crecer.

import { REGLAS_INICIALES, reglasDeLaTool } from "../datos/reglas.ts";
import { ErrorDeDatos } from "../dominio/agenda.ts";
import {
  ErrorDePermiso,
  exigirPermiso,
  Gobernanza,
  permisosVigentes,
} from "../dominio/gobernanza.ts";
import { telefonoOculto, type ProveedorSalida } from "../dominio/mensajeria.ts";
import { protocolosVigentes } from "../dominio/protocolos.ts";
import { citaRegla, Reglas } from "../dominio/reglas.ts";
import { type AlEnviar, SalidaControlada } from "../dominio/salida.ts";
import { aTexto, texto } from "../dominio/texto.ts";
import type { Almacen } from "../dominio/tipos.ts";
import { normalizarTelefono } from "../dominio/validacion.ts";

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

/**
 * La salida controlada; con `proveedor` (Twilio configurado), lo autorizado sale de verdad. Con
 * `alEnviar`, lo que cuenta como enviado se publica además en el chat del destinatario.
 */
export function salidaDe(
  almacen: Almacen,
  proveedor: ProveedorSalida | null = null,
  alEnviar: AlEnviar | null = null,
): SalidaControlada {
  return new SalidaControlada(almacen, new Gobernanza(almacen), proveedor, alEnviar);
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
export async function vistaGobernanza(
  almacen: Almacen,
  ahora: Date,
  proveedor: ProveedorSalida | null = null,
) {
  return {
    estado: await new Gobernanza(almacen).estado(),
    reglas: await reglasDe(almacen).lista(ahora),
    bandeja: [...(await salidaDe(almacen).lista())].reverse(),
    permisos: permisosVigentes(),
    protocolos: protocolosVigentes(),
    proveedor: proveedor ? { nombre: proveedor.nombre, canales: [...proveedor.canales] } : null,
  };
}

/**
 * Prueba del proveedor con un destinatario interno (jefatura, con motivo), antes de marcar la
 * telefonía verificada. No corre en modo demo (ahí nada sale) y respeta la pausa global.
 */
async function probarProveedor(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  proveedor: ProveedorSalida | null,
  ahora: Date,
) {
  const quien = exigirPermiso(actor, "probar_proveedor", body.motivo);
  const gobernanza = new Gobernanza(almacen);
  if ((await gobernanza.estado()).modo === "demo")
    throw new ErrorDeDatos(
      "En modo demo nada sale: cambia a observación para probar el proveedor.",
    );
  if (!proveedor)
    throw new ErrorDeDatos(
      "No hay proveedor configurado (variables TWILIO_*; docs/mensajeria.md).",
    );
  const destino = normalizarTelefono(texto(body.destino, 40));
  if (!destino) throw new ErrorDeDatos("El destinatario interno debe ser un teléfono chileno.");
  const canal = aTexto(body.canal) === "whatsapp" ? "whatsapp" : "sms";
  const prueba = await salidaDe(almacen, proveedor).probar(
    {
      para: "ejecutivo",
      canal,
      destino,
      asunto: "Prueba del proveedor de mensajería",
      texto:
        "Prueba de mensajería de postventa: si recibiste esto, el proveedor quedó conectado. No respondas.",
      adjuntos: [],
      reclamo_id: "",
      aviso: "prueba_interna",
    },
    ahora,
  );
  await gobernanza.registrar(
    {
      autor: quien.actor,
      accion: "probar_proveedor",
      detalle: `${canal} a ${telefonoOculto(destino)}: ${prueba.estado} (${prueba.motivo})`,
      motivo: quien.motivo,
    },
    ahora,
  );
  return { prueba };
}

/**
 * POST /api/gobernanza: cambiar modo, verificar la telefonía, probar el proveedor, pausar,
 * reanudar, publicar o restaurar una regla.
 */
export async function accionGobernanza(
  almacen: Almacen,
  actor: string,
  body: Record<string, unknown>,
  ahora: Date,
  proveedor: ProveedorSalida | null = null,
  alEnviar: AlEnviar | null = null,
): Promise<ResultadoAccion> {
  const gobernanza = new Gobernanza(almacen);
  return conPermisos(async () => {
    const accion = aTexto(body.accion);
    if (accion === "cambiar_modo")
      return { estado: await gobernanza.cambiarModo(actor, body, ahora) };
    if (accion === "verificar_telefonia")
      return { estado: await gobernanza.marcarTelefonia(actor, body, ahora) };
    if (accion === "probar_proveedor")
      return probarProveedor(almacen, actor, body, proveedor, ahora);
    if (accion === "pausar") return { estado: await gobernanza.pausar(actor, body, ahora) };
    if (accion === "reanudar") {
      const estado = await gobernanza.reanudar(actor, body, ahora);
      // Al reanudar, los pendientes vencidos se revalidan y salen si ya corresponde.
      const procesados = await salidaDe(almacen, proveedor, alEnviar).procesarPendientes(ahora);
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
