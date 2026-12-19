"""Guarda y carga voces. Cada voz es una carpeta con voz.json y referencia.wav."""

import io
import json
import re
import shutil
import subprocess
from dataclasses import asdict, dataclass
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf

FRECUENCIA = 16_000  # la que usa el codificador de VoxCPM2
MINIMO_S, MAXIMO_S = 3, 30
PAUSA_LARGA_S, HABLA_MINIMA_S = 0.5, 0.25


class ErrorDeVoz(ValueError):
    """Problema que la persona puede corregir."""


@dataclass
class Voz:
    id: str
    nombre: str
    texto: str  # transcripción exacta de la referencia; vacío si no se conoce
    origen: str
    licencia: str


def leer_audio(ruta: Path) -> np.ndarray:
    """Lee cualquier formato y lo deja en mono a 16 kHz."""
    if not ruta.is_file():
        raise ErrorDeVoz(f"No existe el archivo {ruta}")
    try:
        audio, frecuencia = sf.read(ruta, dtype="float32", always_2d=True)
    except sf.LibsndfileError:  # m4a, aac, video…
        if not shutil.which("ffmpeg"):
            raise ErrorDeVoz("Para este formato instala ffmpeg: sudo apt install ffmpeg") from None
        r = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(ruta.resolve()), "-f", "wav", "-ac", "1", "-"],
            capture_output=True,
        )
        if r.returncode:
            raise ErrorDeVoz(f"ffmpeg no pudo leer {ruta.name}: {r.stderr.decode().strip()}") from None
        audio, frecuencia = sf.read(io.BytesIO(r.stdout), dtype="float32", always_2d=True)
    return librosa.resample(audio.mean(axis=1), orig_sr=frecuencia, target_sr=FRECUENCIA)


def preparar(audio: np.ndarray) -> np.ndarray:
    """Quita silencios largos y golpes sueltos, y ajusta el volumen.

    El modelo imita las pausas de la referencia: un silencio largo retrasa la voz.
    """
    if not len(audio) or np.abs(audio).max() < 0.005:
        raise ErrorDeVoz("El audio está en silencio")
    bloques: list[list[int]] = []
    for inicio, fin in librosa.effects.split(audio, top_db=30):
        if bloques and inicio - bloques[-1][1] < PAUSA_LARGA_S * FRECUENCIA:
            bloques[-1][1] = fin
        else:
            bloques.append([inicio, fin])
    margen = int(0.05 * FRECUENCIA)
    pausa = np.zeros(int(0.2 * FRECUENCIA), dtype=np.float32)
    partes = []
    for inicio, fin in bloques:
        if fin - inicio >= HABLA_MINIMA_S * FRECUENCIA:
            partes += [audio[max(0, inicio - margen) : fin + margen], pausa]
    if not partes:
        raise ErrorDeVoz("No encontré voz en el audio")
    audio = np.concatenate(partes[:-1])
    return audio / np.abs(audio).max() * 0.9


class Biblioteca:
    def __init__(self, carpeta: Path):
        self.carpeta = Path(carpeta)

    def _ruta(self, id: str) -> Path:
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", id):
            raise ErrorDeVoz("El id solo puede tener minúsculas sin tilde, números y guiones")
        return self.carpeta / id

    def listar(self) -> list[Voz]:
        return [self.obtener(p.parent.name) for p in sorted(self.carpeta.glob("*/voz.json"))]

    def obtener(self, id: str) -> Voz:
        ficha = self._ruta(id) / "voz.json"
        if not ficha.is_file():
            raise ErrorDeVoz(f"No existe la voz '{id}'")
        return Voz(**json.loads(ficha.read_text(encoding="utf-8")))

    def audio(self, id: str) -> bytes:
        return (self._ruta(id) / "referencia.wav").read_bytes()

    def version(self, id: str) -> int:
        """Cambia cuando se vuelve a guardar la voz."""
        return (self._ruta(id) / "voz.json").stat().st_mtime_ns

    def guardar(self, voz: Voz, audio: np.ndarray, reemplazar: bool = False) -> float:
        """Guarda la voz y devuelve la duración de la referencia en segundos."""
        ruta = self._ruta(voz.id)
        if (ruta / "voz.json").exists() and not reemplazar:
            raise ErrorDeVoz(f"La voz '{voz.id}' ya existe; usa --reemplazar")
        duracion = len(audio) / FRECUENCIA
        if not MINIMO_S <= duracion <= MAXIMO_S:
            raise ErrorDeVoz(
                f"La referencia dura {duracion:.1f} s; debe durar entre {MINIMO_S} y {MAXIMO_S} (ideal: 8 a 15)"
            )
        ruta.mkdir(parents=True, exist_ok=True)
        sf.write(ruta / "referencia.wav", audio, FRECUENCIA, subtype="PCM_16")
        (ruta / "voz.json").write_text(
            json.dumps(asdict(voz), ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return duracion
