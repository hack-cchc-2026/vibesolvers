"""Paquete de voces chilenas a partir de SLR71 (Google, CC BY-SA 4.0).

Los zip suman 1,4 GB, pero solo hacen falta dos frases por hablante: se leen
por rangos HTTP y se baja únicamente lo necesario.
"""

import io
import zipfile
from collections import defaultdict
from pathlib import PurePosixPath

import httpx
import librosa
import numpy as np
import soundfile as sf

from .voces import FRECUENCIA, Biblioteca, Voz, preparar

BASE = "https://www.openslr.org/resources/71"
GENEROS = {"female": "mujer", "male": "hombre"}
LICENCIA = "CC BY-SA 4.0"
ORIGEN = "OpenSLR SLR71, Chilean Spanish, © 2018-2019 Google, Inc. https://openslr.org/71"
PAUSA = np.zeros(int(0.25 * FRECUENCIA), dtype=np.float32)


class ArchivoRemoto(io.RawIOBase):
    """Archivo de solo lectura sobre HTTP Range."""

    def __init__(self, cliente: httpx.Client, url: str):
        self.cliente, self.url, self.pos = cliente, url, 0
        r = cliente.head(url)
        r.raise_for_status()
        self.largo = int(r.headers["content-length"])

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, desplazamiento: int, desde: int = io.SEEK_SET) -> int:
        base = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.largo}[desde]
        self.pos = base + desplazamiento
        return self.pos

    def readinto(self, destino) -> int:
        fin = min(self.pos + len(destino), self.largo)
        if fin <= self.pos:
            return 0
        r = self.cliente.get(self.url, headers={"Range": f"bytes={self.pos}-{fin - 1}"})
        r.raise_for_status()
        if r.status_code != 206:
            raise OSError("El servidor no admite descargas parciales")
        destino[: len(r.content)] = r.content
        self.pos += len(r.content)
        return len(r.content)


def elegir(frases: dict[str, str]) -> list[str]:
    """Las dos frases más cercanas a 80 letras: unos 5 segundos de habla cada una.

    Se mira el texto y no la duración, porque hay clips con silencios largos.
    """
    return sorted(frases, key=lambda clave: (abs(len(frases[clave]) - 80), clave))[:2]


def instalar(biblioteca: Biblioteca, por_genero: int | None = None, avisar=print) -> int:
    total = 0
    with httpx.Client(timeout=60, follow_redirects=True) as cliente:
        for genero, etiqueta in GENEROS.items():
            r = cliente.get(f"{BASE}/line_index_{genero}.tsv")
            r.raise_for_status()
            textos = dict(linea.split("\t", 1) for linea in r.text.splitlines() if "\t" in linea)

            remoto = ArchivoRemoto(cliente, f"{BASE}/es_cl_{genero}.zip")
            with zipfile.ZipFile(io.BufferedReader(remoto, 1 << 18)) as z:
                hablantes = defaultdict(dict)
                miembros = {}
                for info in z.infolist():
                    clave = PurePosixPath(info.filename).stem
                    if clave in textos:
                        miembros[clave] = info
                        hablantes[clave.rsplit("_", 1)[0]][clave] = " ".join(textos[clave].split())

                for n, hablante in enumerate(sorted(hablantes)[:por_genero], 1):
                    partes, frases = [], []
                    for clave in elegir(hablantes[hablante]):
                        audio, frecuencia = sf.read(io.BytesIO(z.read(miembros[clave])), dtype="float32")
                        audio = librosa.resample(audio, orig_sr=frecuencia, target_sr=FRECUENCIA)
                        partes += [preparar(audio), PAUSA]
                        frase = hablantes[hablante][clave]
                        frases.append(frase if frase[-1] in ".?!" else frase + ".")
                    voz = Voz(
                        id=f"cl-{etiqueta}-{n:02}",
                        nombre=f"Chile, {etiqueta} {n}",
                        texto=" ".join(frases),
                        origen=f"{ORIGEN} (hablante {hablante}, audio recortado y unido)",
                        licencia=LICENCIA,
                    )
                    duracion = biblioteca.guardar(voz, np.concatenate(partes[:-1]), reemplazar=True)
                    avisar(f"{voz.id}  {duracion:4.1f} s  {voz.texto}")
                    total += 1
    return total
