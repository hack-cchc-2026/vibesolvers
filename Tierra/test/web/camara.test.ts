import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Camara, type EstadoCamara } from '../../web/inspeccion/camara.ts';

/** Una cámara que el sistema puede cortar cuando quiera. */
class Pista {
  readyState = 'live';
  onended: (() => void) | null = null;
  stop() {
    this.readyState = 'ended';
  }
  cortar() {
    this.readyState = 'ended';
    this.onended?.();
  }
}

/** El navegador, reducido a lo que la cámara le pide. */
function preparar() {
  const pedidos: { listo(flujo: unknown): void; falla(e: Error): void }[] = [];
  const estados: EstadoCamara[] = [];
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia: () => new Promise((listo, falla) => pedidos.push({ listo, falla })) },
  });
  vi.stubGlobal('document', { createElement: () => ({}), visibilityState: 'hidden' });
  let seVe = () => {};
  const video = { srcObject: null as unknown, play: () => new Promise<void>((listo) => (seVe = listo)) };
  const camara = new Camara(video as unknown as HTMLVideoElement, {
    estado: (e) => estados.push(e),
    cuadro() {},
    tramo() {},
  });
  const unMomento = () => vi.advanceTimersByTimeAsync(0);
  return {
    camara,
    video,
    pedidos,
    estados,
    async entregar() {
      const pista = new Pista();
      pedidos.at(-1)!.listo({ getTracks: () => [pista], getVideoTracks: () => [pista] });
      await unMomento();
      return pista;
    },
    async mostrar() {
      seVe();
      await unMomento();
    },
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('cuando el sistema corta la cámara', () => {
  /** La corta antes de que se alcance a ver. */
  async function recienCortada() {
    const t = preparar();
    void t.camara.encender();
    (await t.entregar()).cortar();
    await t.mostrar();
    expect(t.camara.estado).toBe('pidiendo');
    return t;
  }

  test('apenas la entrega: se pide otra vez y queda encendida', async () => {
    const t = await recienCortada();
    expect(t.pedidos).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.pedidos).toHaveLength(2);
    const segunda = await t.entregar();
    await t.mostrar();
    expect(t.camara.estado).toBe('encendida');
    expect(segunda.readyState).toBe('live');
    t.camara.apagar();
  });

  test('dos veces seguidas: no insiste más, y dice que está apagada', async () => {
    const t = await recienCortada();
    await vi.advanceTimersByTimeAsync(1000);
    (await t.entregar()).cortar();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.pedidos).toHaveLength(2);
    expect(t.camara.estado).toBe('apagada');
    expect(t.video.srcObject).toBeNull();
  });

  test('y ya no la devuelve: está apagada, no es que falte', async () => {
    const t = await recienCortada();
    await vi.advanceTimersByTimeAsync(1000);
    t.pedidos.at(-1)!.falla(new DOMException('', 'NotFoundError'));
    await vi.advanceTimersByTimeAsync(0);
    expect(t.camara.estado).toBe('apagada');
  });

  test('y entremedio se sale del recorrido: no se vuelve a pedir', async () => {
    const t = await recienCortada();
    t.camara.apagar();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.pedidos).toHaveLength(1);
  });

  test('en medio de la visita, como en una llamada: no la pide sola', async () => {
    const t = preparar();
    void t.camara.encender();
    const pista = await t.entregar();
    await t.mostrar();
    await vi.advanceTimersByTimeAsync(10_000);
    pista.cortar();
    expect(t.pedidos).toHaveLength(1);
    expect(t.estados).toEqual(['pidiendo', 'encendida', 'apagada']);
  });
});

test('si se sale del recorrido mientras se pide, no queda prendida', async () => {
  const t = preparar();
  void t.camara.encender();
  t.camara.apagar();
  const pista = await t.entregar();
  expect(pista.readyState).toBe('ended');
  expect(t.camara.estado).toBe('apagada');
});
