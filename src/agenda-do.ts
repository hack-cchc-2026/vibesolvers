import { DurableObject } from "cloudflare:workers";
import { Agenda, type Almacen } from "./agenda.ts";
import { LlamadaEnVivo, type Notas, type Resultado } from "./llamada.ts";
import { ejecutarTool } from "./tools.ts";
import { partesLocales } from "./tiempo.ts";

// Lo que dice el cliente en /llamada?prueba; con esto se registra el reclamo de prueba.
const RECLAMO_PRUEBA = {
  nombre_cliente: "Pedro",
  proyecto: "Edificio Mirador Ñuñoa",
  unidad: "depto 1204",
  categoria: "humedad",
  descripcion: "Mancha de humedad en el dormitorio hace tres semanas, crece y huele a hongo; hay una guagua",
  urgencia: "alta",
  diagnostico: "Mancha en el muro que da al baño, a 1 metro del suelo; no gotea. Ventila a diario y no se le va. El vecino de al lado tuvo lo mismo.",
  datos_confirmados: true,
};

/** Un solo Durable Object guarda reclamos, visitas y la llamada en vivo, así nada se pisa. */
export class AgendaDO extends DurableObject<Env> {
  private almacen(): Almacen {
    const storage = this.ctx.storage;
    return {
      get: (clave) => storage.get(clave),
      put: (clave, valor) => storage.put(clave, valor),
    };
  }

  private agenda(): Agenda {
    return new Agenda(this.almacen(), { ocupadosDeAntes: this.env.OCUPADOS_DE_ANTES === "true" });
  }

  private llamada(): LlamadaEnVivo {
    return new LlamadaEnVivo(this.almacen());
  }

  async tool(ruta: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return ejecutarTool(ruta, this.agenda(), body, new Date());
  }

  async estado() {
    return { ...(await this.agenda().estado(new Date())), llamada: await this.llamada().actual() };
  }

  async eventoLlamada(body: Record<string, unknown>): Promise<Resultado> {
    const ahora = new Date();
    // En modo prueba no hay agente que llame a las tools: el celular avisa cuándo
    // registraría el reclamo y cuándo agendaría, y se hace aquí con datos fijos.
    if (body.tipo === "simular_reclamo" || body.tipo === "simular_visita") {
      const actual = await this.llamada().actual();
      if (!actual?.prueba || actual.id !== body.llamada_id) return { ok: false, error: "Solo en llamadas de prueba" };
      const agenda = this.agenda();
      if (body.tipo === "simular_reclamo") {
        await ejecutarTool("/tools/registrar-reclamo", agenda, RECLAMO_PRUEBA, ahora);
      } else {
        const ultimo = (await agenda.estado(ahora)).reclamos.at(-1);
        // El cliente del guion pide «el miércoles, ojalá en la mañana» y elige las 11.
        const { opciones } = ultimo ? await agenda.disponibilidad(ultimo.id, "mañana", ahora, { fecha: "miércoles" }) : { opciones: [] };
        const opcion = opciones.find((o) => partesLocales(new Date(o.inicio)).hora === 11) ?? opciones[0];
        if (ultimo && opcion) await agenda.agendar(ultimo.id, opcion.tecnico_id, opcion.inicio, ahora);
      }
      return { ok: true, llamada: actual, extraer: false };
    }
    return this.llamada().evento(body, ahora);
  }

  async guardarNotas(id: string, basadoEn: number, notas: Notas): Promise<boolean> {
    return this.llamada().guardarNotas(id, basadoEn, notas);
  }

  async reiniciar(): Promise<void> {
    await this.agenda().reiniciar();
    await this.llamada().reiniciar();
  }
}
