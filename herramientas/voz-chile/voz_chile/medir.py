"""Mide el tiempo hasta el primer audio, visto desde el cliente."""

import asyncio
import time
from itertools import count

import httpx
import numpy as np

FRASES = [
    "Hola, ¿cómo estás? Te llamo para confirmar tu hora de mañana.",
    "Ya po, no te preocupes, lo revisamos altiro y te aviso.",
    "El despacho a Puerto Montt demora entre tres y cinco días hábiles.",
    "Tu pedido cuesta $15.990 y puedes retirarlo en la tienda de Providencia.",
]


def silencio_inicial(audio: np.ndarray, frecuencia: int) -> float:
    """Segundos hasta que se oye algo (1 % del volumen máximo posible)."""
    sonido = np.flatnonzero(np.abs(audio.astype(np.int32)) > 327)
    return float(sonido[0] / frecuencia) if len(sonido) else len(audio) / frecuencia


async def _uno(cliente: httpx.AsyncClient, voz: str, texto: str) -> tuple[float, float, float, float]:
    """Segundos hasta el primer audio, hasta oír la voz, en total y de audio generado."""
    inicio = time.perf_counter()
    primero, partes = None, []
    pedido = {"input": texto, "voice": voz, "response_format": "pcm"}
    async with cliente.stream("POST", "/v1/audio/speech", json=pedido) as r:
        if r.is_error:
            await r.aread()
            raise SystemExit(f"El servidor respondió {r.status_code}: {r.text}")
        frecuencia = int(r.headers["x-audio-sample-rate"])
        async for datos in r.aiter_raw():
            primero = primero or time.perf_counter() - inicio
            partes.append(datos)
    total = time.perf_counter() - inicio
    audio = np.frombuffer(b"".join(partes), "<i2")
    return primero, primero + silencio_inicial(audio, frecuencia), total, len(audio) / frecuencia


async def medir(url: str, voz: str, veces: int, simultaneas: int, limite_ms: float) -> bool:
    turnos = count()
    resultados = []

    async with httpx.AsyncClient(base_url=url, timeout=120) as cliente:
        await _uno(cliente, voz, FRASES[0])  # abre la conexión; no se cuenta

        async def trabajador():
            while (n := next(turnos)) < veces:
                resultados.append(await _uno(cliente, voz, FRASES[n % len(FRASES)]))

        await asyncio.gather(*(trabajador() for _ in range(simultaneas)))

    primeros = np.array([r[0] for r in resultados]) * 1000
    audibles = np.array([r[1] for r in resultados]) * 1000
    rtf = np.array([total / audio for _, _, total, audio in resultados])
    p50, p95 = np.percentile(primeros, [50, 95])
    print(f"Voz {voz}, {veces} pedidos, {simultaneas} a la vez")
    print(f"Primer audio: p50 {p50:.0f} ms | p95 {p95:.0f} ms | máximo {primeros.max():.0f} ms")
    print(f"Voz audible (suma el silencio inicial): p50 {np.median(audibles):.0f} ms")
    print(f"RTF medio: {rtf.mean():.2f} (menos de 1 = más rápido que el tiempo real)")
    cumple = bool(p95 <= limite_ms and rtf.max() < 1)
    print(f"{'CUMPLE' if cumple else 'NO CUMPLE'} el límite de {limite_ms:.0f} ms (p95) en tiempo real")
    return cumple
