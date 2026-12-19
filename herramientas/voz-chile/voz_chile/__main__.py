"""Comandos: python -m voz_chile --help"""

import argparse
import asyncio
import sys
from pathlib import Path

from .voces import Biblioteca, ErrorDeVoz, Voz, leer_audio, preparar

URL = "http://127.0.0.1:8000"


def argumentos() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="python -m voz_chile")
    p.add_argument("--carpeta", type=Path, default=Path("voces"), help="dónde se guardan las voces")
    sub = p.add_subparsers(dest="orden", required=True)

    c = sub.add_parser("instalar-voces", help="descarga el paquete de voces chilenas")
    c.add_argument("--por-genero", type=int, help="máximo de voces por género (por defecto, todas)")

    sub.add_parser("listar", help="muestra las voces instaladas")

    c = sub.add_parser("clonar", help="crea una voz a partir de una grabación")
    c.add_argument("id", help="por ejemplo: mi-voz")
    c.add_argument("audio", type=Path, help="grabación de 8 a 15 segundos")
    c.add_argument("--texto", default="", help="transcripción exacta; mejora mucho el parecido")
    c.add_argument("--nombre")
    c.add_argument("--reemplazar", action="store_true")
    c.add_argument(
        "--tengo-permiso", action="store_true", help="confirmas que la persona autorizó clonar su voz"
    )

    c = sub.add_parser("servir", help="inicia el servidor")
    c.add_argument("--host", default="127.0.0.1")
    c.add_argument("--puerto", type=int, default=8000)
    c.add_argument("--modelo", default="openbmb/VoxCPM2")
    c.add_argument("--memoria", type=float, default=0.7, help="fracción de VRAM que puede reservar")
    c.add_argument("--pasos", type=int, default=10, help="menos pasos = más rápido y menos calidad")

    c = sub.add_parser("hablar", help="genera un WAV con el servidor en marcha")
    c.add_argument("voz")
    c.add_argument("texto")
    c.add_argument("--estilo")
    c.add_argument("--salida", type=Path, default=Path("salida.wav"))
    c.add_argument("--url", default=URL)

    c = sub.add_parser("medir", help="mide la latencia con el servidor en marcha")
    c.add_argument("voz")
    c.add_argument("--veces", type=int, default=20)
    c.add_argument("--simultaneas", type=int, default=1)
    c.add_argument("--limite", type=float, default=250, help="milisegundos")
    c.add_argument("--url", default=URL)
    return p


def hablar(a) -> None:
    import httpx
    import numpy as np
    import soundfile as sf

    pedido = {"input": a.texto, "voice": a.voz, "estilo": a.estilo, "response_format": "pcm"}
    r = httpx.post(f"{a.url}/v1/audio/speech", json=pedido, timeout=300)
    if r.is_error:
        raise ErrorDeVoz(f"El servidor respondió {r.status_code}: {r.text}")
    sf.write(a.salida, np.frombuffer(r.content, "<i2"), int(r.headers["x-audio-sample-rate"]))
    print(f"Guardado en {a.salida}")


def ejecutar(a) -> int:
    biblioteca = Biblioteca(a.carpeta)
    if a.orden == "instalar-voces":
        from .paquete_chile import instalar

        print(f"{instalar(biblioteca, a.por_genero)} voces instaladas en {a.carpeta}")
    elif a.orden == "listar":
        for voz in biblioteca.listar():
            print(f"{voz.id:<20} {voz.nombre:<24} {voz.licencia}")
    elif a.orden == "clonar":
        if not a.tengo_permiso:
            raise ErrorDeVoz("Agrega --tengo-permiso si es tu voz o la persona te autorizó")
        voz = Voz(a.id, a.nombre or a.id, " ".join(a.texto.split()), "Clonada con permiso", "Privada")
        duracion = biblioteca.guardar(voz, preparar(leer_audio(a.audio)), a.reemplazar)
        print(f"Voz '{a.id}' guardada ({duracion:.1f} s). Ya puedes usarla, sin reiniciar el servidor.")
        if not voz.texto:
            print("Sugerencia: agrega --texto con la transcripción exacta para un mejor parecido.")
    elif a.orden == "servir":
        import uvicorn

        from .servidor import crear_app, crear_motor

        app = crear_app(lambda: crear_motor(a.modelo, a.memoria, a.pasos), biblioteca)
        uvicorn.run(app, host=a.host, port=a.puerto)
    elif a.orden == "hablar":
        hablar(a)
    elif a.orden == "medir":
        from .medir import medir

        return 0 if asyncio.run(medir(a.url, a.voz, a.veces, a.simultaneas, a.limite)) else 1
    return 0


def main() -> int:
    import httpx

    try:
        return ejecutar(argumentos().parse_args())
    except ErrorDeVoz as e:
        print(f"Error: {e}", file=sys.stderr)
    except httpx.ConnectError:
        print("Error: no hay conexión. ¿Está el servidor en marcha (o internet)?", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
