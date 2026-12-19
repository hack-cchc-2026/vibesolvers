# Costos de postventa en Chile

Descarga precios de reparación (tablas DS 27 del MINVU) y montos de juicios publicados (Poder Judicial y SERNAC), los depura y los muestra en una web local.

## Uso

    uv venv .venv && uv pip install -p .venv -r requirements.txt   # solo la primera vez
    .venv/bin/python actualizar.py              # genera web/datos (usa la caché)
    .venv/bin/python actualizar.py --refrescar  # vuelve a descargar todo
    .venv/bin/python servir.py                  # http://localhost:8000
    .venv/bin/python -m pytest                  # pruebas

## Qué editar

- `config/catalogo.json`: fallas, partidas y cantidades. Las cantidades son supuestos.
- `config/casos.json`: lista cerrada de casos. Cada monto debe aparecer literal en la fuente.
- `config/fuentes.json`: fuentes usadas, descartadas y pendientes.

## Límites

- Los precios del DS 27 son costo directo: sin gastos generales, utilidad ni IVA.
- Los casos llegaron a la prensa judicial y tienden a ser graves. No miden la probabilidad de un juicio.
- El Poder Judicial permite uso particular o académico citando la fuente y prohíbe el tratamiento masivo sin autorización. Un uso comercial requiere pedirla.
- `cache/` contiene fallos con nombres de personas. No la publiques.
