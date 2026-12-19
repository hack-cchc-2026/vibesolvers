import { Rechazo } from '../../src/casos/errores.ts';
import type { EstadoVisita } from '../../src/casos/estado-visita.ts';
import type { FotoTomada, Operacion } from '../../src/casos/operaciones.ts';
import type { Captura } from '../../src/dominio/tipos.ts';
import { ErrorApi, pedir, pedirCrudo } from '../compartido/api.ts';
import { escuchar } from '../compartido/vivo.ts';
import { Cola } from './cola.ts';
import { type Pendiente, porQueNo, SIN_SUBIR, verConPendientes } from './copia.ts';
import { type Archivo, type Fila, Guardado } from './guardado.ts';

export interface Vista {
  /** Nula mientras se abre por primera vez. */
  visita: EstadoVisita | null;
  conexion: 'en_vivo' | 'conectando' | 'sin_senal';
  /** Operaciones y fotos que faltan por subir. */
  porSubir: number;
  /** Cuadros y tramos de video que faltan por subir. */
  archivosPorSubir: number;
  /** Lo último que el servidor no aceptó. */
  rechazo: { n: number; motivo: string } | null;
  /** Por qué no se puede seguir: se quitó el acceso, o la visita no existe. */
  corte: string | null;
}

/** Sin la conexión en vivo, cada cuánto se pregunta si algo cambió. */
const CADA_CUANTO = 5000;
/** Cuánto se espera que algo suba antes de dar por hecho que no hay señal. */
const PACIENCIA = 6000;
/** Sin señal se guarda un cuadro cada tanto: alcanza para la segunda pasada y no llena el celular. */
const CUADRO_SIN_SENAL = 4000;

const numero = (n: number) => String(Math.max(0, Math.round(n)));

/** Lo que va en la dirección de un archivo: su clave sin el proyecto. */
const sinProyecto = (clave: string) => clave.slice(clave.indexOf('/') + 1);

/**
 * La visita en el celular: lo que mandó el servidor más lo que falta por subir. Todo lo que hace el
 * inspector pasa por aquí, y se ve de inmediato aunque no haya señal.
 */
export class VisitaLocal {
  vista: Vista = {
    visita: null,
    conexion: 'conectando',
    porSubir: 0,
    archivosPorSubir: 0,
    rechazo: null,
    corte: null,
  };
  readonly proyecto: string;
  readonly inspeccion: string;
  readonly #guardado: Guardado;
  readonly #cola: Cola;
  readonly #oyentes = new Set<() => void>();
  readonly #esperas = new Map<string, (subio: boolean) => void>();
  /** Imágenes que este celular ya tiene, para no bajarlas de vuelta. */
  readonly #fotos = new Map<string, string>();
  readonly #paraComparar = new Map<string, Promise<string>>();
  #base: EstadoVisita | null = null;
  #conexion: Vista['conexion'] = 'conectando';
  /** Este celular grabó algo de la visita. Quien solo la abre a mirar no avisa que terminó de subir. */
  #grabo = false;
  #ultimoCuadro = Number.NEGATIVE_INFINITY;
  #desfase = 0;
  #pidiendo = false;
  #otraVez = false;
  #enVivo = false;
  #terminar: (() => void)[] = [];

  private constructor(proyecto: string, inspeccion: string, guardado: Guardado) {
    this.proyecto = proyecto;
    this.inspeccion = inspeccion;
    this.#guardado = guardado;
    this.#cola = new Cola({
      guardado,
      inspeccion,
      subir: (fila, archivo) => this.#subir(fila, archivo),
      alCambiar: () => this.#publicar(),
      alRechazar: (fila, motivo) => {
        // Un cuadro que no se aceptó no le importa a nadie; algo que hizo la persona, sí.
        if (fila.clase !== 'operacion' && fila.clase !== 'captura') return;
        this.#esperas.get(fila.clave)?.(false);
        this.#poner({ rechazo: { n: fila.n, motivo } });
      },
      alPerderAcceso: (motivo) => this.#poner({ corte: motivo }),
    });
  }

  static async abrir(proyecto: string, inspeccion: string): Promise<VisitaLocal> {
    const v = new VisitaLocal(proyecto, inspeccion, await Guardado.abrir());
    const previa = await v.#guardado.visita(inspeccion);
    if (previa) {
      v.#base = previa.estado;
      v.#desfase = previa.desfase;
    }
    await v.#cola.cargar();
    v.#grabo = v.#cola.filas.length > 0;
    const reloj = setInterval(() => {
      if (!v.#enVivo) void v.refrescar();
    }, CADA_CUANTO);
    v.#terminar = [
      () => clearInterval(reloj),
      escuchar(proyecto, inspeccion, {
        cambios: () => void v.refrescar(),
        conexion: (abierta) => {
          v.#enVivo = abierta;
          if (abierta) void v.refrescar();
          else v.#conectada(navigator.onLine ? 'conectando' : 'sin_senal');
        },
        sinAcceso: () => v.#poner({ corte: 'Te quitaron el acceso a esta visita' }),
      }),
    ];
    void v.refrescar();
    return v;
  }

  cerrar(): void {
    for (const f of this.#terminar) f();
    this.#cola.detener();
    for (const url of this.#fotos.values()) URL.revokeObjectURL(url);
    this.#guardado.cerrar();
  }

  // ─── Lo que mira la pantalla

  suscribir = (alCambiar: () => void): (() => void) => {
    this.#oyentes.add(alCambiar);
    return () => this.#oyentes.delete(alCambiar);
  };

  leer = (): Vista => this.vista;

  #poner(cambios: Partial<Vista>) {
    this.vista = { ...this.vista, ...cambios };
    for (const avisar of this.#oyentes) avisar();
  }

  #conectada(conexion: Vista['conexion']) {
    this.#conexion = conexion;
    this.#publicar();
  }

  /** Qué había por aplicar la última vez: si no cambió, la copia sigue siendo la misma. */
  #vistoCon: { base: EstadoVisita | null; claves: string } = { base: null, claves: '' };

  #publicar() {
    const { pendientes } = this.#cola;
    const claves = pendientes.map((p) => p.clave).join();
    const igual = this.#vistoCon.base === this.#base && this.#vistoCon.claves === claves;
    const visita = igual ? this.vista.visita : this.#base && verConPendientes(this.#base, pendientes, this.ahora);
    this.#vistoCon = { base: this.#base, claves };
    const porSubir = this.#cola.porSubir('orden');
    this.#poner({
      visita,
      porSubir,
      archivosPorSubir: this.#cola.porSubir() - porSubir,
      conexion: this.#cola.trabada ? 'sin_senal' : this.#conexion,
    });
    void this.#avisarSubida();
  }

  /** Ya cerrada y con todo arriba, el servidor puede empezar a revisar sin esperar más. */
  async #avisarSubida() {
    const { visita, porSubir, archivosPorSubir } = this.vista;
    const clave = `subido-${this.inspeccion}`;
    if (!this.#grabo || visita?.inspeccion.estado !== 'cerrada' || porSubir + archivosPorSubir > 0) return;
    if (clave in visita.hechas || this.#cola.pendientes.some((p) => p.clave === clave)) return;
    this.#grabo = false;
    await this.#cola.agregar({ ...this.#sobre(), clave, clase: 'operacion', operacion: { tipo: 'subido' } });
  }

  // ─── Reloj: los segundos se cuentan con la hora del servidor

  ahora = (): Date => new Date(Date.now() + this.#desfase);

  /** En qué milisegundo de la visita estamos. Cero si no ha empezado. */
  get ms(): number {
    const inicio = this.vista.visita?.inspeccion.inicio;
    return inicio ? Math.max(0, Math.round(this.ahora().getTime() - Date.parse(inicio))) : 0;
  }

  // ─── Servidor

  get camino(): string {
    return `/p/${this.proyecto}/inspecciones/${this.inspeccion}`;
  }

  async refrescar(): Promise<void> {
    if (this.#pidiendo) {
      this.#otraVez = true;
      return;
    }
    this.#pidiendo = true;
    try {
      do {
        this.#otraVez = false;
        const antes = Date.now();
        const estado = await pedir<EstadoVisita>(this.camino);
        this.#desfase = Date.parse(estado.ahora) - (antes + Date.now()) / 2;
        this.#base = estado;
        await this.#cola.reflejar(estado.hechas);
        await this.#guardado.guardarVisita({
          id: this.inspeccion,
          proyecto: this.proyecto,
          estado,
          desfase: this.#desfase,
        });
        this.#bajarFotos(estado);
        const volvio = this.vista.conexion !== 'en_vivo' || this.vista.corte !== null;
        if (volvio) {
          this.#poner({ corte: null });
          this.#cola.despertar();
        }
        this.#conectada('en_vivo');
      } while (this.#otraVez);
    } catch (e) {
      if (!(e instanceof ErrorApi)) throw e;
      if (e.pasajero) this.#conectada('sin_senal');
      else this.#poner({ corte: e.message });
    } finally {
      this.#pidiendo = false;
    }
  }

  async #subir(fila: Fila, archivo: Archivo | null): Promise<void> {
    const aqui = this.camino;
    if (fila.clase === 'operacion') {
      const { clave, ms, cuando, operacion } = fila;
      await pedir(`${aqui}/operaciones`, { datos: { clave, ms, cuando, operacion } });
      this.#esperas.get(clave)?.(true);
      void this.refrescar();
      return;
    }
    // Si el navegador borró el archivo por falta de espacio, no queda nada que subir.
    if (!archivo) return;
    const pedido = { metodo: 'PUT', archivo } as const;
    if (fila.clase === 'cuadro') {
      await pedir(`${aqui}/cuadros/${numero(fila.ms)}?cambio=${fila.cambio.toFixed(2)}`, pedido);
    } else if (fila.clase === 'tramo') {
      await pedir(`${aqui}/tramos/${numero(fila.desde)}?hasta=${numero(fila.hasta)}`, pedido);
    } else {
      const { ancho, alto, puntoPlan, hallazgo, orden } = fila.foto;
      const datos = new URLSearchParams({ ms: numero(fila.ms), ancho: numero(ancho), alto: numero(alto) });
      for (const [nombre, valor] of Object.entries({ punto: puntoPlan, hallazgo, orden })) {
        if (valor) datos.set(nombre, valor);
      }
      await pedir(`${aqui}/capturas/${fila.clave}?${datos}`, pedido);
      void this.refrescar();
    }
  }

  // ─── Lo que hace el inspector

  #sobre() {
    return { clave: crypto.randomUUID(), ms: this.ms, cuando: this.ahora().toISOString() };
  }

  async #agregar(hecho: Pendiente, archivo: Archivo | null = null): Promise<string> {
    const { visita } = this.vista;
    if (!visita) throw new Rechazo('La visita todavía se está abriendo');
    const no = porQueNo(visita, hecho, this.ahora);
    if (no) throw new Rechazo(no);
    this.#grabo = true;
    await this.#cola.agregar(hecho, archivo);
    return hecho.clave;
  }

  /** Hace algo sobre la visita. Si las reglas no lo permiten, lanza un `Rechazo` con el motivo. */
  hacer(operacion: Operacion): Promise<string> {
    return this.#agregar({ ...this.#sobre(), clase: 'operacion', operacion });
  }

  /** Si algo que se hizo ya llegó al servidor. Falso si lo rechazó, o si no hay señal. */
  subida(clave: string): Promise<boolean> {
    if (!this.#cola.pendientes.some((p) => p.clave === clave)) return Promise.resolve(true);
    return new Promise((listo) => {
      const terminar = (subio: boolean) => {
        clearTimeout(reloj);
        this.#esperas.delete(clave);
        listo(subio);
      };
      const reloj = setTimeout(() => terminar(false), PACIENCIA);
      this.#esperas.set(clave, terminar);
    });
  }

  /**
   * Un nombre que no cambia cuando el servidor pone el suyo: la clave de la operación que lo creó.
   * Lo que no nació en este celular ya tiene su identificador definitivo.
   */
  referencia(id: string): string {
    const creadas = Object.entries(this.vista.visita?.hechas ?? {});
    return creadas.find(([, creado]) => creado === id)?.[0] ?? id;
  }

  async fotografiar(bytes: ArrayBuffer, foto: Omit<FotoTomada, 'archivo'>): Promise<string> {
    const sobre = this.#sobre();
    this.#fotos.set(sobre.clave, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })));
    return this.#agregar({ ...sobre, clase: 'captura', foto }, { bytes, tipo: 'image/jpeg' });
  }

  async subirCuadro(bytes: ArrayBuffer, cambio: number): Promise<void> {
    const ahora = performance.now();
    if (this.vista.conexion !== 'en_vivo' && ahora - this.#ultimoCuadro < CUADRO_SIN_SENAL) return;
    this.#ultimoCuadro = ahora;
    await this.#cola.agregar({ clase: 'cuadro', ms: this.ms, cambio }, { bytes, tipo: 'image/jpeg' });
  }

  async subirTramo(bytes: ArrayBuffer, tipo: string, desde: number, hasta: number): Promise<void> {
    await this.#cola.agregar({ clase: 'tramo', desde, hasta }, { bytes, tipo });
  }

  olvidarRechazo(): void {
    this.#poner({ rechazo: null });
  }

  // ─── Las fotos con que se compara una reparación

  /** Se bajan apenas se abre la visita: en la vivienda puede no haber señal. */
  #bajarFotos({ reparaciones }: EstadoVisita): void {
    for (const { clave } of reparaciones.flatMap((r) => r.fotos)) {
      // Si no se pudo, se intenta en la próxima respuesta del servidor.
      this.fotoParaComparar(clave).catch(() => {});
    }
  }

  fotoParaComparar(clave: string): Promise<string> {
    let foto = this.#paraComparar.get(clave);
    if (!foto) {
      foto = this.#traerFoto(clave);
      this.#paraComparar.set(clave, foto);
      foto.catch(() => this.#paraComparar.delete(clave));
    }
    return foto;
  }

  async #traerFoto(clave: string): Promise<string> {
    let archivo = await this.#guardado.archivo(clave);
    if (!archivo) {
      const r = await pedirCrudo(`${this.camino}/reparaciones/${sinProyecto(clave)}`);
      archivo = { bytes: await r.arrayBuffer(), tipo: r.headers.get('content-type') ?? 'image/jpeg' };
      await this.#guardado.guardarArchivo(clave, archivo);
    }
    const url = URL.createObjectURL(new Blob([archivo.bytes], { type: archivo.tipo }));
    this.#fotos.set(clave, url);
    return url;
  }

  /** Dirección de una foto: la que guarda el celular o, si no la tiene, la del servidor. */
  async imagen(captura: Captura): Promise<string> {
    const sinSubir = captura.clave.startsWith(SIN_SUBIR);
    const clave = sinSubir ? captura.clave.slice(SIN_SUBIR.length) : captura.clave.split('/').at(-1)!.split('.')[0]!;
    const propia = this.#fotos.get(clave);
    if (propia) return propia;
    if (!sinSubir) return `/api${this.camino}/archivos/${captura.clave.split('/').slice(2).join('/')}`;
    const fila = this.#cola.filas.find((f) => f.clase === 'captura' && f.clave === clave);
    const archivo = fila && (await this.#guardado.archivo(fila.n));
    if (!archivo) return '';
    const url = URL.createObjectURL(new Blob([archivo.bytes], { type: archivo.tipo }));
    this.#fotos.set(clave, url);
    return url;
  }
}
