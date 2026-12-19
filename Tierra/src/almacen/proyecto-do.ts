import { DurableObject } from 'cloudflare:workers';
import { PROYECTO_DEMO } from '../datos/proyecto.ts';
import { sembrar } from '../datos/semilla.ts';
import type { Evento } from '../dominio/tipos.ts';
import type { Entorno } from '../entorno.ts';
import { Almacen } from './almacen.ts';
import { sqlDurable } from './sql.ts';
import { correrTareas, proximaTarea, rescatarTareas } from './tareas.ts';

/** Todo lo de un proyecto: estado, tareas programadas y conexiones en vivo. */
export class ProyectoDO extends DurableObject<Entorno> {
  readonly #almacen: Almacen;

  constructor(ctx: DurableObjectState, entorno: Entorno) {
    super(ctx, entorno);
    this.#almacen = new Almacen(sqlDurable(ctx.storage));
    this.#almacen.observar((evento) => this.#alCambiar(evento));
    rescatarTareas(this.#almacen);
  }

  #alCambiar(evento: Evento) {
    if (evento.tabla === 'tareas') this.ctx.waitUntil(this.#ponerAlarma());
  }

  async #ponerAlarma() {
    const proxima = proximaTarea(this.#almacen);
    if (proxima) await this.ctx.storage.setAlarm(proxima);
    else await this.ctx.storage.deleteAlarm();
  }

  override async alarm() {
    await correrTareas(this.#almacen, {}, () => {});
    await this.#ponerAlarma();
  }

  override async fetch(peticion: Request): Promise<Response> {
    const proyecto = new URL(peticion.url).pathname.split('/')[3];
    if (proyecto === PROYECTO_DEMO.id) sembrar(this.#almacen);
    if (!proyecto || !this.#almacen.leer('proyecto', proyecto)) {
      return Response.json({ error: 'No existe ese proyecto' }, { status: 404 });
    }
    return Response.json({ proyecto: this.#almacen.leer('proyecto', proyecto) });
  }
}
