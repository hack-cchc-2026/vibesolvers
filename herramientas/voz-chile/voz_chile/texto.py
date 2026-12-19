"""Prepara texto en español de Chile para que el modelo lo lea bien."""

import re

from num2words import num2words

NUMERO = r"\d{1,3}(?:\.\d{3})+|\d+"


def _palabras(numero: str) -> str:
    palabras = num2words(int(numero.replace(".", "")), lang="es")
    # num2words escribe "veintiuno mil"; lo correcto es "veintiún mil".
    palabras = re.sub(r"\bveintiuno (?=mil)", "veintiún ", palabras)
    return re.sub(r"\buno (?=mil)", "un ", palabras)


def _ante_sustantivo(numero: str) -> str:
    """"veintiuno" -> "veintiún", para "veintiún pesos"."""
    palabras = _palabras(numero)
    if palabras.endswith("veintiuno"):
        return palabras[:-9] + "veintiún"
    return palabras[:-1] if palabras.endswith("uno") else palabras


def _pesos(m: re.Match) -> str:
    palabras = _ante_sustantivo(m[1])
    if palabras == "un":
        return "un peso"
    de = " de" if palabras.endswith(("millón", "millones")) else ""
    return f"{palabras}{de} pesos"


def _porcentaje(m: re.Match) -> str:
    entero = _palabras(m[1])
    decimales = f" coma {_palabras(m[2])}" if m[2] else ""
    return f"{entero}{decimales} por ciento"


def normalizar(texto: str) -> str:
    """Expande $15.990, 19% y 1.500. El resto del texto queda igual."""
    texto = re.sub(rf"\$\s?({NUMERO})(?![\d,])", _pesos, texto)
    texto = re.sub(rf"(?<![\d.,])({NUMERO})(?:,(\d+))?\s?%", _porcentaje, texto)
    # Solo miles con punto. Así no se tocan RUT, fechas, horas ni versiones.
    texto = re.sub(
        r"(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d,-]|\.\d)", lambda m: _palabras(m[0]), texto
    )
    return re.sub(r"\s+", " ", texto).strip()


def dividir(texto: str, maximo: int = 300) -> list[str]:
    """Corta textos largos en frases, para que la voz no se degrade."""
    trozos: list[str] = []
    for frase in re.split(r"(?<=[.!?…])\s+", texto):
        while len(frase) > maximo:
            corte = max(frase.rfind(", ", 0, maximo), frase.rfind("; ", 0, maximo)) + 1
            corte = corte or frase.rfind(" ", 0, maximo)
            corte = corte if corte > 0 else maximo
            trozos.append(frase[:corte].strip())
            frase = frase[corte:].strip()
        if not frase:
            continue
        if trozos and len(trozos[-1]) + len(frase) < maximo:
            trozos[-1] += " " + frase
        else:
            trozos.append(frase)
    return trozos
