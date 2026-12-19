# Decisiones de diseño

Estado al 19 de diciembre de 2026. Los precios son aproximados, en dólares y sin impuestos.

## Objetivo

Convertir texto en voz con acento chileno, en un equipo propio, al menor costo posible y con el **primer audio entre 100 y 250 ms** (menos también sirve). El límite cubre solo el paso de texto a voz, no la respuesta completa de un agente.

## Decisiones

| Decisión | Por qué | Qué se descartó |
|---|---|---|
| **GPU: RTX 4090 de notebook, 16 GB** | Ya la tenemos. El costo de equipo es cero | DGX Spark (~6.950): 280 a 400 ms con Qwen3-TTS, fuera del límite |
| **Modelo: VoxCPM2** | Apache 2.0, habla español, clona voces y usa unos 8 GB de VRAM | Ver la tabla siguiente |
| **Motor: Nano-vLLM 2.0.5** | 36 a 43 ms hasta el primer audio en una RTX 4090 de escritorio, según sus autores | PyTorch estándar: RTF ~0,30, frente a ~0,13 |
| **torch 2.8 + flash-attn 2.8.3** | Tienen binario oficial compatible. Compilar flash-attn es lento y exige mucha RAM | Versiones más nuevas, que obligan a compilar |
| **Un solo proceso, con el motor dentro** | Menos piezas que instalar y sin saltos de red | Docker: la imagen del motor no es pública |
| **API con el formato de OpenAI** (`/v1/audio/speech`) | Muchos clientes ya lo entienden | API propia |
| **WAV y PCM, sin MP3** | Codificar MP3 suma latencia | MP3 |
| **Clonar continuando la grabación** si hay transcripción | Conserva mejor acento y ritmo, según la documentación de VoxCPM2 | Usar solo la referencia: queda para voces sin transcripción o cuando se pide un `estilo` |
| **Codificar cada voz una sola vez** | Se hace al iniciar y queda en memoria | Codificarla en cada pedido |
| **Voces chilenas de OpenSLR SLR71** | 31 hablantes con transcripción y uso comercial permitido | Fue el único paquete chileno con licencia clara que encontramos |
| **Bajar solo dos frases por hablante** | Lee partes de los zip: 9 MB en disco en vez de bajar 1,4 GB | Descargar todo |

### Modelos descartados

| Modelo | Motivo |
|---|---|
| Qwen3-TTS 1.7B | Buena alternativa (70 ms en una 4090 con vLLM-Omni, Apache 2.0). Es el plan B |
| CosyVoice 3 | 264 ms en una 4090, y 865 ms con 4 pedidos a la vez |
| Fish Audio Drama 3 | Muy buena calidad, pero se recomiendan 48 GB de VRAM y la licencia limita el uso comercial |
| Breeze TTS 2 | No permite uso comercial |
| Pocket TTS | Funciona en CPU, pero con ~200 ms queda poco margen. Sirve si no hay GPU |
| Applio | Cambia una voz por otra; su texto a voz depende de un servicio en línea |
| VoiceStudio | Su modelo por defecto no permite uso comercial y no encontramos su latencia |

## Detalles que conviene no deshacer

- **Limpieza del audio de referencia.** Varias grabaciones de SLR71 traían silencios de hasta 4,6 s y golpes sueltos. El modelo puede imitar esas pausas y retrasar la voz. `preparar()` los quita, también al clonar.
- **Elegir frases por largo del texto, no del audio.** Elegir por duración seleccionaba justo los clips con silencios.
- **Tope de duración por frase.** `max_generate_length` evita audio sin fin si el modelo no se detiene.
- **`--memoria 0.7`.** El motor usa unos 2,5 GB que no cuenta en su reserva. Con valores altos puede agotar los 16 GB.
- **Solo escucha en `127.0.0.1`.** El servidor no tiene contraseña.
- **`voces/` no se sube al repo.** Puede contener voces clonadas de personas.

## Qué está comprobado

| Punto | Estado |
|---|---|
| Instalación completa en WSL2 | ✅ 2 min 42 s, sin GPU |
| Paquete de 31 voces | ✅ Descargado y con silencios corregidos |
| API, clonación, página y medidor | ✅ 23 pruebas y un recorrido HTTP, con motor **simulado** (la página solo se comprobó que carga) |
| Carga del modelo en la GPU | ❌ Pendiente |
| Latencia real | ❌ Pendiente. Las cifras de arriba son publicadas, no nuestras |
| Calidad y acento chileno | ❌ Pendiente, hay que escucharlo |

## Relación con JUPITE

JUPITE usa los agentes conversacionales de ElevenLabs, que además de la voz resuelven la transcripción y los turnos. Este proyecto hace **solo texto a voz**, así que no lo reemplaza directamente. Para usarlo en una llamada harían falta también transcripción, manejo de turnos e interrupciones y telefonía.

## Próximos pasos

1. Instalar en el notebook con la [guía](README.md) y comprobar que el modelo carga.
2. Ejecutar `medir` y anotar aquí p50, p95 y RTF, con 1 y con 4 pedidos a la vez.
3. Escuchar las 31 voces y elegir dos o tres.
4. Clonar una voz chilena coloquial, con autorización, y compararla con las de SLR71: sus frases son leídas y bastante neutras.
5. Comparar a ciegas con ElevenLabs usando los mismos textos.
6. Si no cumple los 250 ms: `--pasos 6`, y después Qwen3-TTS.
7. Si el acento no convence: entrenar un LoRA con SLR71. El motor los admite, pero aumentan la latencia (de 36 a 88 ms en la 4090).

## Fuentes

- Latencia: [Nano-vLLM](https://github.com/a710128/nanovllm-voxcpm), [vLLM-Omni](https://github.com/vllm-project/vllm-omni/pull/6577), [faster-qwen3-tts](https://github.com/andimarafioti/faster-qwen3-tts)
- Modelo: [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2)
- Voces: [OpenSLR SLR71](https://openslr.org/71)
- Fish Audio Drama 3: [requisitos y licencia](https://www.oflight.co.jp/en/columns/fish-audio-drama-3-requirements-license-guide-2026)
- DGX Spark: [precio](https://aliteq.com/dgx-spark-price)
