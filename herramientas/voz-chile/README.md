# Voz Chile

Texto a voz con acento chileno en tu propia GPU. Usa [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (Apache 2.0) sobre [Nano-vLLM](https://github.com/a710128/nanovllm-voxcpm) (MIT), con audio en streaming y clonación de voz.

Pensado para una RTX 4090 de notebook (16 GB de VRAM). El objetivo es que el primer audio salga en menos de 250 ms.

> **Estado:** probado con un motor simulado; falta probarlo en la GPU. El porqué de cada decisión, lo comprobado y los próximos pasos están en [DECISIONES.md](DECISIONES.md).

## 1. Preparar el notebook

Necesitas Linux, o Windows 11 con WSL2. En Windows, instala el controlador NVIDIA **solo en Windows**, no dentro de WSL.

Con 16 GB de RAM, WSL recibe por defecto la mitad y puede quedar corto. Crea `C:\Users\TU_USUARIO\.wslconfig`:

```ini
[wsl2]
memory=12GB
swap=16GB
```

Luego, en PowerShell, ejecuta `wsl --shutdown` y vuelve a abrir Ubuntu. Comprueba que se ve la GPU:

```bash
nvidia-smi
```

## 2. Instalar

Deja unos 20 GB libres en disco. Clona el repo dentro de Linux, no en `/mnt/c`:

```bash
sudo apt install -y git ffmpeg curl
```

```bash
git clone https://github.com/hack-cchc-2026/vibesolvers.git ~/vibesolvers
```

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Abre otra terminal, para que encuentre `uv`, e instala. Los demás comandos se ejecutan desde esta misma carpeta:

```bash
cd ~/vibesolvers/herramientas/voz-chile
```

```bash
./instalar.sh
```

Debe terminar con `GPU visible: True`. Después instala las voces chilenas:

```bash
.venv/bin/python -m voz_chile instalar-voces
```

Son 31: `cl-mujer-01` a `cl-mujer-13` y `cl-hombre-01` a `cl-hombre-18`.

## 3. Usar

Inicia el servidor. La primera vez descarga el modelo (4,6 GB):

```bash
.venv/bin/python -m voz_chile servir
```

Cuando diga `Listo con 31 voces`, abre <http://localhost:8000> para escucharlas y compararlas. En otra terminal:

```bash
.venv/bin/python -m voz_chile hablar cl-mujer-02 "Hola, ya po, lo vemos altiro." --salida hola.wav
```

## 4. Comprobar la latencia

Conecta el cargador y usa el modo de máximo rendimiento. Con el servidor en marcha:

```bash
.venv/bin/python -m voz_chile medir cl-mujer-02
```

Dice `CUMPLE` si el 95 % de los pedidos entrega el primer audio en 250 ms o menos, y todos se generan más rápido que el tiempo real. También muestra cuándo se oye la voz, porque el audio puede empezar con silencio. Para probar varios pedidos a la vez, agrega `--simultaneas 4`.

## 5. Clonar una voz

1. Graba de 8 a 15 segundos en una pieza sin eco, sin música y a un palmo del micrófono.
2. Habla como quieres que suene el resultado: el modelo copia el acento, el ritmo y el ánimo.
3. Puedes leer este texto:

   > Hola, ¿cómo estai? Te cuento que ayer fuimos a la feria y encontramos unas paltas buenísimas. Si querís, pasamos juntos el sábado, total queda cerquita.

4. Crea la voz. `--texto` debe ser **exactamente** lo que se oye en la grabación:

```bash
.venv/bin/python -m voz_chile clonar mi-voz grabacion.m4a --tengo-permiso --texto "Hola, ¿cómo estai? Te cuento que ayer fuimos a la feria y encontramos unas paltas buenísimas. Si querís, pasamos juntos el sábado, total queda cerquita."
```

Queda disponible al instante, sin reiniciar. Para regrabarla, agrega `--reemplazar`.

Clona solo tu voz o la de alguien que te autorizó, idealmente por escrito.

| Problema | Qué hacer |
|---|---|
| No se parece | Revisa que `--texto` sea exacto y que la grabación no tenga ruido |
| Suena a otro acento | Graba una muestra con más modismos y entonación natural |
| Empieza con restos de la grabación | Termina la muestra con una frase completa |
| Habla muy rápido o muy lento | Regraba a la velocidad que buscas |

## 6. Usar desde tu aplicación

```bash
curl -N http://localhost:8000/v1/audio/speech -H 'Content-Type: application/json' -d '{"input":"Son $15.990 en total.","voice":"mi-voz"}' -o salida.wav
```

| Campo | Uso |
|---|---|
| `input` | Texto, hasta 5.000 caracteres. Lee bien `$15.990`, `19%` y `1.500` |
| `voice` | Id de la voz (`GET /voces` las lista) |
| `response_format` | `wav` (por defecto) o `pcm` (16 bits, mono, 48 kHz) |
| `estilo` | Opcional, por ejemplo `tono alegre, más rápido`. Se parece un poco menos a la voz original |
| `seed` | Opcional, para repetir un resultado |

Para usarlo desde otro equipo, agrega `--host 0.0.0.0` a `servir`. No tiene contraseña: hazlo solo en una red de confianza.

## Ajustes

| Situación | Cambio en `servir` |
|---|---|
| `CUDA out of memory` | Cierra programas que usen la GPU o baja a `--memoria 0.6` |
| `no safe memory budget` | Sube a `--memoria 0.8` |
| Latencia sobre 250 ms | Prueba `--pasos 6`; compara la calidad de oído |

## Licencias

Las voces chilenas provienen de [OpenSLR SLR71](https://openslr.org/71) (© 2018-2019 Google, Inc.), con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Puedes usarlas comercialmente, pero debes **dar crédito** y compartir bajo la misma licencia el material que derive de ellas. Si vas a vender un producto, consulta si eso alcanza al audio generado, o usa voces propias con autorización.

## Desarrollo

```bash
uv pip install --python .venv/bin/python pytest && .venv/bin/python -m pytest
```
