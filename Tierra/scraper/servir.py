"""Sirve la web en http://localhost:8000 (otro puerto: python servir.py 8080)."""
import functools
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
web = functools.partial(SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parent / "web")
print(f"http://localhost:{puerto}")
ThreadingHTTPServer(("127.0.0.1", puerto), web).serve_forever()
