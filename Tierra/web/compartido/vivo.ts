import type { Cambio } from '../../src/almacen/vivo.ts';

const LATIDO = 20_000;
const ESPERA_MAXIMA = 15_000;
/** Con este código cierra el servidor cuando a la persona le quitaron el acceso. */
const SIN_ACCESO = 4001;

interface Oidos {
  cambios(lista: Cambio[]): void;
  conexion(abierta: boolean): void;
  sinAcceso?(): void;
}

/** Escucha lo que cambia en el proyecto y se reconecta sola. Devuelve cómo dejar de escuchar. */
export function escuchar(proyecto: string, inspeccion: string | null, al: Oidos): () => void {
  let ws: WebSocket | null = null;
  let intentos = 0;
  let terminado = false;
  let respondio = true;
  let reintento: ReturnType<typeof setTimeout> | undefined;

  const direccion = new URL(`/api/p/${proyecto}/vivo`, location.href);
  direccion.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  if (inspeccion) direccion.searchParams.set('inspeccion', inspeccion);

  /** Una conexión muerta puede tardar minutos en avisar que se cerró: se la deja y se abre otra. */
  function soltar() {
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = null;
    ws.close();
    ws = null;
    al.conexion(false);
  }

  function reconectar() {
    clearTimeout(reintento);
    if (terminado) return;
    reintento = setTimeout(conectar, Math.min(ESPERA_MAXIMA, 500 * 2 ** intentos++));
  }

  function conectar() {
    clearTimeout(reintento);
    soltar();
    ws = new WebSocket(direccion);
    respondio = true;
    ws.onopen = () => {
      intentos = 0;
      al.conexion(true);
    };
    ws.onmessage = ({ data }) => {
      respondio = true;
      if (data === 'pong') return;
      const aviso = JSON.parse(data as string) as { tipo: string; cambios: Cambio[] };
      if (aviso.tipo === 'cambios') al.cambios(aviso.cambios);
    };
    ws.onclose = ({ code }) => {
      ws = null;
      al.conexion(false);
      if (code !== SIN_ACCESO) return reconectar();
      terminado = true;
      al.sinAcceso?.();
    };
  }

  function comprobar() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!respondio) {
      soltar();
      return reconectar();
    }
    respondio = false;
    ws.send('ping');
  }

  function alVolver() {
    if (terminado || document.visibilityState === 'hidden') return;
    intentos = 0;
    if (ws?.readyState === WebSocket.OPEN) comprobar();
    else if (ws?.readyState !== WebSocket.CONNECTING) conectar();
  }

  const latido = setInterval(comprobar, LATIDO);
  window.addEventListener('online', alVolver);
  document.addEventListener('visibilitychange', alVolver);
  conectar();

  return () => {
    terminado = true;
    clearTimeout(reintento);
    clearInterval(latido);
    window.removeEventListener('online', alVolver);
    document.removeEventListener('visibilitychange', alVolver);
    soltar();
  };
}
