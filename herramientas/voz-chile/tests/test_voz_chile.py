import inspect
import io

import numpy as np
import pytest
import soundfile as sf
from fastapi.testclient import TestClient

from voz_chile.medir import silencio_inicial
from voz_chile.paquete_chile import elegir
from voz_chile.servidor import crear_app
from voz_chile.texto import dividir, normalizar
from voz_chile.voces import FRECUENCIA, Biblioteca, ErrorDeVoz, Voz, leer_audio, preparar


class MotorFalso:
    def __init__(self):
        self.pedidos, self.codificaciones, self.detenido = [], 0, False

    async def wait_for_ready(self): ...

    async def get_model_info(self):
        return {"sample_rate": 48_000}

    async def encode_latents(self, wav, wav_format):
        self.codificaciones += 1
        return b"latentes"

    async def generate(self, target_text, **opciones):
        self.pedidos.append({"target_text": target_text, **opciones})
        if "falla" in target_text:
            raise ValueError("texto no admitido")
        for _ in range(3):
            yield np.full(7680, 0.5, dtype=np.float32)

    async def stop(self):
        self.detenido = True


def tono(segundos):
    return 0.5 * np.sin(np.arange(int(segundos * FRECUENCIA)) / 10).astype(np.float32)


@pytest.fixture
def biblioteca(tmp_path):
    b = Biblioteca(tmp_path / "voces")
    b.guardar(Voz("con-texto", "A", "Hola po.", "x", "y"), tono(5))
    b.guardar(Voz("sin-texto", "B", "", "x", "y"), tono(5))
    return b


@pytest.fixture
def servicio(biblioteca):
    motor = MotorFalso()
    with TestClient(crear_app(lambda: motor, biblioteca)) as cliente:
        motor.pedidos.clear()
        yield cliente, motor
    assert motor.detenido


def pedir(cliente, **datos):
    return cliente.post("/v1/audio/speech", json={"input": "Hola", "voice": "con-texto"} | datos)


@pytest.mark.parametrize(
    "entrada, salida",
    [
        ("Cuesta $15.990.", "Cuesta quince mil novecientos noventa pesos."),
        ("$21.000", "veintiún mil pesos"),
        ("$101.500", "ciento un mil quinientos pesos"),
        ("Son $1", "Son un peso"),
        ("$1.000.000", "un millón de pesos"),
        ("$2.500.000", "dos millones quinientos mil pesos"),
        ("$301", "trescientos un pesos"),
        ("IVA 19%", "IVA diecinueve por ciento"),
        ("sube 3,5 %", "sube tres coma cinco por ciento"),
        ("Hay 1.500 casas", "Hay mil quinientos casas"),
        ("RUT 12.345.678-5", "RUT 12.345.678-5"),
        ("el 18.09.2026 a las 10:30", "el 18.09.2026 a las 10:30"),
    ],
)
def test_normalizar(entrada, salida):
    assert normalizar(entrada) == salida


def test_dividir_no_pierde_palabras():
    texto = "Una frase corta. " * 30 + "palabra " * 100 + "x" * 700
    trozos = dividir(texto)
    assert all(0 < len(t) <= 300 for t in trozos)
    assert "".join(trozos).replace(" ", "") == texto.replace(" ", "")


def test_wav_y_pcm(servicio):
    cliente, _ = servicio
    wav = pedir(cliente)
    assert wav.status_code == 200 and wav.headers["content-type"] == "audio/wav"
    pcm = pedir(cliente, response_format="pcm").content
    assert wav.content[:4] == b"RIFF" and wav.content[44:] == pcm
    assert len(pcm) == 3 * 7680 * 2


def test_modo_de_clonacion(servicio):
    cliente, motor = servicio
    pedir(cliente)
    assert motor.pedidos[-1]["prompt_text"] == "Hola po. "
    pedir(cliente, estilo="alegre")
    assert motor.pedidos[-1]["target_text"] == "(alegre)Hola" and "prompt_text" not in motor.pedidos[-1]
    pedir(cliente, voice="sin-texto")
    assert "prompt_latents" not in motor.pedidos[-1] and "ref_audio_latents" in motor.pedidos[-1]


def test_latentes_en_memoria_y_voz_nueva_sin_reiniciar(servicio, biblioteca):
    cliente, motor = servicio
    pedir(cliente)
    pedir(cliente)
    assert motor.codificaciones == 2  # una por voz, al arrancar
    biblioteca.guardar(Voz("nueva", "C", "", "x", "y"), tono(5))
    assert pedir(cliente, voice="nueva").status_code == 200
    assert motor.codificaciones == 3


def test_errores_http(servicio):
    cliente, _ = servicio
    assert pedir(cliente, voice="no-existe").status_code == 404
    assert pedir(cliente, voice="../../etc").status_code == 404
    assert pedir(cliente, input="   ").status_code == 400
    assert pedir(cliente, input="falla").status_code == 400
    assert pedir(cliente, response_format="mp3").status_code == 422
    assert cliente.get("/").status_code == 200 and len(cliente.get("/voces").json()) == 2


def test_biblioteca_valida(biblioteca):
    voz = Voz("con-texto", "A", "", "x", "y")
    with pytest.raises(ErrorDeVoz, match="ya existe"):
        biblioteca.guardar(voz, tono(5))
    for segundos in (1, 40):
        with pytest.raises(ErrorDeVoz, match="dura"):
            biblioteca.guardar(voz, tono(segundos), reemplazar=True)
    with pytest.raises(ErrorDeVoz, match="silencio"):
        preparar(np.zeros(1000, dtype=np.float32))


def test_preparar_quita_silencios_y_golpes():
    silencio, golpe = np.zeros(3 * FRECUENCIA, np.float32), tono(0.02)
    limpio = preparar(np.concatenate([golpe, silencio, tono(2), silencio, tono(2), silencio, golpe]))
    assert 4 < len(limpio) / FRECUENCIA < 4.8  # 10+ s de silencio menos


def test_leer_audio_estereo(tmp_path):
    sf.write(tmp_path / "a.wav", np.stack([tono(4)] * 2, axis=1), 48_000)
    assert len(leer_audio(tmp_path / "a.wav")) == pytest.approx(4 * FRECUENCIA / 3, abs=2)


def test_elegir_prefiere_frases_de_80_letras():
    assert elegir({f"c{n}": "a" * n for n in (10, 70, 82, 200)}) == ["c82", "c70"]


def test_silencio_inicial():
    audio = np.concatenate([np.zeros(4800, np.int16), np.full(100, -32768, np.int16)])
    assert silencio_inicial(audio, 48_000) == 0.1


def test_el_motor_real_acepta_los_mismos_parametros():
    servidor = pytest.importorskip("nanovllm_voxcpm.models.voxcpm2.server")
    pool = servidor.AsyncVoxCPMServerPool if hasattr(servidor, "AsyncVoxCPMServerPool") else servidor.AsyncVoxCPM2ServerPool
    parametros = inspect.signature(pool.generate).parameters
    assert {"target_text", "ref_audio_latents", "prompt_latents", "prompt_text",
            "cfg_value", "max_generate_length", "seed"} <= set(parametros)  # fmt: skip
    for metodo in ("wait_for_ready", "get_model_info", "encode_latents", "stop"):
        assert inspect.iscoroutinefunction(getattr(pool, metodo))
