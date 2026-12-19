// El proveedor de mensajería (SMS y WhatsApp) visto desde el dominio: una interfaz chica que el
// transporte implementa con Twilio (src/transporte/twilio.ts) y la decisión, pura, de por qué
// canal sale cada aviso. El correo todavía no tiene proveedor: sigue a la cola manual.
//
// WhatsApp exige plantillas aprobadas por Meta para lo que inicia la empresa fuera de la ventana
// de 24 horas desde el último mensaje de la persona. Sin plantilla para ese tipo de aviso, sale
// por SMS si hay remitente de SMS; si no, queda para gestión manual con el motivo.

import type { MensajeSaliente } from "./documentos.ts";
import type { EstadoGobernanza } from "./gobernanza.ts";
import type { Requisito } from "./requisitos.ts";

export type CanalProveedor = "sms" | "whatsapp";

/** Lo que se le pide al proveedor: el canal ya decidido, el destino y el texto o la plantilla. */
export interface EnvioProveedor {
  canal: CanalProveedor;
  /** El teléfono tal como se guarda («+56 9 8765 4321»); el adaptador lo pasa a E.164. */
  destino: string;
  texto: string;
  /** La plantilla aprobada de WhatsApp (ContentSid de Twilio) y sus variables, si corresponde. */
  plantilla: { id: string; variables: Record<string, string> } | null;
}

export type ResultadoProveedor =
  { ok: true; id_proveedor: string } | { ok: false; error: string; reintentable: boolean };

export interface ProveedorSalida {
  readonly nombre: "twilio";
  /** Los canales con remitente configurado. */
  readonly canales: readonly CanalProveedor[];
  /** La plantilla aprobada de WhatsApp para ese tipo de aviso, o null si no hay. */
  plantillaWhatsApp(aviso: string): string | null;
  enviar(envio: EnvioProveedor): Promise<ResultadoProveedor>;
}

/** Por dónde sale el mensaje si la gobernanza lo deja, o por qué no puede salir por el proveedor. */
export type RutaProveedor =
  | { ok: true; canal: CanalProveedor; plantilla: string | null; nota: string }
  | { ok: false; motivo: string };

/** El tipo de aviso (para elegir la plantilla de WhatsApp): el declarado o el destinatario. */
function tipoDeAviso(m: Pick<MensajeSaliente, "aviso" | "para">): string {
  return m.aviso ?? `aviso_${m.para}`;
}

/**
 * Por qué canal sale un mensaje con este proveedor. `ventanaAbierta`: la persona escribió por
 * WhatsApp en las últimas 24 horas, así que se le puede contestar con texto libre.
 */
export function rutaDeEnvio(
  m: Pick<MensajeSaliente, "canal" | "aviso" | "para">,
  proveedor: Pick<ProveedorSalida, "canales" | "plantillaWhatsApp"> | null,
  ventanaAbierta: boolean,
): RutaProveedor {
  if (m.canal === "correo")
    return { ok: false, motivo: "Sin proveedor de correo: queda para gestión manual" };
  if (!proveedor || !proveedor.canales.length)
    return {
      ok: false,
      motivo: "No hay adaptador de proveedor conectado: queda para gestión manual",
    };
  const sms = proveedor.canales.includes("sms");
  if (m.canal === "sms")
    return sms
      ? { ok: true, canal: "sms", plantilla: null, nota: "" }
      : {
          ok: false,
          motivo: "El proveedor no tiene remitente de SMS configurado: queda para gestión manual",
        };
  const aviso = tipoDeAviso(m);
  if (!proveedor.canales.includes("whatsapp"))
    return sms
      ? {
          ok: true,
          canal: "sms",
          plantilla: null,
          nota: "Sin remitente de WhatsApp: salió por SMS",
        }
      : { ok: false, motivo: "Sin remitente de WhatsApp ni de SMS: queda para gestión manual" };
  if (ventanaAbierta)
    return {
      ok: true,
      canal: "whatsapp",
      plantilla: null,
      nota: "Dentro de la ventana de 24 h de WhatsApp: texto libre",
    };
  const plantilla = proveedor.plantillaWhatsApp(aviso);
  if (plantilla)
    return {
      ok: true,
      canal: "whatsapp",
      plantilla,
      nota: `Plantilla aprobada de WhatsApp para «${aviso}»`,
    };
  return sms
    ? {
        ok: true,
        canal: "sms",
        plantilla: null,
        nota: `Sin plantilla aprobada de WhatsApp para «${aviso}»: salió por SMS`,
      }
    : {
        ok: false,
        motivo: `Sin plantilla aprobada de WhatsApp para «${aviso}» y sin SMS configurado: queda para gestión manual`,
      };
}

/** Lo que el proveedor recibe para un mensaje ya ruteado. La plantilla lleva el texto en {{1}}. */
export function envioDe(
  m: Pick<MensajeSaliente, "destino" | "texto">,
  ruta: Extract<RutaProveedor, { ok: true }>,
): EnvioProveedor {
  return {
    canal: ruta.canal,
    destino: m.destino,
    texto: m.texto,
    plantilla: ruta.plantilla ? { id: ruta.plantilla, variables: { "1": m.texto } } : null,
  };
}

/** El teléfono en E.164 («+56987654321»): sin espacios ni guiones. */
export function aE164(telefono: string): string {
  const d = telefono.replace(/\D/g, "");
  return d ? `+${d}` : "";
}

/** Un teléfono para el registro sin exponerlo entero: «+56 9 **** 4321». */
export function telefonoOculto(telefono: string): string {
  const d = telefono.replace(/\D/g, "");
  return d.length > 4 ? `${"*".repeat(Math.min(d.length - 4, 8))}${d.slice(-4)}` : "****";
}

/**
 * El requisito del proveedor en /activacion: cumplido solo con un proveedor configurado y la
 * telefonía marcada como verificada (después de probarlo con un destinatario interno).
 */
export function requisitoMensajeria(
  g: Pick<EstadoGobernanza, "telefonia_verificada">,
  proveedor: Pick<ProveedorSalida, "nombre" | "canales"> | null,
): Requisito {
  const canales = proveedor?.canales.join(" y ") ?? "";
  const base = {
    id: "proveedor_mensajeria",
    grupo: "Antes de activar salidas" as const,
    requisito: "Proveedor de mensajería configurado y probado con un destinatario interno",
    responsable: "TI con el ejecutivo de postventa (docs/mensajeria.md)",
    bloquea: "Que SMS y WhatsApp salgan de verdad en piloto (el correo sigue a gestión manual)",
  };
  if (!proveedor || !proveedor.canales.length)
    return {
      ...base,
      estado: "bloqueado",
      evidencia:
        "Sin proveedor configurado (variables TWILIO_*): lo autorizado en piloto queda en la cola de gestión manual",
    };
  if (!g.telefonia_verificada)
    return {
      ...base,
      estado: "pendiente",
      evidencia: `${proveedor.nombre} configurado para ${canales}, sin telefonía verificada: falta la prueba con un destinatario interno en /gobernanza`,
    };
  return {
    ...base,
    estado: "cumplido",
    evidencia: `${proveedor.nombre} configurado para ${canales} y la telefonía marcada como verificada en /gobernanza después de la prueba interna`,
  };
}
