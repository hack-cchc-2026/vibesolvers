/** Cada cuánto se toma un cuadro para el agente y la segunda pasada. */
const CADA_CUADRO = 1000;
/** Si la escena no cambia, basta con uno cada tanto: el resto sería subir la misma imagen. */
const SIN_CAMBIOS = 3000;
const CAMBIO_MINIMO = 0.08;
const DURACION_TRAMO = 20_000;
const LADO_CUADRO = 768;
const CALIDAD_VIDEO = 900_000;
/** Si la cortan antes de esto, no fue una llamada ni alguien que bloqueó el celular: se pide otra vez. */
const RECIEN_ENTREGADA = 3000;
/** El sistema se demora un momento en volver a ofrecer la cámara que acaba de cortar. */
const PARA_VOLVER_A_PEDIRLA = 1000;

export type EstadoCamara = 'apagada' | 'pidiendo' | 'encendida' | 'sin_permiso' | 'no_hay';

export interface Foto {
  bytes: ArrayBuffer;
  ancho: number;
  alto: number;
}

interface Oidos {
  estado(e: EstadoCamara): void;
  cuadro(bytes: ArrayBuffer, cambio: number): void;
  /** `duracion` en milisegundos: el tramo acaba de terminar. */
  tramo(bytes: ArrayBuffer, tipo: string, duracion: number): void;
}

const aJpeg = (lienzo: HTMLCanvasElement, calidad: number) =>
  new Promise<ArrayBuffer>((listo, falla) =>
    lienzo.toBlob((b) => (b ? listo(b.arrayBuffer()) : falla(new Error('No se pudo guardar la imagen'))), 'image/jpeg', calidad),
  );

/** Compara dos cuadros en miniatura: qué parte de la imagen cambió, de 0 a 1. */
class Comparador {
  readonly #lienzo = Object.assign(document.createElement('canvas'), { width: 16, height: 12 });
  #antes: Uint8ClampedArray | null = null;

  comparar(imagen: CanvasImageSource): number {
    const c = this.#lienzo.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(imagen, 0, 0, 16, 12);
    const ahora = c.getImageData(0, 0, 16, 12).data;
    const antes = this.#antes;
    this.#antes = ahora;
    if (!antes) return 1;
    let cambiaron = 0;
    for (let i = 0; i < ahora.length; i += 4) {
      const gris = (d: Uint8ClampedArray) => d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11;
      if (Math.abs(gris(ahora) - gris(antes)) > 24) cambiaron++;
    }
    return cambiaron / (ahora.length / 4);
  }
}

const FORMATOS = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

/** Graba en tramos sueltos: cada uno se reproduce solo, y si se pierde uno no se pierde el resto. */
class Grabadora {
  readonly #pista: MediaStream;
  readonly #tipo: string;
  readonly #alTerminar: Oidos['tramo'];
  #actual: MediaRecorder | null = null;
  #reloj: ReturnType<typeof setTimeout> | undefined;

  static crear(pista: MediaStream, alTerminar: Oidos['tramo']): Grabadora | null {
    if (typeof MediaRecorder === 'undefined') return null;
    const tipo = FORMATOS.find((t) => MediaRecorder.isTypeSupported(t));
    return tipo ? new Grabadora(pista, tipo, alTerminar) : null;
  }

  private constructor(pista: MediaStream, tipo: string, alTerminar: Oidos['tramo']) {
    this.#pista = pista;
    this.#tipo = tipo;
    this.#alTerminar = alTerminar;
  }

  empezar(): void {
    const grabador = new MediaRecorder(this.#pista, { mimeType: this.#tipo, videoBitsPerSecond: CALIDAD_VIDEO });
    const desde = performance.now();
    grabador.ondataavailable = async ({ data }) => {
      const duracion = performance.now() - desde;
      if (data.size > 0) this.#alTerminar(await data.arrayBuffer(), this.#tipo.split(';')[0]!, duracion);
    };
    grabador.start();
    this.#actual = grabador;
    this.#reloj = setTimeout(() => {
      grabador.stop();
      this.empezar();
    }, DURACION_TRAMO);
  }

  parar(): void {
    clearTimeout(this.#reloj);
    if (this.#actual?.state === 'recording') this.#actual.stop();
    this.#actual = null;
  }
}

/** La cámara trasera: se ve en pantalla, entrega un cuadro por segundo, graba y toma fotos. */
export class Camara {
  estado: EstadoCamara = 'apagada';
  readonly #video: HTMLVideoElement;
  readonly #al: Oidos;
  readonly #lienzo = document.createElement('canvas');
  #flujo: MediaStream | null = null;
  #grabadora: Grabadora | null = null;
  #cadaCuadro: ReturnType<typeof setInterval> | undefined;
  /** Cambia al soltar la cámara: así se sabe que lo que se estaba esperando ya no corre. */
  #pedido = 0;

  constructor(video: HTMLVideoElement, al: Oidos) {
    this.#video = video;
    this.#al = al;
  }

  #poner(estado: EstadoCamara) {
    this.estado = estado;
    this.#al.estado(estado);
  }

  async encender(): Promise<void> {
    if (this.estado !== 'encendida' && this.estado !== 'pidiendo') await this.#pedir(true);
  }

  async #pedir(reintenta: boolean): Promise<void> {
    this.#poner('pidiendo');
    const pedido = ++this.#pedido;
    let flujo: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
      flujo = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (pedido !== this.#pedido) {
        // Salió del recorrido mientras se pedía: no puede quedar prendida.
        for (const pista of flujo.getTracks()) pista.stop();
        return;
      }
      this.#flujo = flujo;
      // Al bloquear el celular o contestar una llamada, el sistema puede quitarla. Se escucha desde ya:
      // también puede cortarla apenas la entrega, y quedaría encendida en negro.
      const desde = performance.now();
      flujo.getVideoTracks()[0]!.onended = () => {
        this.#soltar();
        if (!reintenta || performance.now() - desde > RECIEN_ENTREGADA) return this.#poner('apagada');
        this.#poner('pidiendo');
        const espera = this.#pedido;
        setTimeout(() => espera === this.#pedido && void this.#pedir(false), PARA_VOLVER_A_PEDIRLA);
      };
      this.#video.srcObject = flujo;
      await this.#video.play();
    } catch (e) {
      if (pedido !== this.#pedido) return;
      const nombre = e instanceof DOMException ? e.name : '';
      this.#soltar();
      // Si ya la había entregado una vez, cámara hay.
      this.#poner(nombre === 'NotAllowedError' ? 'sin_permiso' : reintenta ? 'no_hay' : 'apagada');
      return;
    }
    if (pedido !== this.#pedido) return;
    this.#poner('encendida');
    this.#tomarCuadros();
    try {
      this.#grabadora = Grabadora.crear(flujo, this.#al.tramo);
      this.#grabadora?.empezar();
    } catch (e) {
      // Si este celular no puede grabar mientras conversa, quedan los cuadros (arquitectura, 14).
      console.warn('sin grabación:', e);
      this.#grabadora = null;
    }
  }

  #tomarCuadros() {
    const comparador = new Comparador();
    let ultimo = Number.NEGATIVE_INFINITY;
    let ocupado = false;
    this.#cadaCuadro = setInterval(async () => {
      if (ocupado || document.visibilityState === 'hidden' || this.#video.videoWidth === 0) return;
      ocupado = true;
      try {
        const cambio = comparador.comparar(this.#video);
        if (cambio < CAMBIO_MINIMO && performance.now() - ultimo < SIN_CAMBIOS) return;
        ultimo = performance.now();
        const { bytes } = await this.#dibujar(LADO_CUADRO, 0.6);
        this.#al.cuadro(bytes, cambio);
      } finally {
        ocupado = false;
      }
    }, CADA_CUADRO);
  }

  async #dibujar(ladoMayor: number, calidad: number): Promise<Foto> {
    const { videoWidth, videoHeight } = this.#video;
    const escala = Math.min(1, ladoMayor / Math.max(videoWidth, videoHeight));
    const ancho = Math.round(videoWidth * escala);
    const alto = Math.round(videoHeight * escala);
    Object.assign(this.#lienzo, { width: ancho, height: alto });
    this.#lienzo.getContext('2d')!.drawImage(this.#video, 0, 0, ancho, alto);
    return { bytes: await aJpeg(this.#lienzo, calidad), ancho, alto };
  }

  /** Una foto a la resolución completa del video. */
  async fotografiar(): Promise<Foto> {
    if (this.#video.videoWidth === 0) throw new Error('la cámara todavía no entrega imagen');
    return this.#dibujar(4096, 0.88);
  }

  /** Si se puede prender la luz, o nulo si este celular no deja. */
  get tieneLuz(): boolean {
    const pista = this.#flujo?.getVideoTracks()[0];
    return Boolean((pista?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch);
  }

  async alumbrar(prendida: boolean): Promise<void> {
    const pista = this.#flujo?.getVideoTracks()[0];
    await pista?.applyConstraints({ advanced: [{ torch: prendida } as MediaTrackConstraintSet] });
  }

  #soltar() {
    this.#pedido++;
    clearInterval(this.#cadaCuadro);
    this.#grabadora?.parar();
    this.#grabadora = null;
    for (const pista of this.#flujo?.getTracks() ?? []) {
      pista.onended = null;
      pista.stop();
    }
    this.#flujo = null;
    this.#video.srcObject = null;
  }

  apagar(): void {
    this.#soltar();
    this.#poner('apagada');
  }
}

/** Una foto elegida desde el propio celular, cuando la cámara en vivo no está disponible. */
export async function fotoDeArchivo(archivo: Blob): Promise<Foto> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, 2400 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  Object.assign(lienzo, { width: Math.round(imagen.width * escala), height: Math.round(imagen.height * escala) });
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return { bytes: await aJpeg(lienzo, 0.88), ancho: lienzo.width, alto: lienzo.height };
}
