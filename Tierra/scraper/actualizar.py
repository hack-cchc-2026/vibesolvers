"""Descarga, depura y escribe los datos que muestra la web.

    python actualizar.py              usa las copias locales y baja lo que falte
    python actualizar.py --refrescar  vuelve a descargar todo
"""
import argparse
import csv
import json
import statistics
from datetime import datetime
from pathlib import Path

from postventa import fallos, minvu
from postventa.descarga import Descargador
from postventa.uf import UF

RAIZ = Path(__file__).resolve().parent
SALIDA = RAIZ / "web" / "datos"


def config(nombre):
    return json.loads((RAIZ / "config" / nombre).read_text("utf8"))


def guardar(nombre, datos):
    (SALIDA / nombre).write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), "utf8")


def resumen(valores):
    if not valores:
        return None
    return {"n": len(valores), "min": min(valores), "mediana": round(statistics.median(valores), 1), "max": max(valores)}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--refrescar", action="store_true")
    d = Descargador(ap.parse_args().refrescar)
    uf = UF(d)

    print("Precios MINVU")
    regiones = minvu.extraer(d)
    partidas, calidad = minvu.consolidar(regiones)
    por_clave = {(p["codigo"], p["unidad"]): p for p in partidas}
    catalogo = config("catalogo.json")
    for falla in catalogo:
        for x in falla["partidas"]:
            p = por_clave[(x["codigo"], x["unidad"])]  # si el MINVU cambia el código, que falle aquí
            x["descripcion"], x["precios"], x["mediana_uf"] = p["descripcion"], p["precios"], p["mediana_uf"]

    print("Fallos y acuerdos")
    casos, descartados = fallos.extraer(config("casos.json"), d, uf)
    casos.sort(key=lambda c: c["fecha"], reverse=True)

    def montos(concepto, por):
        return [m["uf"] for c in casos for m in c["montos"] if m["concepto"] == concepto and m["por"] == por]

    leidas = sum(len(r["filas"]) for r in regiones)
    guardar("precios.json", {
        "regiones": [{k: v for k, v in r.items() if k != "filas"} | {"partidas": len(r["filas"])} for r in regiones],
        "partidas": partidas})
    guardar("catalogo.json", catalogo)
    guardar("casos.json", casos)
    guardar("fuentes.json", config("fuentes.json"))
    guardar("meta.json", {
        "generado": datetime.now().isoformat(timespec="minutes"), "uf": uf.hoy, "fecha_uf": uf.fecha_hoy,
        "resumen": {"material_vivienda": resumen(montos("Daño material", "vivienda")),
                    "moral_persona": resumen(montos("Daño moral", "persona")),
                    "material_comun": resumen(montos("Daño material", "área común"))},
        "calidad": {"filas_leidas": leidas, "partidas": len(partidas), **calidad, "casos_descartados": descartados}})

    with open(SALIDA / "precios.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        nombres = [r["region"] for r in regiones]
        w.writerow(["codigo", "descripcion", "unidad", "seccion", "mediana_uf", *nombres])
        for p in partidas:
            w.writerow([p["codigo"], p["descripcion"], p["unidad"], p["seccion"],
                        *(str(v).replace(".", ",") if v != "" else "" for v in
                          [p["mediana_uf"], *(p["precios"].get(n, "") for n in nombres)])])
    with open(SALIDA / "casos.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["fecha", "tribunal", "rol", "comuna", "caso", "defecto", "resultado", "concepto", "por", "uf", "monto_original", "fuente"])
        for c in casos:
            for m in c["montos"] or [{}]:
                w.writerow([c["fecha"], c["tribunal"], c["rol"], c["comuna"], c["titulo"], c["defecto"], c["resultado"],
                            m.get("concepto"), m.get("por"), str(m.get("uf", "")).replace(".", ","), m.get("literal"), m.get("fuente", c["url"])])
    print(f"Listo: {leidas} filas, {len(partidas)} partidas, {len(calidad['atipicos'])} precios atípicos, "
          f"{len(casos)} casos ({len(descartados)} descartados)")


if __name__ == "__main__":
    main()
