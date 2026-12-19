import { DurableObject } from "cloudflare:workers";
import { Agenda, type Almacen } from "./agenda.ts";
import { ejecutarTool } from "./tools.ts";

/** Un solo Durable Object guarda reclamos y visitas, así dos llamadas no toman la misma hora. */
export class AgendaDO extends DurableObject<Env> {
  private agenda(): Agenda {
    const storage = this.ctx.storage;
    const almacen: Almacen = {
      get: (clave) => storage.get(clave),
      put: (clave, valor) => storage.put(clave, valor),
    };
    return new Agenda(almacen, { ocupadosDeAntes: this.env.OCUPADOS_DE_ANTES === "true" });
  }

  async tool(ruta: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return ejecutarTool(ruta, this.agenda(), body, new Date());
  }

  async estado() {
    return this.agenda().estado(new Date());
  }

  async reiniciar(): Promise<void> {
    await this.agenda().reiniciar();
  }
}
