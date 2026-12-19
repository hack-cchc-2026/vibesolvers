// La lista verificable de requisitos antes de usar datos reales y antes de activar salidas: cada
// uno con su estado, la evidencia (lo que se comprobó, no lo que se supone), el responsable y qué
// funciones bloquea mientras no se cumpla. Lo que se puede evaluar desde el estado se evalúa; lo
// demás queda pendiente hasta que alguien lo verifique fuera del sistema.

import type { EstadoGobernanza } from "./gobernanza.ts";
import type { TipoImportacion } from "./importacion.ts";
import { requisitoMensajeria, type ProveedorSalida } from "./mensajeria.ts";

export type EstadoRequisito = "cumplido" | "pendiente" | "bloqueado";

export interface Requisito {
  id: string;
  grupo: "Antes de usar datos reales" | "Antes de activar salidas" | "Datos cargados";
  requisito: string;
  estado: EstadoRequisito;
  evidencia: string;
  responsable: string;
  bloquea: string;
}

export interface EntradaRequisitos {
  gobernanza: Pick<EstadoGobernanza, "modo" | "telefonia_verificada" | "pausas">;
  /** Versión vigente de cada importación (null si no hay). */
  importado: Partial<Record<TipoImportacion, number | null>>;
  /**
   * Cloudflare Access (docs/acceso.md): configurado con roles válidos o no, y lo que se leyó de
   * las variables. Sin este dato se toma como no configurado.
   */
  acceso?: { configurado: boolean; detalle: string };
  /** El proveedor de SMS/WhatsApp configurado (null o ausente: ninguno). */
  mensajeria?: Pick<ProveedorSalida, "nombre" | "canales"> | null;
}

export function evaluarRequisitos(e: EntradaRequisitos): Requisito[] {
  const v = (t: TipoImportacion) => e.importado[t] ?? null;
  const cargado = (t: TipoImportacion, texto: string): Pick<Requisito, "estado" | "evidencia"> => {
    const n = v(t);
    return n
      ? {
          estado: "cumplido",
          evidencia: `${texto}: versión ${String(n)} importada y validada fila por fila`,
        }
      : { estado: "pendiente", evidencia: `Falta importar ${t} en /activacion` };
  };
  const demo = e.gobernanza.modo === "demo";
  const acceso = e.acceso?.configurado === true;
  const detalleAcceso = e.acceso?.detalle ?? "Sin ACCESO_EQUIPO ni ACCESO_AUD";
  return [
    {
      id: "acceso_configurado",
      grupo: "Antes de usar datos reales",
      requisito: "Acceso por rol configurado",
      // Fuera del modo demo, sin Access cualquiera con la URL ve los datos y elige su actor.
      estado: acceso ? "cumplido" : demo ? "pendiente" : "bloqueado",
      evidencia: acceso
        ? `${detalleAcceso}: cada pedido exige identidad y el actor sale del rol, no de la página`
        : demo
          ? `${detalleAcceso}: en el demo las páginas son públicas y el actor se elige en la página`
          : `Modo ${e.gobernanza.modo} sin Cloudflare Access (${detalleAcceso}): cualquiera con la URL ve los datos y elige su actor`,
      responsable: "TI con jefatura de postventa (docs/acceso.md)",
      bloquea: "Observación y piloto con datos reales",
    },
    {
      id: "acceso_por_rol",
      grupo: "Antes de usar datos reales",
      requisito: "Acceso por rol y aislamiento por proyecto",
      estado: "pendiente",
      evidencia: acceso
        ? "El actor sale del rol de Cloudflare Access y cada rol ve solo sus páginas; falta el filtro por proyecto"
        : "Los permisos se revisan en el servidor por acción, pero el actor se elige en la página: falta un proveedor de identidad (p. ej. Cloudflare Access) y el filtro por proyecto",
      responsable: "Jefatura de postventa con TI",
      bloquea: "Datos reales en cualquier modo",
    },
    {
      id: "proteccion_paneles",
      grupo: "Antes de usar datos reales",
      requisito: "Paneles, APIs, exportaciones y trazas protegidos",
      estado: acceso ? "cumplido" : "pendiente",
      evidencia: acceso
        ? "Con Cloudflare Access, páginas, /api/* y exportaciones exigen identidad; /tools/* va con TOOLS_SECRET, el webhook con firma y los enlaces externos con firma y vencimiento"
        : "Hoy /panel, /traza, /api/* y /api/reporte.csv son públicos para quien tenga la URL",
      responsable: "TI",
      bloquea: "Datos reales en cualquier modo",
    },
    {
      id: "reinicio_deshabilitado",
      grupo: "Antes de usar datos reales",
      requisito: "El reinicio de la demo deshabilitado",
      estado: demo ? "pendiente" : "cumplido",
      evidencia: demo
        ? "En modo demo cualquiera puede reiniciar; fuera del modo demo POST /api/reiniciar responde 403"
        : `Modo ${e.gobernanza.modo}: POST /api/reiniciar responde 403`,
      responsable: "Jefatura de postventa (cambia el modo en /gobernanza)",
      bloquea: "Datos reales",
    },
    {
      id: "secretos",
      grupo: "Antes de usar datos reales",
      requisito: "Secretos fuera del repositorio",
      estado: "cumplido",
      evidencia:
        ".env, .dev.vars, .agente.json y wrangler.jsonc están en .gitignore; los secretos van con wrangler secret put",
      responsable: "TI",
      bloquea: "Despliegue",
    },
    {
      id: "politica_datos",
      grupo: "Antes de usar datos reales",
      requisito: "Política aprobada de acceso y conservación",
      estado: "pendiente",
      evidencia:
        "Sin documento aprobado: quién ve qué, cuánto se guardan grabaciones, fotos y trazas",
      responsable: "Gerencia y asesoría legal",
      bloquea: "Datos reales",
    },
    {
      id: "telefonia",
      grupo: "Antes de activar salidas",
      requisito: "Telefonía e identidad verificadas",
      estado: e.gobernanza.telefonia_verificada ? "cumplido" : "bloqueado",
      evidencia: e.gobernanza.telefonia_verificada
        ? "Marcada como verificada en /gobernanza"
        : "Sin número verificado: lo del piloto va a la cola de gestión manual, marcado como no enviado",
      responsable: "TI con el proveedor de telefonía",
      bloquea: "SMS, WhatsApp y llamadas salientes",
    },
    requisitoMensajeria(e.gobernanza, e.mensajeria ?? null),
    {
      id: "autorizaciones",
      grupo: "Antes de activar salidas",
      requisito: "Autorizaciones de contacto y horarios",
      ...cargado("contactos", "Contactos autorizados"),
      responsable: "Ejecutivo de postventa con administración",
      bloquea: "Contactos preventivos y campañas",
    },
    {
      id: "limites",
      grupo: "Antes de activar salidas",
      requisito: "Límites de gasto y de frecuencia",
      estado: "pendiente",
      evidencia: "No hay topes configurados por día ni por destinatario",
      responsable: "Jefatura de postventa",
      bloquea: "Salidas automáticas",
    },
    {
      id: "guardia",
      grupo: "Antes de activar salidas",
      requisito: "Responsables de guardia y canal de respaldo",
      ...(v("turnos") && v("responsables")
        ? {
            estado: "cumplido" as const,
            evidencia: `Turnos v${String(v("turnos"))} y responsables v${String(v("responsables"))} importados`,
          }
        : {
            estado: "pendiente" as const,
            evidencia: "Faltan los turnos o los responsables por edificio",
          }),
      responsable: "Jefatura de postventa",
      bloquea: "Ruta de emergencia con datos reales",
    },
    {
      id: "pausa",
      grupo: "Antes de activar salidas",
      requisito: "Pausa global y por caso",
      estado: "cumplido",
      evidencia:
        "La salida controlada revalida la pausa antes de cada envío y retiene los pendientes (pruebas en test/gobernanza.test.ts)",
      responsable: "Jefatura de postventa",
      bloquea: "—",
    },
    {
      id: "prueba_interna",
      grupo: "Antes de activar salidas",
      requisito: "Prueba de extremo a extremo con un destinatario interno autorizado",
      estado: "pendiente",
      evidencia: "Ningún canal se ha probado con un proveedor real: no se declara listo",
      responsable: "TI y ejecutivo de postventa",
      bloquea: "Cada canal por separado",
    },
    {
      id: "catalogo",
      grupo: "Datos cargados",
      requisito: "Catálogo de la inmobiliaria: proyectos, equipo, subcontratos y unidades",
      ...(v("proyectos") && v("equipo") && v("unidades")
        ? {
            estado: "cumplido" as const,
            evidencia: `Proyectos v${String(v("proyectos"))}, equipo v${String(v("equipo"))} y unidades v${String(v("unidades"))}${v("subcontratos") ? `, subcontratos v${String(v("subcontratos"))}` : " (sin subcontratos: responde la constructora)"}. Fuera del modo demo el agente trabaja con esto`,
          }
        : {
            estado: "pendiente" as const,
            evidencia:
              "Faltan proyectos, equipo o unidades: mientras tanto el agente sigue con los edificios ficticios del demo",
          }),
      responsable: "Ejecutivo de postventa",
      bloquea: "Observación y piloto con datos reales",
    },
    {
      id: "conexiones",
      grupo: "Datos cargados",
      requisito: "Tabla de conexiones físicas validada",
      ...cargado("conexiones", "Conexiones"),
      responsable: "Administración del edificio",
      bloquea: "Contacto preventivo (sin mapa se pide validación a administración)",
    },
    {
      id: "unidades",
      grupo: "Datos cargados",
      requisito: "Unidades con su torre",
      ...cargado("unidades", "Unidades"),
      responsable: "Ejecutivo de postventa",
      bloquea: "Validar conexiones (nunca mezclar torres)",
    },
  ];
}
