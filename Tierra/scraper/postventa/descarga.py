"""Descarga responsable: respeta robots.txt, espera entre pedidos y guarda copia local."""
import hashlib
import json
import time
import urllib.robotparser
from pathlib import Path
from urllib.parse import urlsplit

import requests

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / "cache"
AGENTE = "postventa-scraper/0.1"
PAUSA = 3.0  # segundos entre pedidos al mismo sitio


class Bloqueado(Exception):
    """robots.txt no permite esta URL."""


class Descargador:
    def __init__(self, refrescar=False):
        self.refrescar = refrescar
        self.sesion = requests.Session()
        self.sesion.headers["User-Agent"] = AGENTE
        self.robots, self.ultimo = {}, {}
        CACHE.mkdir(exist_ok=True)

    def permitido(self, url):
        p = urlsplit(url)
        base = f"{p.scheme}://{p.netloc}"
        if base not in self.robots:
            rp = urllib.robotparser.RobotFileParser()
            r = self.sesion.get(base + "/robots.txt", timeout=30)
            es_texto = "html" not in r.headers.get("content-type", "")
            if r.status_code in (401, 403) or r.status_code >= 500:
                rp.disallow_all = True
            elif r.status_code == 200 and es_texto:
                rp.parse(r.text.splitlines())
            else:  # 404 o página HTML de error: el sitio no publica reglas
                rp.allow_all = True
            self.robots[base] = rp
        return self.robots[base].can_fetch(AGENTE, url)

    def obtener(self, url, vigente=False):
        """Devuelve los bytes de la URL. `vigente` ignora la copia local (p. ej. la UF de hoy)."""
        archivo = CACHE / (hashlib.sha1(url.encode()).hexdigest()[:16] + Path(urlsplit(url).path).suffix)
        if archivo.exists() and not (self.refrescar or vigente):
            return archivo.read_bytes()
        if not self.permitido(url):
            raise Bloqueado(url)
        sitio = urlsplit(url).netloc
        for intento in range(4):
            espera = self.ultimo.get(sitio, 0) + PAUSA - time.time()
            if espera > 0:
                time.sleep(espera)
            try:
                r = self.sesion.get(url, timeout=60)
                self.ultimo[sitio] = time.time()
                r.raise_for_status()
                archivo.write_bytes(r.content)
                return r.content
            except requests.RequestException:
                self.ultimo[sitio] = time.time()
                if intento == 3:
                    if archivo.exists():
                        print(f"  aviso: sin respuesta de {sitio}, uso la copia local")
                        return archivo.read_bytes()
                    raise
                time.sleep(2 ** (intento + 1))

    def json(self, url, vigente=False):
        return json.loads(self.obtener(url, vigente))
