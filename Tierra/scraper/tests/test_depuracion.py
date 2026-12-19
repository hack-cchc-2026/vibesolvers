import json
from pathlib import Path

import pytest

from postventa import fallos, minvu

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "web" / "datos"


def leer(nombre):
    return json.loads((DATOS / nombre).read_text("utf8"))


@pytest.mark.parametrize("entrada,esperado", [
    ("1.234,56", 1234.56), ("0,2311", 0.2311), ("0.2311", 0.2311), (0.5, 0.5), ("", None), ("TOTAL", None)])
def test_numero_acepta_los_dos_formatos(entrada, esperado):
    assert minvu.numero(entrada) == esperado


def test_codigo_ignora_ceros_a_la_izquierda():
    assert minvu.codigo("E 10 01 01", "090000") == minvu.codigo("E 10 01 01", "90000")


def test_consolidar_separa_el_precio_mal_digitado():
    regiones = [{"region": str(i), "filas": [{"codigo": "X-1", "unidad": "m2", "descripcion": "Pintura",
                                              "seccion": "", "precio_uf": p}]}
                for i, p in enumerate([0.12, 0.13, 0.14, 0.13, 0.12, 120.0])]
    partidas, calidad = minvu.consolidar(regiones)
    assert partidas[0]["max_uf"] == 0.14 and partidas[0]["regiones"] == 5
    assert [a["region"] for a in calidad["atipicos"]] == ["5"]


@pytest.mark.parametrize("literal,esperado", [
    ("$13.652.348", (13652348, "CLP")), ("$ 3.000.000", (3000000, "CLP")),
    ("$9 millones", (9000000, "CLP")), ("3.503,6 unidades de fomento", (3503.6, "UF")), ("440 UF", (440, "UF"))])
def test_valor(literal, esperado):
    assert fallos.valor(literal) == esperado


def test_aparece_exige_el_monto_completo():
    assert fallos.aparece("$5.000.000", "la suma de $ 5.000.000, por daño")
    assert fallos.aparece("$5.000.000", "la suma de $5.000.000.")
    assert not fallos.aparece("$5.000.000", "la suma de $5.000.000.000")
    assert not fallos.aparece("$170.000.000", "la suma de $170.000.00")


def test_fecha():
    assert fallos.fecha("publicado 10-enero-2025 por") == "2025-01-10"
    assert fallos.fecha("el 12 de marzo de 2010") == "2010-03-12"


# Controles sobre los datos ya generados

def test_dieciseis_regiones():
    assert len(leer("precios.json")["regiones"]) == 16


def test_precios_coherentes():
    for p in leer("precios.json")["partidas"]:
        assert 0 < p["min_uf"] <= p["mediana_uf"] <= p["max_uf"], p["codigo"]


def test_catalogo_tiene_precio_en_la_mayoria_de_las_regiones():
    for f in leer("catalogo.json"):
        for p in f["partidas"]:
            assert len(p["precios"]) >= 11, (f["id"], p["codigo"])


def test_ningun_caso_descartado():
    assert leer("meta.json")["calidad"]["casos_descartados"] == []


def test_chillan_trae_los_18_departamentos():
    caso = next(c for c in leer("casos.json") if c["id"] == "pjud-125774")
    deptos = caso["montos"][0]
    assert deptos["n"] == 18 and deptos["min_uf"] < deptos["uf"] < deptos["max_uf"]


def test_la_web_no_publica_nombres_de_demandantes():
    texto = (DATOS / "casos.json").read_text("utf8").lower()
    assert " don " not in texto and " doña " not in texto
