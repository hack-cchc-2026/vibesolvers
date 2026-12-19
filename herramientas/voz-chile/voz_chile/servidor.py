"""Servidor HTTP de voz con streaming, compatible con /v1/audio/speech de OpenAI."""

import logging
import struct
from contextlib import aclosing, asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, Literal

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from .texto import dividir, normalizar
from .voces import Biblioteca, ErrorDeVoz, Voz

log = logging.getLogger("uvicorn.error")


def crear_motor(modelo: str, memoria: float, pasos: int):
    """Carga VoxCPM2 en la GPU. Debe llamarse dentro de un bucle asyncio."""
    from nanovllm_voxcpm import VoxCPM

    return VoxCPM.from_pretrained(
        model=modelo,
        devices=[0],
        inference_timesteps=pasos,
        max_num_seqs=4,
        max_model_len=2048,
        max_num_batched_tokens=2048,
        gpu_memory_utilization=memoria,
    )


class Pedido(BaseModel):
    input: str = Field(min_length=1, max_length=5000)
    voice: str
    response_format: Literal["wav", "pcm"] = "wav"
    estilo: str | None = Field(None, max_length=200, description="Ej.: 'tono alegre, más rápido'")
    seed: int | None = None


def a_pcm(audio: np.ndarray) -> bytes:
    return (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()


def cabecera_wav(frecuencia: int) -> bytes:
    """Cabecera con largo desconocido: permite reproducir mientras se genera."""
    sin_fin = 0xFFFFFFFF
    return struct.pack(
        "<4sI4s4sIHHIIHH4sI", b"RIFF", sin_fin, b"WAVE", b"fmt ", 16, 1, 1,
        frecuencia, frecuencia * 2, 2, 16, b"data", sin_fin,
    )  # fmt: skip


class Sintetizador:
    def __init__(self, motor, biblioteca: Biblioteca):
        self.motor, self.biblioteca = motor, biblioteca
        self._latentes: dict[str, tuple[int, bytes]] = {}

    async def latentes(self, voz: Voz) -> bytes:
        """Codifica la referencia una sola vez por voz; repetirlo costaría latencia."""
        version = self.biblioteca.version(voz.id)
        guardado = self._latentes.get(voz.id)
        if guardado is None or guardado[0] != version:
            guardado = (version, await self.motor.encode_latents(self.biblioteca.audio(voz.id), "wav"))
            self._latentes[voz.id] = guardado
        return guardado[1]

    async def generar(
        self, texto: str, voz: Voz, estilo: str | None = None, seed: int | None = None
    ) -> AsyncIterator[np.ndarray]:
        latentes = await self.latentes(voz)
        for trozo in dividir(normalizar(texto)):
            opciones = {"ref_audio_latents": latentes, "cfg_value": 2.0}
            if seed is not None:
                opciones["seed"] = seed
            if estilo:
                # El modelo solo obedece el estilo si no continúa la grabación original.
                trozo = f"({estilo}){trozo}"
            elif voz.texto:
                # Continuar la grabación conserva mejor el acento y el ritmo.
                opciones |= {"prompt_latents": latentes, "prompt_text": voz.texto + " "}
            # Cada paso son 160 ms. El tope evita que una falla genere audio sin fin.
            opciones["max_generate_length"] = 40 + len(trozo)
            async with aclosing(self.motor.generate(target_text=trozo, **opciones)) as flujo:
                async for audio in flujo:
                    yield audio


def crear_app(fabrica_motor, biblioteca: Biblioteca) -> FastAPI:
    @asynccontextmanager
    async def ciclo(app: FastAPI):
        motor = fabrica_motor()
        try:
            await motor.wait_for_ready()
            app.state.frecuencia = int((await motor.get_model_info())["sample_rate"])
            app.state.sintetizador = sintetizador = Sintetizador(motor, biblioteca)
            voces = biblioteca.listar()
            for voz in voces:
                await sintetizador.latentes(voz)
            if voces:
                async for _ in sintetizador.generar("Hola, esto es una prueba.", voces[0]):
                    pass
            else:
                log.warning("No hay voces. Ejecuta: python -m voz_chile instalar-voces")
            log.info("Listo con %d voces", len(voces))
            yield
        finally:
            await motor.stop()

    app = FastAPI(title="Voz Chile", lifespan=ciclo)

    @app.get("/")
    async def pagina():
        return FileResponse(Path(__file__).with_name("pagina.html"))

    @app.get("/health")
    async def salud():
        return {"status": "ok"}

    @app.get("/voces")
    async def voces() -> list[Voz]:
        return biblioteca.listar()

    @app.post("/v1/audio/speech")
    async def hablar(pedido: Pedido):
        try:
            voz = biblioteca.obtener(pedido.voice)
        except ErrorDeVoz as e:
            raise HTTPException(404, str(e)) from None
        if not pedido.input.strip():
            raise HTTPException(400, "El texto está vacío")

        flujo = app.state.sintetizador.generar(pedido.input, voz, pedido.estilo, pedido.seed)
        # Se espera el primer trozo para que un error llegue como error HTTP.
        try:
            primero = await anext(flujo)
        except StopAsyncIteration:
            raise HTTPException(500, "El modelo no generó audio") from None
        except ValueError as e:
            raise HTTPException(400, str(e)) from None

        frecuencia = app.state.frecuencia

        async def cuerpo():
            async with aclosing(flujo):
                inicio = cabecera_wav(frecuencia) if pedido.response_format == "wav" else b""
                yield inicio + a_pcm(primero)
                async for audio in flujo:
                    yield a_pcm(audio)

        tipo = "audio/wav" if pedido.response_format == "wav" else f"audio/L16;rate={frecuencia};channels=1"
        return StreamingResponse(cuerpo(), media_type=tipo, headers={"X-Audio-Sample-Rate": str(frecuencia)})

    return app
