# Plan de implementación · Tierra

Construye la [arquitectura](arquitectura.md) versión 2, que a su vez implementa el [flujo del proceso](flujo-proceso.md) versión 4. La entrega y las demos son el domingo 20 de diciembre en la mañana.

El equipo dejó las decisiones de construcción en manos del desarrollo. Las que cambian algo de la arquitectura están en la sección 2, con su motivo.

## 1. Cómo se trabaja

- Todo dentro de `Tierra/`, en la rama `Tierra`. Commits chicos; push al cerrar cada módulo.
- Un módulo está cerrado cuando pasa su columna «Hecho cuando», no cuando está escrito.
- Lo que depende de una cuenta o una clave se construye igual contra el servicio real, se prueba hasta donde se puede sin ella y queda anotado en [`FALTA.md`](../FALTA.md). Nada se simula en silencio: sin clave, la pantalla lo dice.
- Las reglas se prueban en Node sin red. El flujo completo se prueba con el mismo SQL que corre en producción, sobre el SQLite que trae Node. El modelo se reemplaza por uno con respuestas escritas **solo en las pruebas**.

## 2. Decisiones de implementación

| # | Decisión | Por qué |
|---|---|---|
| I1 | Un solo Worker publica la API y la aplicación web ya compilada | Un comando para publicar y un solo origen: las cookies, la cámara y el WebSocket no necesitan permisos cruzados |
| I2 | El video se graba en **tramos independientes** de unos 20 segundos, no en un archivo largo | Los archivos que graba el navegador no traen índice y no permiten saltar a un segundo. Con tramos, cada uno se reproduce solo, el visor abre el que contiene el segundo citado, y si el celular se apaga se pierde a lo más el último |
| I3 | Cuadros, capturas, mediciones y resultados viajan por **la misma cola**, con o sin señal | Un solo camino que probar. Sin conexión la cola se llena; con conexión se vacía al instante |
| I4 | Las tablas guardan cada fila como JSON con índices por expresión, y **toda escritura pasa por una función** que agrega el evento con el antes y el después | Con eso el registro de eventos está completo por construcción, y una prueba reconstruye las tablas desde él |
| I5 | La lógica de los casos de uso no conoce a Cloudflare: recibe almacén, archivos, modelo, canales y reloj | Se prueba de punta a punta en Node, en segundos |
| I6 | El Guía usa `claude-haiku-5-5` por configuración; los demás, `claude-opus-5-5` | Propuesta de la arquitectura. `npm run medir:guia` mide la espera real apenas haya clave, y cambiarlo es una variable |
| I7 | La voz tiene **dos adaptadores**: ElevenLabs y la voz del propio navegador | La del navegador no necesita cuenta. Si falla la red del servicio o falta la clave, el Guía sigue conversando; si tampoco está, queda el modo de lista |
| I8 | La medición por inversión se hace **girando el celular media vuelta sobre su eje vertical**, de modo que la pantalla mire al otro lado. En nivel se apoya el mismo canto; en plomo, el canto opuesto | Girarlo de cabeza sobre el mismo canto, en plomo, no cancela el error del sensor: el eje que mide queda igual. Con media vuelta se cancelan el error del sensor y el de alineación. Hay una prueba que lo demuestra. En Chrome se miden los ángulos de orientación, porque redondea el acelerómetro a unos 10 mm por metro; inclinar un poco la pantalla hacia uno, sin despegar el canto, baja el margen a menos de 1 mm por metro |
| I9 | El PDF se imprime con el navegador de Cloudflare; si no está, se dibuja con `pdf-lib` | Como dice la arquitectura. Los dos salen de los mismos datos |
| I10 | La base de costos de la demo sale de las **tablas públicas DS 27 del MINVU** que reunió `scraper/`, en pesos con la UF de la fecha de descarga | Son precios reales y citables. Cada fila guarda sus códigos, la región y la UF usada. Son costo directo: sin gastos generales, utilidad ni IVA, y así se muestra |
| I11 | El panel trae una unidad ya inspeccionada en **modo de lista**, creada por la misma API que usa la aplicación | Permite recorrer el panel sin clave. Sus hallazgos dicen que los registró el inspector; no hay decisiones de agente inventadas. El recorrido precargado de la demo se genera con el sistema real cuando haya clave |
| I12 | El primer administrador entra con un enlace que se firma desde la terminal (`npm run enlace`) | Sin dominio no hay correo, y alguien tiene que poder entrar |

## 3. Módulos

| # | Módulo | Qué entrega | Hecho cuando |
|---|---|---|---|
| M0 | Esqueleto | Worker, aplicación web, pruebas y comandos | `npm run check` pasa y `npm run dev` responde |
| M1 | Dominio y datos | Las diez reglas de la arquitectura; casa ficticia, base de conocimiento, base de costos y contrapartes | Cada regla tiene pruebas, también en los bordes; los datos se validan entre sí |
| M2 | Almacén | Durable Object por proyecto, directorio, eventos, tareas programadas, archivos | Las tablas se reconstruyen desde los eventos |
| M3 | Acceso y API | Ingreso por enlace al correo, roles, enlaces del inspector y de la contraparte, registro de acceso | Una prueba recorre todas las rutas con todos los roles |
| M4 | Arnés | Única puerta al modelo: bucle, límites, citas validadas, traza, costo, desenlace por campo | Una cita inventada se rechaza; cada llamada deja su fila |
| M5 | Guía y voz | Turno en vivo con cuadro, herramientas, transmisión de la respuesta; punto de entrada para el servicio de voz; modo de repetición | Una sesión completa corre de principio a fin por el mismo camino que la voz |
| M6 | Aplicación de inspección | Cámara, cuadros, tramos, capturas, marca, medición, pin, lista, cola sin conexión | Se recorre una unidad completa en un navegador de celular, con y sin red |
| M7 | Consolidación | Segunda pasada, unión de duplicados, reglas, costos, redacción, expediente | Una sesión cerrada termina en un expediente por revisar, aunque se interrumpa a la mitad |
| M8 | Panel y visores | Bandeja, inspección en vivo, expediente con planta y pines, traza, gestión | El hallazgo confirmado en el celular aparece en el panel sin recargar |
| M9 | Canales y Coordinador | Correo y WhatsApp, lectura de respuestas, compromisos, insistencia, calendario | Cada caso del diagrama 4 del flujo tiene su prueba |
| M10 | Documentos, reinspección y cierre | PDF completo y por contraparte, antes y después, acta, costo real | Una unidad llega a «apta» pasando por una reparación rechazada |
| M11 | Cierre | Prueba de punta a punta, documentación, guion de la demo, lista de lo que falta | Otra persona lo levanta siguiendo el README |

Orden de construcción: el de la tabla. Es el que propuso la crítica, con un cambio: el acceso va antes del panel, porque agregar permisos después obliga a revisar cada ruta.

## 4. Pruebas que necesitan una cuenta

La arquitectura pide siete pruebas cortas antes de construir encima. Seis dependen de una cuenta o de un celular real, así que quedan como comandos listos para correr. Ninguna bloquea el resto: cada una tiene su camino alternativo construido.

| Prueba | Cómo se corre | Necesita | Si falla |
|---|---|---|---|
| Espera por turno | `npm run medir:guia` | Clave de Anthropic | Cambiar `MODELO_GUIA` |
| Voz con modelo propio | `npm run voz:crear` y abrir una inspección | ElevenLabs y el Worker publicado | Voz del navegador |
| Cámara, voz y grabación a la vez | Abrir una inspección en el celular | Worker publicado | La aplicación apaga la grabación y deja los cuadros |
| Medición contra un nivel real | Pantalla de medición en el celular | Worker publicado | Ajustar `MARGEN_SENSOR` |
| Correo | `npm run probar:correo -- destino@ejemplo.cl` | Dominio en Cloudflare o proveedor de respaldo | Adaptador de respaldo |
| WhatsApp | `npm run probar:whatsapp -- +56…` | Twilio | Correo |
| PDF con navegador | Descargar un expediente | Worker publicado | `pdf-lib` |

## 5. Si falta tiempo

Se corta en este orden, de abajo hacia arriba en valor para la demo: panel de gestión, acta en PDF, enlace de la contraparte, calendario visual (la regla queda). No se corta: la inspección guiada, el expediente con pines, la traza y la lectura de respuestas.

## 6. Estado

| Módulo | Estado |
|---|---|
| M0 Esqueleto | Listo |
| M1 Dominio y datos | Listo |
| M2 Almacén | Listo |
| M3 Acceso y API | Listo. Falta probar el envío del enlace con un correo real (A3 o A6) |
| M4 Arnés | Listo. Falta una llamada real (A4) |
| M5 Guía y voz | Listo. Una visita escrita corre completa por la puerta del servicio de voz, en pruebas y en el Worker local. Falta oírla: medir la espera (A4) y crear el agente de voz (A5) |
| M6 Aplicación del celular | Lista. Una unidad completa recorrida en Chrome con tamaño de celular, con y sin red, recargando sin señal. Falta probarla en los celulares del equipo: sensores, linterna y voz |
| M7 Consolidación y expediente | Listo. Corre completo con un modelo de mentira, en pruebas y en el Worker local. Falta verlo con el modelo real (A4) |
| M8 Panel y visores | Listo. Un hallazgo registrado en la visita aparece en el panel sin recargar, con su pin. Los datos de la pantalla de ajustes dicen qué está conectado y qué falta |
| M9 Canales y Coordinador | Listo. Cada caso del diagrama 4 tiene su prueba. Un expediente aprobado recorrió el ciclo en el Worker local con correos de verdad en los dos sentidos: aceptó, rechazó, preguntó, chocó una fecha y mandó la foto de la reparación. Falta con el modelo real (A4), con un dominio (A3) y con WhatsApp (A7) |
| M10 Documentos, reinspección y cierre | En parte. La reinspección está en el servidor, el celular y el panel, y una prueba lleva una unidad a «apta» pasando por una reparación rechazada. En el navegador se vio hasta la comparación con la foto original: falta ver cómo se marca «sigue mal», el cierre, la visita en vivo y la ficha con antes y después. En una de las pruebas en Chrome la cámara quedó en negro y sin grabar; en las cuatro siguientes funcionó, y la causa no se encontró. Por hacer: PDF completo y por contraparte, acta final, costo real, y describir la reinspección en la arquitectura |
| M11 | Por hacer |
