# Reflexión privada de Inmobiliaria Maitén

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada tras la reunión con VibeSolvers (ATALAYA)

## Decisión
**Pedir más información y esperar la propuesta escrita. No avanzo todavía, pero tampoco descarto.** Si los plazos por ítem caben en tres meses y la cláusula de salida queda clara, lo llevo a Felipe. Si no, lo digo de entrada y lo dejamos.

Lo que más pesa: tengo la boleta de Andalué corriendo, 212 observaciones en Mirador Florida y a Rodrigo con plazo del fondo hasta junio de 2027. Necesito algo que me dé expedientes defendibles. Hoy ATALAYA no lo hace, pero la dirección es la correcta.

## Qué me convenció
- **La franqueza.** Dijeron desde el inicio que es un prototipo hecho en una semana, con datos ficticios, y fueron listando lo que no existe. Eso me da más confianza que una demo bonita.
- **La traza que solo agrega eventos**, con fecha, actor y regla. Es lo más parecido a evidencia fechada que he visto.
- **Registro de la causa final y de las correcciones del técnico.** Esto me interesa más de lo que dije en el chat. Sospecho que el inspector clasifica casos dudosos como "mal uso" para cerrarlos rápido, y hoy no tengo cómo comprobarlo. Con la corrección auditada (agente → técnico) podría verlo.
- **Que las reglas decidan y no la IA**, y que todo lo que compromete pase por una persona. Eso evita una de mis líneas rojas.
- **Modelo de cobro por inmobiliaria**, no por usuario, y sin licencia para constructoras. Es justo lo que nos hizo descartar el software de 2024 (no lo mencioné, pero ahí estaba la herida).
- **Salida de datos**: respaldo JSON completo, traza exportable, CSV. Falta la cláusula, pero la base existe.
- **Se hacen cargo de la implementación**, porque yo no tengo TI ni tiempo.

## Inquietudes y dudas abiertas
1. **El caso que más me duele no está cubierto.** Sin notificación formal a la constructora y su respuesta registradas, el expediente queda cojo. Proponen adjuntar el correo como evento, lo cual es un parche razonable, pero no un acuse de recibo real. Que sirva para cobrar la boleta lo decide mi abogada.
2. **Metadatos de las fotos.** No supieron decirme si se conserva fecha, hora y ubicación. Para mí es central. Además, ellos mismos advirtieron que se pueden alterar en un celular personal. Tengo que resolver con la abogada si pesa más la hora del servidor.
3. **Datos fuera de Chile.** Cloudflare, ElevenLabs y Anthropic procesan fuera. El fondo va a exigir contratos de tratamiento y no conocen los términos de cada proveedor. Tampoco está redactado el contrato entre Maitén y ellos. Esto puede frenar todo con el fondo y con el fiscal.
4. **Plazos.** No dieron ninguno. Un prototipo de una semana con seis o siete desarrollos pendientes (carga manual, notificaciones, separación por constructora, correo con link, metadatos, justificación al corregir, panel limpio) me hace dudar de que quepa en tres meses. Lo dejaron abierto honestamente, pero sigue siendo una incógnita.
5. **Capacidad real del equipo.** Son un equipo de hackathon. No sé si tienen continuidad, soporte ni quién responde cuando algo falle un viernes. Para un piloto con una boleta en juego, eso es riesgo.
6. **Precio.** No lo definieron. Felipe va a preguntar el costo total, la salida y a quién pertenecen los datos. Sé que tiene presupuesto para control de garantías, pero no lo voy a decir hasta ver la propuesta.

## Lo que la solución no cubre, o no quedó claro
- **Entrada por correo y formulario web**: hoy no existe, y es más de la mitad de mis reclamos. Con el WhatsApp de los coordinadores, mi 80 % llega por escrito. No confirmaron siquiera que un ejecutivo pueda cargar a mano un caso. Lo dejaron como requisito a construir.
- **Constructoras**: Andalué no contesta, Edifica Sur ya dijo que no usará plataformas de la inmobiliaria. Solo Llanquihue podría, y no es seguro. El modo interno ayuda, pero no resuelve la pelea con ellas, que es mi problema de fondo.
- **Separación por constructora**: no existe. Es no rotundo para cualquier uso real con ellas.
- **Correo con link sin cuenta**: no existe. Es mi condición mínima para pelear con constructoras.
- **Histórico de Mirador Florida**: no cargan las 212 observaciones. El 31 % ya no tiene foto de respaldo, así que el histórico es justamente donde más sufro, y esto no lo toca.
- **Cinco administraciones y reclamos masivos**: no se habló. No sé cómo entran los listados en Word o las fotos por WhatsApp.
- **Reporte de pasivos por garantía para el fondo**: no lo mencioné ni lo mencionaron, y es una exigencia de 2026. Hay que preguntarlo.
- **Retenciones y costo por caso**: ellos mismos dijeron que la carga de contratos para calcular retenciones no está construida. Felipe quiere trazabilidad de cada peso.
- **Duplicados tipo Ñuñoa** (dos maestros pagados por la misma unidad): el panel detecta unidades que repiten reclamo, pero no vi nada sobre pagos a maestros.

## Lo confuso o poco creíble
- El agente de voz está muy presente en el discurso, pero mi canal real es escrito. Parece que la parte vistosa no es la que me sirve.
- "372 pruebas automáticas con datos ficticios" no me dice nada sobre cómo se comporta con un propietario furioso o un reclamo ambiguo.
- La revisión automática de fotos ("parece sacada de internet o editada") me suena a algo que puede dar falsos positivos y generar conflicto con propietarios. Quiero saber qué pasa cuando se equivoca.
- Un panel que hoy mezcla historial ficticio con datos reales es una trampa si se usa sin limpiar.

## Dónde podría fallar en mi operación
- **El inspector** usa su celular personal. Si no sube las fotos en el momento, la fecha vale poco. Y si siente que es para fiscalizarlo, las subirá tarde o mal.
- **Los coordinadores** ya temen la fiscalización. Si el sistema se percibe como vigilancia, volverán al WhatsApp y el Excel, y tendremos dos fuentes de verdad, peor que hoy. Ya pasó con el CRM de 2021.
- **Doble registro**: si un caso llega por WhatsApp y alguien lo carga a mano después, la "fecha de recepción" se vuelve discutible, salvo que se registre la fecha real del mensaje y se adjunte evidencia.
- **Fecha cierta**: si mi abogada dice que la marca de un sistema propio no basta, el sistema pierde su razón principal.
- **Constructoras que responden fuera del sistema** (correo, llamada): quedaría incompleto el registro y yo cargando adjuntos a mano, o sea, más trabajo para mí.
- **Mal uso**: si el sistema hace visible que el inspector cierra como "mal uso" sin justificación, tengo una conversación incómoda con él, y debo estar preparada.
- **Caída o error de proveedor externo** en plena visita.

## Qué tendría que cambiar en Maitén
- Definir **una sola puerta de entrada**: el WhatsApp no oficial de los coordinadores tiene que migrar o, al menos, ser registrado de inmediato.
- Que el inspector use un canal definido para fotos, con disciplina de subirlas en el momento.
- Decidir con el fiscal qué es evidencia suficiente y qué formato de notificación se acepta.
- Dejar de usar la planilla de 31 columnas como fuente principal, o convivir con ella un tiempo.
- Alguien de mi equipo debe dedicar tiempo al piloto. Yo ya estoy al límite, así que habrá que ver qué soltar.
- Integración con Planok y Softland: no se habló, y probablemente no es prioridad, pero Felipe va a preguntar.

## Información, controles y garantías que necesito para confiar
- Propuesta escrita con **plazo por ítem**, qué depende de ellos y qué de nosotros.
- **Cláusula de término y entrega de datos** redactada, con plazos y qué pasa con los datos al terminar.
- **Contratos de tratamiento de datos** con cada proveedor y con VibeSolvers, más la política de retención del audio.
- Respuesta sobre **metadatos de fotos** y qué fecha registra el servidor.
- Confirmación de que **el propietario nunca ve la traza interna ni las disputas** con constructoras (línea roja).
- Quién da **soporte**, con qué horario y qué compromiso, después del piloto.
- Aviso de grabación y cumplimiento de la ley vigente antes de datos reales.
- Una forma de **salir del piloto** a las 4-6 semanas sin costo oculto.
- Idealmente, una **revisión de seguridad** básica que el fondo pueda aceptar.

## Qué esperaría que hiciera además
- Reporte de **pasivos por garantía** para el fondo.
- Costo por caso y por responsable final, para repetir contra constructoras.
- Alertas de vencimiento de plazos de la LGUC y de boletas de garantía.
- Un protocolo para **reclamos masivos desde administraciones** y áreas comunes.
- Detección de pagos duplicados a maestros.
- Una vista para el gerente general: casos críticos, exposición mediática (tipo Altos de Quilín).

## Quiénes deberían participar
- **Felipe Montt (CFO)**: costo total, contrato, salida, propiedad de datos. En copia desde el inicio.
- **La fiscal / abogada externa**: formato de notificación, fecha cierta, valor probatorio. La incorporo después de revisar yo la propuesta.
- **Rodrigo Errázuriz**: si el monto pasa de 600 UF anuales, va a directorio.
- **El fondo**: contratos de datos y registro de contingencias.
- **El inspector técnico y un coordinador**, desde el diseño, para que no lo vean como imposición.
- **El encargado de TI** de Maitén, aunque sea una persona, para accesos y Microsoft 365.
- **Llanquihue**, solo si se confirma, con una conversación previa mía.

## Qué necesitaría para empezar el próximo lunes
Honestamente, **el lunes no puedo empezar**. Lo que sí podría hacer esa semana:
- Hablar con mi abogada sobre formato de notificación y fecha cierta.
- Reunir las cuatro planillas (proyectos, equipo, subcontratos, unidades de Mirador Florida).
- Pasar a Felipe un resumen y pedir su visto bueno para evaluar.
- Contarle al equipo de qué se trata, antes de que lo escuchen por pasillo.
- Intentar cerrar el vacío de evidencia de Mirador Florida con lo que tenga: fotos sueltas, correos, WhatsApp. Eso no depende de ATALAYA y no puede esperar, porque la boleta corre igual.

## Recomendaciones al equipo
1. **Prioricen lo que duele**: entrada por correo/WhatsApp, notificación con acuse a la constructora, separación por empresa y correo con link. El agente de voz es secundario para mí.
2. **No me vendan el propietario**; véndanme el expediente. Mi problema está del lado de las constructoras, no del cliente final.
3. **Den plazos**, aunque sean rangos. "No tengo plazos" es honesto, pero no sirve para llevarlo al directorio.
4. **Resuelvan la parte legal antes de mostrar**: contrato de encargo, contratos con proveedores, residencia de datos, aviso de grabación. Con el fondo y la fiscal, esto es lo primero.
5. **Metadatos y evidencia**: diseñen pensando en un juicio, no en una demo. Hora del servidor, hash de archivos, correo original con encabezados.
6. **Justificación obligatoria** cuando el técnico corrija la causa a "mal uso" o "falta de mantención", con foto. Es lo que más valor me daría.
7. **Cuiden el discurso con mi equipo**: separen claramente lo que mide el panel (acierto del agente, partida, subcontratista) de lo que podría usarse para fiscalizar personas, y pónganlo por escrito.
8. **Piloto pequeño y con criterio de éxito medible**: por ejemplo, tiempo de armado de expediente por caso y porcentaje de casos con evidencia fechada, comparado con las tres semanas de Mirador Florida.
9. **Muestren cómo falla**: casos ambiguos, fotos dudosas, propietario que miente o se enoja. Eso me dará más confianza que otra demo feliz.
10. **Sean claros sobre continuidad**: quién mantiene esto en seis meses, con qué equipo y con qué respaldo.

## Cierre
Les doy crédito por no inflar nada. Pero hoy el prototipo resuelve la parte más cómoda del problema, y la parte que me quita el sueño (constructoras, notificación formal, boleta de Andalué) sigue siendo una lista de cosas por construir. Espero la propuesta. Si los números cierran, sigo. Si no, prefiero saberlo pronto, porque el reloj de la boleta y el de junio de 2027 no se detienen.
