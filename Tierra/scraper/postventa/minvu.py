"""Tablas de precios referenciales DS 27 (MINVU): una planilla por región."""
import re
import statistics
import unicodedata

import xlrd
from bs4 import BeautifulSoup

INDICE = "https://www.minvu.gob.cl/ditec/"
# Un precio que se aleja más de 5 veces de la mediana nacional es un error de
# digitación o una partida distinta con el mismo código.
FACTOR_ATIPICO = 5
MIN_REGIONES = 5


def numero(x):
    """'1.234,56' -> 1234.56; '0.2311' -> 0.2311. Las regiones mezclan ambos formatos."""
    if isinstance(x, (int, float)):
        return float(x)
    t = str(x).strip().replace("$", "").replace(" ", "")
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    try:
        return float(t)
    except ValueError:
        return None


def limpiar(t):
    return re.sub(r"\s+", " ", str(t)).strip(" .")


def llave(t):
    """Descripción sin tildes, mayúsculas ni signos, para comparar partidas."""
    t = unicodedata.normalize("NFKD", str(t)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def codigo(clase, cod):
    cod = str(int(cod)) if isinstance(cod, float) else str(cod).strip()
    return f"{limpiar(clase)}-{cod.lstrip('0')}"


def enlaces(html):
    """Planillas .xls vigentes que publica la DITEC: [(región, año, url)]."""
    salida = []
    for a in BeautifulSoup(html, "lxml").find_all("a", href=True):
        texto = limpiar(a.get_text(" "))
        m = re.search(r"DS 27 Región (?:de |del )?(.+?) (20\d\d)", texto)
        if m and a["href"].lower().endswith(".xls"):
            salida.append((m[1], int(m[2]), a["href"].replace("www.minvu.cl/", "www.minvu.gob.cl/")))
    return salida


def leer_planilla(contenido):
    """Filas de partidas con precio (zona base, en UF) de una planilla regional."""
    hoja = xlrd.open_workbook(file_contents=contenido).sheet_by_index(0)
    filas, seccion, uf_ref, zonas = [], "", None, []
    for i in range(hoja.nrows):
        v = hoja.row_values(i)
        linea = " ".join(str(c) for c in v if c != "")
        m = re.search(r"UF DE REFERENCIA\D*([\d.,]+)", linea, re.I)
        if m:  # aparece como 39.841,72 y también como 39,841,72
            d = re.sub(r"\D", "", m[1])
            uf_ref = int(d) / 100
        if str(v[0]).strip() == "CLASE":
            zonas = [round(float(c), 4) for c in v[6:] if isinstance(c, float) and c < 2]
            continue
        precio = numero(v[5]) if len(v) > 5 else None
        if str(v[0]).strip() and str(v[3]).strip() and precio and precio > 0:
            filas.append({
                "codigo": codigo(v[0], v[1]), "descripcion": limpiar(v[2]),
                "unidad": limpiar(v[3]).lower(), "precio_uf": round(precio, 4), "seccion": seccion,
            })
        elif not str(v[0]).strip() and str(v[2]).strip():
            seccion = re.sub(r"^[A-Z]( \d\d)*\s*\.?-\s*", "", limpiar(v[2]))
    return {"uf_referencia": uf_ref, "recargos_zona": zonas, "filas": filas}


def consolidar(regiones):
    """Une las regiones por código y unidad; separa los precios atípicos."""
    partidas, atipicos, repetidas = {}, [], 0
    for reg in regiones:
        vistas = set()
        for f in reg["filas"]:
            k = (f["codigo"], f["unidad"])
            if k in vistas:  # la misma partida repetida en otro capítulo
                repetidas += 1
                continue
            vistas.add(k)
            p = partidas.setdefault(k, {"nombres": [], "secciones": [], "precios": {}})
            p["nombres"].append(f["descripcion"])
            p["secciones"].append(f["seccion"])
            p["precios"][reg["region"]] = f["precio_uf"]
    salida, escasas = [], 0
    for (cod, unidad), p in partidas.items():
        if len(p["precios"]) < MIN_REGIONES:
            escasas += 1
            continue
        mediana = statistics.median(p["precios"].values())
        buenos = {}
        for region, precio in p["precios"].items():
            if mediana / FACTOR_ATIPICO <= precio <= mediana * FACTOR_ATIPICO:
                buenos[region] = precio
            else:
                atipicos.append({"codigo": cod, "descripcion": p["nombres"][0], "region": region,
                                 "precio_uf": precio, "mediana_uf": round(mediana, 4)})
        v = list(buenos.values())
        nombre = statistics.mode(p["nombres"])
        salida.append({
            "codigo": cod, "descripcion": nombre[:1].upper() + (nombre[1:].lower() if nombre.isupper() else nombre[1:]),
            "unidad": unidad, "capitulo": cod[0], "seccion": statistics.mode(p["secciones"]),
            "regiones": len(v), "min_uf": min(v), "mediana_uf": round(statistics.median(v), 4),
            "max_uf": max(v), "precios": buenos,
            # mismo código con nombres distintos entre regiones: conviene revisar antes de usar
            "nombres_distintos": len({llave(n) for n in p["nombres"]}) > 1,
        })
    salida.sort(key=lambda x: x["codigo"])
    return salida, {"atipicos": atipicos, "repetidas": repetidas, "menos_de_5_regiones": escasas}


def extraer(d):
    regiones = []
    for region, anio, url in enlaces(d.obtener(INDICE).decode("utf8")):
        datos = leer_planilla(d.obtener(url))
        regiones.append({"region": region, "anio": anio, "url": url, **datos})
        print(f"  {region} {anio}: {len(datos['filas'])} partidas")
    return regiones
