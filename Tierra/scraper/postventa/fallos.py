"""Montos de fallos y acuerdos.

No recorre los sitios: abre solo los documentos listados en config/casos.json y
confirma que cada monto, tal como fue anotado, aparece en el texto de la fuente.
"""
import re
import statistics

import pymupdf
from bs4 import BeautifulSoup

pymupdf.TOOLS.mupdf_display_errors(False)
MESES = {m: i for i, m in enumerate(
    "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(), 1)}


def texto(contenido):
    if contenido[:5] == b"%PDF-":
        with pymupdf.open(stream=contenido) as doc:
            t = "".join(p.get_text() for p in doc)
    else:
        s = BeautifulSoup(contenido.decode("utf8", "replace"), "lxml")
        for x in s(["script", "style"]):
            x.decompose()
        t = s.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", t)


def fecha(t):
    """Primera fecha del tipo '10-enero-2025' o '12 de marzo de 2010'."""
    m = re.search(r"(\d{1,2})(?:-| de )(" + "|".join(MESES) + r")(?:-| de )(20\d\d)", t, re.I)
    return f"{m[3]}-{MESES[m[2].lower()]:02d}-{int(m[1]):02d}" if m else None


def valor(literal):
    """'$13.652.348' -> (13652348, 'CLP'); '3.503,6 unidades' -> (3503.6, 'UF')."""
    n = re.search(r"\d[\d.,]*", literal)[0].rstrip(".,")
    v = float(n.replace(".", "").replace(",", "."))
    if "millones" in literal:
        v *= 1_000_000
    return v, "CLP" if "$" in literal else "UF"


def aparece(literal, t):
    """El monto debe estar completo: '$5.000.000' no vale dentro de '$5.000.0000'."""
    quitar = lambda s: re.sub(r"\s+", "", s)
    return re.search(re.escape(quitar(literal)) + r"(?![\d]|[.,]\d)", quitar(t)) is not None


def extraer_lista(t, desde, hasta):
    """Todos los montos en pesos entre dos frases del fallo (listas largas de propietarios)."""
    i = t.index(desde) + len(desde)
    return re.findall(r"\$\s?\d[\d.]*\d", t[i:t.index(hasta, i)])


def extraer(casos, d, uf):
    buenos, fallidos = [], []
    for c in casos:
        paginas = {}

        def leer(url):
            if url not in paginas:
                paginas[url] = texto(d.obtener(url))
            return paginas[url]

        try:
            portada = leer(c["url"])
            f = c.get("fecha") or fecha(portada)
            uf_dia = uf.en(f)
            montos = []
            for m in c.get("montos", []):
                origen = m.get("url", c["url"])
                t = leer(origen)
                literales = extraer_lista(t, *m["lista"]) if "lista" in m else m["literales"]
                for lit in literales:
                    if not aparece(lit, t):
                        raise ValueError(f"monto {lit} no aparece en {origen}")
                en_uf = []
                for lit in literales:
                    v, moneda = valor(lit)
                    en_uf.append(v if moneda == "UF" else v / uf_dia)
                montos.append({
                    "concepto": m["concepto"], "por": m["por"], "n": len(en_uf),
                    "uf": round(statistics.median(en_uf), 1),
                    "min_uf": round(min(en_uf), 1), "max_uf": round(max(en_uf), 1),
                    "literal": literales[0] if len(literales) == 1 else f"{len(literales)} montos",
                    "fuente": origen,
                })
            caso = {k: c.get(k) for k in ("id", "titulo", "url", "tribunal", "rol", "comuna", "tipo",
                                          "defecto", "afectados", "resultado", "nota")}
            buenos.append({**caso, "fecha": f, "montos": montos})
            print(f"  {c['id']}: {len(montos)} conceptos verificados")
        except Exception as e:  # un caso malo no debe botar la corrida; queda en el informe
            fallidos.append({"id": c["id"], "url": c["url"], "error": str(e)})
            print(f"  {c['id']}: DESCARTADO, {e}")
    return buenos, fallidos
