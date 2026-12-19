# Reunión con Inmobiliaria Puerto Alegre

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/puerto-alegre.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:48:26.727Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el tiempo. Soy parte de VibeSolvers, el equipo que desarrolló ATALAYA en la Hack CChC 2026. Es un sistema de agentes para la postventa inmobiliaria: atiende al propietario por voz, lo orienta con el manual de uso de la vivienda, registra el caso y aplica reglas para la garantía del art. 18 de la LGUC, la urgencia y quién va a terreno. También coordina la solicitud a la constructora y la visita del técnico, y todo lo que compromete a la empresa pasa por una persona de su equipo.

Desde ya les cuento que es un prototipo: funciona de punta a punta con datos ficticios y todavía no tiene clientes ni pilotos. Por eso me interesa más entender su operación que mostrarles todo de una.

Para partir, ¿me cuentan quién está en la reunión y qué rol tiene en Puerto Alegre? Y sobre la postventa: ¿cuántos proyectos tienen en garantía, más o menos cuántos reclamos reciben al mes y por qué canal les llegan (teléfono, correo, WhatsApp, un sistema)? ¿Dónde sienten hoy que se les traba más el proceso?

### Inmobiliaria Puerto Alegre

Hola, buenas tardes. Soy Rodrigo Valdebenito, gerente de Operaciones y Postventa de Puerto Alegre. Me acompaña Daniela Rojas, jefa de postventa, que ve el día a día de los casos.

Tenemos 7 proyectos en curso y hemos entregado 31 edificios, unas 600 unidades al año. Los reclamos entran así: 45% por correo, 25% por ComunidadFeliz y Edifito, 15% por formulario web y otro 15% por teléfono y WhatsApp de las coordinadoras, que no es oficial. El mes exacto no te lo doy de memoria. Medimos casos abiertos y cerrados, y poco más.

Lo que se nos traba es esto:
- El mismo problema entra por tres canales y se duplica.
- Lo que llega por las plataformas de administración depende de que el administrador lo reenvíe.
- Los bienes comunes se eternizan en la discusión de quién paga, porque no tenemos un registro común con fotos y fechas desde la entrega.

Tu propuesta parte por el propietario y por voz. ¿Qué hace ATALAYA con un reclamo de bienes comunes que llega por ComunidadFeliz o Edifito? ¿Y cómo evita que el mismo caso quede registrado 14 veces?

### ATALAYA (oferente)

Gracias, Rodrigo y Daniela. Les respondo de frente, porque tocaron justo donde ATALAYA hoy es más débil.

**ComunidadFeliz y Edifito:** no hay integración con ninguna de las dos, ni lectura de correos ni del formulario web. ATALAYA hoy recibe casos por voz (desde el navegador, todavía sin número telefónico real) y por un chat web con fotos. Lo que sí está hecho, con datos ficticios, es el tratamiento de los bienes comunes cuando el caso entra:
- Si el problema está en un pasillo, shaft, fachada o azotea, el filtro lo manda por una ruta propia hacia la administración, en vez de tratarlo como reclamo de una unidad.
- Cada hecho queda marcado como declarado, comprobado o inferido, con fecha y regla, en una traza que no se edita. Las fotos del chat quedan en el caso y un modelo indica si muestran el daño contado, aunque eso solo sirve como antecedente para que una persona revise.

Eso ayuda en la discusión de quién paga, pero no reemplaza un registro del estado del edificio en la entrega, que ATALAYA no tiene.

**Duplicados:** la deduplicación existe para un caso concreto. Cuando hay agua activa, se abre un incidente de edificio. Los reportes posteriores, aunque vengan de otros vecinos o lleguen al mismo tiempo, se vinculan a ese incidente y generan una sola solicitud a la constructora, siempre que exista una tabla de qué departamentos comparten montante. Además, el sistema detecta focos (4 o más casos del mismo rubro en 45 días en pisos cercanos). Lo que no existe es una deduplicación general entre canales: si el mismo caso entra por correo, por Edifito y por WhatsApp, ATALAYA no se entera de los dos primeros.

Una propuesta para conversar, que no está construida: tomar ATALAYA como el registro único de casos y conectarle los canales que ustedes ya usan, partiendo por el correo, que es su 45 %, y revisar después qué permiten exportar ComunidadFeliz y Edifito. Antes de dimensionar eso, Daniela, ¿me ayudas con tres cosas?
- ¿Hoy los casos terminan en algún sistema o planilla común, o cada coordinadora lleva los suyos?
- ¿Qué proporción aproximada son bienes comunes?
- ¿En la entrega del edificio a la administración levantan un acta con fotos? Si existe, partiría por cargarla.

### Inmobiliaria Puerto Alegre

Te contesto yo y Daniela completa.

- **Sistema común:** los casos de propietarios van a Zendesk. Los bienes comunes viven en un Excel compartido por edificio, así que no hay un registro único. Y el correo y el WhatsApp de las coordinadoras muchas veces ni llegan a Zendesk.
- **Proporción de bienes comunes:** no te la puedo dar con precisión porque no la medimos. En volumen son menos que los casos de unidad, pero son los que más nos cuestan en plata, plazos y conflicto con los comités.
- **Acta de entrega:** existe, la firma el comité provisorio. Pero las fotos y el detalle del estado no están ordenados. En Mirador Recreo las fotos de la entrega estaban en el celular de un técnico que ya no trabaja con nosotros, y por eso no pudimos probar nada. Cargar las actas parte de lo que más nos serviría.

Te soy franco: una integración con ComunidadFeliz y Edifito es para nosotros un requisito, no un extra. Hoy dependemos de que el administrador reenvíe los reclamos, y eso nos ha costado caro. Con lo que me cuentas, ATALAYA ahí está en cero.

Pregunta concreta: ¿han hablado con ComunidadFeliz o Edifito, o saben si tienen API, webhooks o al menos exportación automática? Si no hay camino técnico, ¿cómo recibirían un reclamo de bienes comunes sin que el administrador lo reenvíe?

### ATALAYA (oferente)

No, no hemos hablado con ComunidadFeliz ni con Edifito, y no sé si tienen API, webhooks o exportación automática. No quiero suponerlo. Lo dejo como pendiente para después de la reunión: averiguar qué ofrece cada una y responderles por escrito. Si ustedes tienen contacto comercial con ellas, una presentación ayudaría, porque como clientes probablemente consigan esa respuesta más rápido que nosotros.

Si hubiera camino técnico, la propuesta sería que los reclamos de esas plataformas entren directo como casos de ATALAYA, sin que nadie los reenvíe. No está construido y no les puedo dar un plazo hasta saber qué exponen. Si no hay camino, lo que veo posible hoy es cambiar quién reporta, no eliminar el reporte:
- **Que el reporte llegue a ATALAYA y no al administrador.** El comité, el conserje o el propio vecino reportan por el chat con fotos o por voz. El filtro ya manda los bienes comunes a una ruta de administración y deja el caso registrado con fecha y fotos. El límite es que hoy la voz es desde el navegador y el chat es web, no WhatsApp real, así que habría que lograr que la gente use ese canal.
- **El correo, que es su 45 %.** Leer un buzón y convertirlo en caso tampoco está construido, pero no depende de un tercero.

También tengo que corregir algo que dije antes. Mencioné cargar las actas de entrega, pero ATALAYA hoy no tiene dónde cargarlas: no existe un registro del estado del edificio en la entrega con sus fotos. Lo que pasó en Mirador Recreo es exactamente el problema que resolvería, y lo veo como un desarrollo valioso, pero es una propuesta.

Si la integración es requisito, hoy ATALAYA no lo cumple y no les voy a decir otra cosa. Lo que sí puedo ofrecerles es un piloto acotado, en un edificio y en modo observación, que muestre lo que ya funciona: el registro con fotos y fechas, la ruta de bienes comunes y la trazabilidad. En paralelo averiguamos la factibilidad con las plataformas. ¿Les haría sentido así, o prefieren tener primero la respuesta de ComunidadFeliz y Edifito antes de seguir conversando?

### Inmobiliaria Puerto Alegre

Te agradezco la franqueza, eso suma. Un piloto en modo observación en un edificio me hace sentido, pero no me sirve si queda como un chat más que nadie usa. Me quedó la sombra de la app de 2022: 300 descargas y al tacho. Y sin respuesta de ComunidadFeliz y Edifito no tengo caso de negocio que llevar al directorio, así que esa respuesta es condición para pasar a algo más grande.

Hay dos temas que tampoco pueden quedar para después, porque el directorio los mira con lupa:
- **Roles y permisos:** ¿puede una administración ver solo lo suyo, sin los datos personales de propietarios ni los casos de otros edificios? ¿Eso existe hoy o es propuesta?
- **Datos personales:** ¿dónde se alojan los datos y las grabaciones de voz, con qué proveedor y qué certificación? Estamos adecuándonos a la Ley 21.719 y nos auditan externamente.

### ATALAYA (oferente)

Entiendo la condición y me parece razonable: la respuesta sobre ComunidadFeliz y Edifito queda como mi primer pendiente. Sobre la app de 2022, un piloto que dependa de que los vecinos adopten un canal nuevo tiene ese mismo riesgo. Por eso les propondría definir antes de partir cómo vamos a medir el uso, para que el piloto demuestre si se usa o no.

**Roles y permisos.** Esto es en parte real y en parte no está construido.
- **Existe:** acceso por rol con Cloudflare Access, con cuentas de Google Workspace o Microsoft 365, o con un código por correo. Los permisos se revisan en el servidor en cada acción, no solo en la pantalla. El rol de administración solo entra al inicio, al manual y a incidentes. Quien no tiene cuenta recibe enlaces que vencen a los 30 días y abren solo su caso. Además, cada inmobiliaria tiene su propia instalación, así que sus datos no se mezclan con los de otra.
- **Pendiente de validación:** eso está probado con claves propias, no con un Access real.
- **No construido:** la separación por edificio o proyecto. Hoy una administración vería los incidentes de todos sus edificios, y todas las cuentas de constructora ven todas las solicitudes. Tampoco sé con certeza qué datos del propietario aparecen en la vista de incidentes. Lo reviso y se los confirmo después. Para lo que ustedes piden, sería un desarrollo necesario antes de dar acceso a administraciones.

**Datos personales.**
- **Dónde se alojan:** casos, agenda, traza y chat quedan en Cloudflare, idealmente en una cuenta a nombre de Puerto Alegre. El audio y la transcripción completa de las llamadas quedan en ElevenLabs. Las fotos pasan por Anthropic solo para revisarlas. Si se activan SMS o WhatsApp, interviene Twilio. Todo se procesa fuera de Chile.
- **Lo que guardamos:** del propietario se guarda lo mínimo, es decir, nombre, teléfono, proyecto, unidad y el problema, sin RUT, correo ni dirección. La traza no guarda datos personales y el reporte para la constructora no lleva nombres ni teléfonos.
- **Certificaciones:** no sé qué certificaciones tiene cada proveedor. Lo dejo como pendiente para responderles por escrito. ATALAYA, como prototipo, no tiene ninguna certificación propia.
- **Lo que falta antes de usar datos reales:**
  - agregar el aviso de grabación al inicio de la llamada, que hoy no está;
  - firmar los contratos de encargo (DPA) con cada proveedor;
  - configurar la retención de grabaciones en ElevenLabs, porque nuestro script no la fija;
  - aprobar una política de acceso y conservación;
  - definir un procedimiento ante brechas.

  Los derechos de acceso, rectificación y supresión se atenderían con soporte, porque no hay pantalla para eso.

Para su auditoría, el dato de contexto es que la Ley 21.719 se postergó al 15 de octubre de 2027, pero nuestra recomendación es operar desde ya con sus criterios.

Les propongo enviarles después de la reunión un documento con tres partes: la respuesta de las plataformas, la ficha de datos y proveedores, y la lista de desarrollos previos al piloto. Así lo pueden llevar al directorio y a su auditor. ¿Quién de su lado debería revisar la parte de datos personales?

### Inmobiliaria Puerto Alegre

Sí, mándame ese documento. Por el lado de datos personales lo revisarían nuestro jefe de sistemas y el abogado que compartimos con legal. Después se lo pasamos a KPMG, que nos auditó el año pasado por tener datos de clientes en planillas sin control. Lo de la fecha de la 21.719 lo verificamos nosotros con el abogado, pero igual operamos con sus criterios.

Con lo que me cuentas, tres cosas me quedan como bloqueantes antes de que una administración toque esto:
- La separación por edificio.
- El aviso de grabación.
- Los DPA firmados con los proveedores.

Sin eso no doy acceso, aunque el piloto sea en observación.

Dos preguntas más:
- **Constructora:** la solicitud a la constructora, ¿queda con fecha de envío, fecha de respuesta y motivo si rechaza o no responde? Hoy esa trazabilidad no la tenemos.
- **Zendesk:** tenemos Zendesk con contrato hasta marzo y casi nadie lo usa para bienes comunes. ¿ATALAYA lo reemplazaría, convivería con él o no tiene nada que ver? ¿Y cómo vería el equipo de Daniela el trabajo diario? Mis coordinadoras ya están sobrepasadas y no puedo sumarles otra pantalla.

### ATALAYA (oferente)

Anoto los tres bloqueantes tal cual en el documento: separación por edificio, aviso de grabación y DPA firmados. Ninguno está resuelto hoy, y el primero es desarrollo nuestro.

**Trazabilidad con la constructora.** Esto sí existe, con datos ficticios:
- Se crea una sola solicitud por incidente o reclamo, y cada paso queda en una línea de tiempo que no se edita: cuándo se creó, quién respondió y cuándo, y con qué regla.
- La constructora puede aceptar y coordinar, pedir antecedentes o declinar. Si declina, el motivo es obligatorio y el caso vuelve a un ejecutivo de postventa con un responsable asignado.
- Si no responde en 24 horas, sale una alerta interna al ejecutivo, una sola vez, y el reclamo sigue abierto. Esa alerta no registra un motivo de la constructora, porque justamente no respondió.
- El panel tiene indicadores de visitas devueltas y de aceptación al primer envío.

Hay dos límites. Hoy no hay correo saliente, así que la constructora no recibe aviso: tiene que entrar a su bandeja a mirar, y la fecha de envío es en realidad la fecha en que la solicitud quedó disponible. Además, todas las cuentas con rol de constructora ven todas las solicitudes. Si trabajan con más de una constructora, es el mismo problema de separación.

**Zendesk.** No hay integración. No les diría que ATALAYA lo reemplaza: hoy no lee correos y no ha operado con casos reales. Para el piloto propongo que convivan. El edificio del piloto se lleva en ATALAYA y el resto sigue como hoy. Con lo que se observe, tendrían antecedentes para decidir antes de marzo, aunque no les aseguro que el piloto alcance a terminar para esa fecha. Conectar ATALAYA con Zendesk sería una propuesta a evaluar.

**El trabajo diario.** Durante el piloto sería una pantalla más, no se los voy a disfrazar. El ejecutivo trabaja en la agenda (con la lista «Por contactar»), la bandeja de constructora, incidentes y chat. En modo observación, además, alguien revisa cada caso. Para no cargar al equipo completo, propongo acotarlo a un edificio y a una coordinadora, con un tiempo diario acordado, y medir cuánto le toma realmente.

Daniela, ¿qué edificio les serviría para el piloto? Idealmente uno con conflictos de bienes comunes, donde el registro con fotos y fechas muestre su valor. ¿Y qué coordinadora tendría espacio para tomarlo?

### Inmobiliaria Puerto Alegre

Buen resumen. La trazabilidad con la constructora es lo que más me interesa de lo que mostraste: fecha, respuesta y motivo obligatorio si declinan es justo lo que hoy no tenemos. Eso lo veo yo con Bordemar antes de que aparezca en un piloto, porque es un tema delicado.

Sobre el edificio, Mirador Recreo no, porque está en conflicto abierto con el comité y no quiero mezclar un piloto con eso. Pensaría en Plaza Agua Santa, donde tuvimos 14 registros de una sola falla del portón y la duplicación se ve clara. Altos del Cerro Alegre también podría servir, por la humedad y el reclamo que nunca nos llegó. Daniela, ¿cuál te parece más viable y qué coordinadora puede tomarlo?

Hay algo que no puede quedar para después. Antes de partir, el documento debe incluir cómo se mide el uso (casos ingresados por ATALAYA frente a los que siguen entrando por correo, y minutos diarios de la coordinadora) y con qué cifra concluimos que no funciona. No quiero otra app con 300 descargas. Mándame el documento con eso y con las respuestas de ComunidadFeliz y Edifito, y lo revisamos con Daniela y sistemas.
