import { DurableObject } from 'cloudflare:workers';
import type { Firmado } from '../acceso/firmas.ts';
import type { Credencial } from '../acceso/permisos.ts';
import { crearArnes } from '../agentes/arnes.ts';
import { oyente, type ProyectoRemoto, servirProyecto } from '../api/proyecto.ts';
import { fallo } from '../api/ruta.ts';
import { crearCanales } from '../canales/canal.ts';
import { vozDe } from '../canales/voz.ts';
import type { Entrante } from '../casos/coordinacion/llegada.ts';
import type { Puertos } from '../casos/puertos.ts';
import { alFallar, manejadores } from '../casos/tareas.ts';
import type { Dicho } from '../casos/turno.ts';
import { PROYECTO_DEMO } from '../datos/proyecto.ts';
import { sembrar } from '../datos/semilla.ts';
import type { Evento, NombreCanal } from '../dominio/tipos.ts';
import type { Entorno } from '../entorno.ts';
import { Almacen } from './almacen.ts';
import { archivosR2 } from './archivos-r2.ts';
import { directorioDe } from './directorio-do.ts';
import { sqlDurable } from './sql-durable.ts';
import { correrTareas, proximaTarea, rescatarTareas } from './tareas.ts';
import { type Cambio, cambioDe, leInteresa, type Oyente } from './vivo.ts';

const CREDENCIAL = 'x-tierra-credencial';

/** Solo lo pide el Worker: lo que viene de afuera siempre entra por `/api/p/…`. */
const CAMINO_VOZ = '/interno/voz';

/** Todo lo de un proyecto: estado, tareas programadas y conexiones en vivo. */
export class ProyectoDO extends DurableObject<Entorno> {
  readonly #p: Puertos;
  readonly #servidor: ProyectoRemoto;
  #cambios: Cambio[] = [];

  constructor(ctx: DurableObjectState, entorno: Entorno) {
    super(ctx, entorno);
    const almacen = new Almacen(sqlDurable(ctx.storage));
    this.#p = {
      almacen,
      archivos: archivosR2(entorno.ARCHIVOS),
      directorio: directorioDe(entorno),
      arnes: crearArnes({
        almacen,
        clave: entorno.ANTHROPIC_API_KEY,
        url: entorno.ANTHROPIC_URL,
        modelos: {
          guia: entorno.MODELO_GUIA,
          revisor: entorno.MODELO_REVISOR,
          redactor: entorno.MODELO_REDACTOR,
          coordinador: entorno.MODELO_COORDINADOR,
        },
      }),
      voz: vozDe(entorno),
      canales: crearCanales(entorno),
      ajustes: { urlPublica: entorno.URL_PUBLICA, secreto: entorno.SECRETO_FIRMA },
      enFondo: (trabajo) => ctx.waitUntil(trabajo),
    };
    this.#servidor = servirProyecto(this.#p);
    almacen.observar((evento) => this.#alCambiar(evento));
    rescatarTareas(almacen);
    // Mantiene viva la conexión sin despertar al objeto.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** La demo se carga sola la primera vez. Los demás proyectos tienen que existir. */
  #existe(proyecto: string): boolean {
    if (proyecto === PROYECTO_DEMO.id) sembrar(this.#p.almacen);
    return this.#p.almacen.leer('proyecto', proyecto) !== null;
  }

  async ficha(proyecto: string, correo: string) {
    return this.#existe(proyecto) ? this.#servidor.ficha(correo) : null;
  }

  async fundar(proyecto: string, correo: string, nombre: string) {
    if (!this.#existe(proyecto)) throw new Error(`No existe el proyecto ${proyecto}`);
    return this.#servidor.fundar(correo, nombre);
  }

  async abrirCelular(contenido: Firmado<'inspector'>, dispositivo: string | null) {
    return this.#servidor.abrirCelular(contenido, dispositivo);
  }

  async recibir(proyecto: string, entrante: Entrante) {
    if (!this.#existe(proyecto)) throw new Error(`No existe el proyecto ${proyecto}`);
    return this.#servidor.recibir(entrante);
  }

  async noSeEntrego(mensaje: string, canal: NombreCanal, motivo: string) {
    return this.#servidor.noSeEntrego(mensaje, canal, motivo);
  }

  override async fetch(peticion: Request): Promise<Response> {
    const url = new URL(peticion.url);
    if (url.pathname === CAMINO_VOZ) {
      const { visita, dicho } = (await peticion.json()) as { visita: Firmado<'voz'>; dicho: Dicho };
      return this.#servidor.conversar(visita, dicho);
    }
    const [proyecto = '', ...resto] = url.pathname.split('/').slice(3);
    const credencial: Credencial = JSON.parse(
      decodeURIComponent(peticion.headers.get(CREDENCIAL) ?? '%7B%7D'),
    );
    if (!this.#existe(proyecto)) return fallo(404, 'No existe ese proyecto');
    if (resto[0] === 'vivo') return this.#escuchar(peticion, url, credencial);
    return this.#servidor.atender(peticion, `/${resto.join('/')}`, credencial);
  }

  // ─── Cambios en vivo

  #escuchar(peticion: Request, url: URL, credencial: Credencial): Response {
    if (peticion.headers.get('upgrade') !== 'websocket') return fallo(426, 'Se esperaba un WebSocket');
    const inspeccion = url.searchParams.get('inspeccion');
    const quien = oyente(this.#p, credencial, inspeccion);
    if (!quien) return fallo(403, 'No tienes permiso para esto');
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ id: quien.id, rol: quien.rol, inspeccion } satisfies Oyente);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  #alCambiar(evento: Evento) {
    if (evento.tabla === 'tareas') this.ctx.waitUntil(this.#ponerAlarma());
    // A quien le quitaron el acceso se le corta también lo que estaba mirando.
    if (['personas', 'enlaces'].includes(evento.tabla) && evento.antes) {
      for (const ws of this.ctx.getWebSockets()) {
        if ((ws.deserializeAttachment() as Oyente).id === evento.id) ws.close(4001, 'acceso cambiado');
      }
    }
    const cambio = cambioDe(evento);
    if (!cambio) return;
    // Un solo aviso con todo lo que cambió en la misma operación.
    if (this.#cambios.push(cambio) === 1) queueMicrotask(() => this.#difundir());
  }

  #difundir() {
    const cambios = this.#cambios;
    this.#cambios = [];
    for (const ws of this.ctx.getWebSockets()) {
      const quien = ws.deserializeAttachment() as Oyente;
      const suyos = cambios.filter((c) => leInteresa(c, quien));
      if (suyos.length > 0) ws.send(JSON.stringify({ tipo: 'cambios', cambios: suyos }));
    }
  }

  override webSocketClose(ws: WebSocket, codigo: number) {
    ws.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo);
  }

  // ─── Tareas programadas

  async #ponerAlarma() {
    const proxima = proximaTarea(this.#p.almacen);
    if (proxima) await this.ctx.storage.setAlarm(proxima);
    else await this.ctx.storage.deleteAlarm();
  }

  override async alarm() {
    await correrTareas(this.#p.almacen, manejadores(this.#p), alFallar(this.#p));
    await this.#ponerAlarma();
  }
}

export function proyectoRemoto(entorno: Entorno, proyecto: string): ProyectoRemoto {
  const objeto = entorno.PROYECTO.get(entorno.PROYECTO.idFromName(proyecto));
  return {
    ficha: async (correo) => objeto.ficha(proyecto, correo),
    fundar: async (correo, nombre) => objeto.fundar(proyecto, correo, nombre),
    abrirCelular: async (contenido, dispositivo) => objeto.abrirCelular(contenido, dispositivo),
    atender(peticion, camino, credencial) {
      const url = new URL(peticion.url);
      url.pathname = `/api/p/${proyecto}${camino}`;
      const interna = new Request(url, peticion);
      // Se pisa siempre: lo que venga de afuera con ese nombre no vale.
      interna.headers.set(CREDENCIAL, encodeURIComponent(JSON.stringify(credencial)));
      return objeto.fetch(interna);
    },
    conversar: (visita, dicho) =>
      objeto.fetch(`https://tierra${CAMINO_VOZ}`, {
        method: 'POST',
        body: JSON.stringify({ visita, dicho }),
      }),
    recibir: async (entrante) => objeto.recibir(proyecto, entrante),
    noSeEntrego: async (mensaje, canal, motivo) => objeto.noSeEntrego(mensaje, canal, motivo),
  };
}
