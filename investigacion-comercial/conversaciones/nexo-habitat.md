# Reunión con Nexo Hábitat

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/nexo-habitat.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 12 mensajes · inicio 2026-12-19T18:48:00.434Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas, gracias por el tiempo. Soy parte del equipo VibeSolvers y les vengo a contar sobre ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, resuelve lo básico con el manual de la vivienda, registra el caso y arma la solicitud a la constructora. La garantía, la urgencia y quién va a terreno las deciden reglas, no la IA, y lo que compromete a la empresa siempre lo aprueba una persona.

Para ser transparente desde el inicio: es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta, pero con datos ficticios, y todavía no tiene clientes ni pilotos. Por eso, más que una presentación larga, me interesa entender cómo trabajan ustedes y ver si tiene sentido probarlo en algo acotado.

Antes de mostrar nada, ¿me cuentas un poco de su operación de postventa? Por ejemplo: cuántos proyectos tienen entregados, cómo les llegan hoy los reclamos (teléfono, correo, WhatsApp, algún sistema) y dónde sienten que se les traba más el proceso.

### Nexo Hábitat

Hola, soy Catalina, jefa de Experiencia Cliente, y conmigo está Tomás, nuestro CTO. Tenemos 3 edificios entregados en Ñuñoa y San Miguel, unas 450 unidades en total, y dos más en camino. El canal oficial es nuestra propia app "Nexo", donde el cliente abre la solicitud por recinto con fotos. No tenemos teléfono ni correo de postventa, aunque en la práctica algunos clientes terminan escribiéndole por WhatsApp a Matías, nuestro coordinador.

Donde más se nos traba es después de que el ticket entra. Matías lo deriva a la constructora por correo con un PDF, la constructora no usa la app y no hay SLA ni trazabilidad. Los tickets de espacios comunes tampoco llegan bien a las administraciones. Nuestro tiempo de primera respuesta es razonable, pero el cierre promedio es de 38 días corridos.

Antes de ver nada, dos preguntas. ¿ATALAYA reemplaza nuestra app o se conecta a ella? Y ¿qué ve la constructora en su lado, tiene que entrar a otra plataforma?

### ATALAYA (oferente)

Hola Catalina, hola Tomás, gracias por el contexto. Lo que describen calza bastante con el problema que atacamos: el cuello de botella no está en la primera respuesta, sino en la coordinación con la constructora después.

**¿Reemplaza su app o se conecta?** Ninguna de las dos cosas, al menos hoy. ATALAYA no tiene integración con ninguna app, ERP ni CRM; los datos (proyectos, equipo, subcontratos, unidades) se cargan por CSV. Además, su canal principal es la voz, y ustedes no tienen teléfono de postventa. Si siguiera así, lo más probable es que ATALAYA no reemplace la entrada por su app, sino que tome lo que viene después: el filtro, la solicitud justificada a la constructora, el seguimiento y el cierre auditado. Conectarlo a "Nexo" (por ejemplo, que un ticket de la app entre como caso) sería un desarrollo nuevo; es propuesta, no algo hecho. Tomás, ahí me sirve saber si la app tiene API o al menos exportación.

**¿Qué ve la constructora?** Sí, tendría que entrar a una pantalla web, `/constructora`, con su cuenta de Google, de Microsoft o con un código por correo. Ahí ve cada solicitud sin datos del propietario: síntoma, ubicación, unidades afectadas, lo que ya se probó, cobertura preliminar según el art. 18, por qué hace falta ir a terreno y la pregunta concreta para el técnico. Puede aceptar y coordinar, pedir antecedentes o declinar con motivo, y todo queda trazado. Si no responde en 24 horas, se genera una alerta interna al ejecutivo. Hay dos límites que les digo de frente. Primero, hoy no existe un correo saliente que le avise "tienes una solicitud nueva", así que tendría que entrar a mirar. Segundo, todas las cuentas de constructora ven todas las solicitudes, sin separación entre empresas.

Para espacios comunes existe una ruta propia hacia la administración, con su pantalla de incidentes.

Para ver si un piloto tiene sentido: ¿trabajan con una sola constructora o con varias? ¿De esos 38 días, cuánto se va esperando la respuesta de la constructora y cuánto en la visita y la reparación?

### Nexo Hábitat

Trabajamos con dos constructoras: Andalué hizo Irarrázaval y Ramón Cruz y volvemos a trabajar con ellos en Departamental, y Pehuén hizo Gran Avenida. Ahí está el punto crítico. Andalué ya nos avisó que no quiere "una plataforma distinta por cada inmobiliaria", así que una pantalla web más, sin aviso por correo, lo veo cuesta arriba. Y que todas las constructoras vean todas las solicitudes, sin separación, para nosotros hoy es un bloqueo, no un detalle.

Sobre los 38 días, no tengo el desglose y es una debilidad nuestra: medimos primera respuesta y rating de cierre, pero no reaperturas ni tiempo por etapa. Lo que sí sé es que la mayor parte se pierde esperando a la constructora, y en Gran Avenida hay casos de más de 120 días.

Me interesa mucho la trazabilidad de cada derivación, con fecha, foto y quién respondió qué. ¿Eso queda registrado de forma inalterable y se puede exportar completo en un formato abierto? Y Tomás tiene preguntas técnicas.

### ATALAYA (oferente)

Gracias por la franqueza, Catalina. Ambos puntos son legítimos y no los voy a minimizar.

**Separación entre constructoras:** hoy no existe y es un bloqueo real. Antes de un piloto con las dos constructoras habría que desarrollarla. Una alternativa es partir con un solo edificio y una sola constructora. Por ejemplo, Gran Avenida con Pehuén, que es donde tienen los casos de más de 120 días. Ahí no hay otra constructora que pueda ver sus solicitudes, y el piloto mediría justo donde más duele. La separación seguiría pendiente antes de sumar a Andalué.

**La postura de Andalué:** la entiendo, y una pantalla sin aviso es difícil de vender. Lo que propondría, como desarrollo y no como algo hecho, es que la solicitud justificada le llegue por correo con un enlace firmado, sin cuenta ni plataforma nueva. Que pueda aceptar o declinar desde ahí sería un paso más. Los enlaces firmados ya existen para subcontratistas y clientes, pero hoy no se usan para la bandeja de la constructora, y tampoco hay proveedor de correo conectado.

**Trazabilidad:**
- Cada caso tiene una línea de tiempo append-only. Cada evento registra quién actuó (IA, regla, constructora, técnico, ejecutivo), con qué regla y versión, qué lo disparó, cuánto tardó y cuánto costó.
- Las correcciones se agregan como eventos nuevos y nunca se edita uno anterior. Cuando la constructora acepta, pide antecedentes o declina, el motivo queda registrado.
- La traza de cada caso se exporta en JSON. La jefatura puede bajar un respaldo completo en JSON, y hay un reporte CSV para Excel sin datos personales.
- "Inalterable" en el sentido de que la aplicación no permite editar ni borrar eventos. No tengo antecedentes de un sellado criptográfico o encadenamiento con hash que lo haga verificable ante un tercero, así que no lo afirmo.
- La traza no guarda datos personales a propósito. Las fotos están en el chat del caso, y no sé con certeza si el respaldo JSON incluye las imágenes o solo sus referencias. Lo dejo como pendiente para responderles después de la reunión.

Un piloto también les daría el desglose por etapa que hoy les falta, porque cada paso queda con su hora. Una advertencia: el panel actual mezcla el historial ficticio de la demo, y eso hay que limpiarlo antes de medir.

Tomás, adelante con tus preguntas.

### Nexo Hábitat

Gracias por no maquillar nada. Un piloto en Gran Avenida con Pehuén tiene sentido, porque ahí duele más. Pero Pehuén cambió de controlador y estuvo tres semanas sin contestar correos, así que el enlace firmado por correo, sin cuenta, me parece el único camino realista. Y para que sirva, aceptar o declinar tiene que poder hacerse desde ese mismo enlace, no solo mirar.

Sobre la trazabilidad, que sea append-only sin sellado verificable lo anoto como limitación. Para nosotros cada derivación con fecha, foto y respuesta tiene que poder sostenerse ante un tercero si algún día hace falta, así que me importa mucho la respuesta sobre si el respaldo incluye las imágenes y no solo referencias.

Tomás, te cedo la palabra con lo técnico: API, dónde está alojado y qué pasa con los datos.

### ATALAYA (oferente)

Catalina, de acuerdo. Para Pehuén, el enlace firmado por correo con aceptar y declinar en el mismo enlace sería un requisito del piloto, no algo opcional. Hoy no existe: es un desarrollo que habría que construir y probar antes, junto con la conexión a un proveedor de correo. Sobre las imágenes en el respaldo, no tengo la respuesta y no voy a adivinarla. Queda como primer pendiente para después de la reunión. Si la respuesta es que solo hay referencias, incluir las imágenes y sellar la traza para que sea verificable ante un tercero serían propuestas de desarrollo, no algo que tengamos hoy.

Tomás, voy a lo técnico:

**API**
- No hay una API pública para integraciones. Existen rutas internas: los webhooks de las tools, que se protegen con un secreto compartido; el respaldo completo en JSON, solo para jefatura; y el reporte CSV.
- No están construidos los service tokens para integración máquina a máquina.
- Conectar Nexo, ya sea para que un ticket de la app entre como caso o para devolverle estados, sería un desarrollo nuevo. Para dimensionarlo necesito saber si la app expone API, webhooks o al menos exportación.

**Alojamiento**
- Corre en un Cloudflare Worker en TypeScript, con dos Durable Objects sobre SQLite. No usa otra base de datos ni servidores propios.
- Cada inmobiliaria tiene su propia instalación y sus datos no se mezclan con los de otra. La cuenta de Cloudflare puede quedar a nombre de ustedes, con acceso de soporte para nosotros.
- Cloudflare permite recuperar el estado de cualquier punto de los últimos 30 días, pero hoy eso se hace a mano con soporte.
- El código se puede revertir en segundos con un rollback.

**Datos**
- Todo se procesa fuera de Chile: Cloudflare, ElevenLabs para la voz, Anthropic para el modelo y la revisión de fotos, y Twilio si se activa mensajería. No sé en qué región física quedan los Durable Objects, así que lo dejo como pendiente.
- Hoy rige la Ley 19.628. La Ley 21.719 quedó postergada al 15 de octubre de 2027, pero conviene operar desde ya según sus exigencias.
- Antes de usar datos reales faltan varias cosas: los contratos de encargo (DPA) con cada proveedor, una política de acceso y conservación, y un procedimiento ante brechas. Los derechos del titular hoy no tienen pantalla y se atenderían con soporte.
- El sistema guarda lo mínimo: nombre, teléfono, proyecto, unidad y el problema. La traza no guarda datos personales.

Como ustedes no tienen teléfono de postventa, en Gran Avenida el piloto podría prescindir de la voz al principio. Se centraría en la solicitud a Pehuén, el seguimiento y el cierre auditado, que es donde se les pierden los días. Así se evita el audio en ElevenLabs y el tema del aviso de grabación.

Tomás, ¿cómo saca hoy los datos de Nexo y en qué formato?

### Nexo Hábitat

Nexo es Flutter con backend en Node y PostgreSQL sobre AWS. No tenemos API pública documentada, pero el backend es nuestro y puedo emitir un webhook cuando se crea o cambia un ticket, o exponer un endpoint de lectura con token. Eso lo hacemos en días, siempre que el lado de ustedes no nos pida más de dos semanas de trabajo. Los datos salen hoy de Postgres, y las fotos están en S3 con URLs firmadas.

Lo que me preocupa de su lado:
- **API:** sin API para integración ni service tokens, no tengo cómo conectarlos de forma seria. ¿Eso entra en el piloto o queda como "propuesta"? No me sirve nada "próximamente".
- **SSO:** necesito Google Workspace para nuestro equipo. Dijeron Google y Microsoft para la constructora, pero ¿también sirve para el lado ejecutivo?
- **Reglas:** las de garantía, urgencia y asignación, ¿están en configuración versionada o dentro del código? ¿Puedo ver el esquema del evento de la traza y cómo se carga el CSV?
- **Salida:** necesito export total en formato abierto, sin costo y sin depender de soporte. Hoy el respaldo es solo para jefatura y la recuperación de datos es manual.

Y una consulta más: el modelo corre en Anthropic y las fotos pasan por ahí. ¿Qué pasa con la retención de esas imágenes y con el entrenamiento?

### ATALAYA (oferente)

Tomás, voy punto por punto, sin «próximamente».

**API e integración con Nexo.** Hoy no existe un endpoint para recibir tickets externos ni service tokens. El patrón técnico sí existe: las tools ya reciben webhooks con un secreto compartido comparado en tiempo constante, y los webhooks de ElevenLabs se validan con firma HMAC. Pero el endpoint para Nexo, el mapeo del ticket a un caso y la descarga de fotos desde sus URLs firmadas de S3 son desarrollo nuevo. Mi propuesta es que entre en el alcance del piloto como condición, igual que el enlace firmado para Pehuén: si no está construido y probado, no arrancamos con datos reales. Lo que no puedo darles hoy es el plazo de nuestro lado. Lo definiríamos en la propuesta del piloto, con el detalle de lo que necesitamos de ustedes para que no pase de las dos semanas que pones como límite.

**SSO.** Sí, Cloudflare Access con Google Workspace sirve para todos los roles internos: ejecutivo, jefatura, administración y técnico propio. El rol sale de una lista de correos y dominios, y el servidor ignora lo que diga el navegador. Tres límites:
- Lo probamos con claves RSA propias, no con un Access real.
- No hay aislamiento por proyecto: un ejecutivo ve todos los edificios.
- Cambiar roles requiere editar la configuración y volver a desplegar. Quién pasa Access se cambia en Zero Trust, sin desplegar.

**Reglas.** Es mixto, y te lo separo:
- **En configuración versionada:** 10 reglas con autor, motivo y vigencia, que se restauran sin desplegar. Por ejemplo, las 24 horas de espera a la constructora, los pisos de contacto preventivo y los límites de conversación. Los umbrales de patrones también son datos.
- **En el código:** la lógica de garantía del art. 18, las 11 partidas con sus palabras clave y los bloques de agenda (9, 11, 14 y 16 horas).
- **Traza:** cada evento registra el actor, la regla con su versión (id@vN), el evento que lo disparó, la duración en ms y el costo, marcado como medido, estimado o desconocido.
- **CSV:** son 10 tipos y se validan fila por fila contra lo ya cargado. Si una fila falla, no se guarda nada y sigue vigente la versión anterior, con los errores por número de fila. Cada importación queda versionada.

El código es público, pero no tengo el enlace a mano. Te lo mando después de la reunión junto con los esquemas exactos. Una pregunta concreta: ¿las unidades de Gran Avenida son numéricas? El importador hoy solo acepta números de 2 a 5 dígitos.

**Salida.** El respaldo completo en JSON lo descarga la jefatura desde la propia aplicación, sin pasar por soporte, y queda registrado quién lo pidió. Lo manual es la recuperación a un punto en el tiempo, que es otra cosa. Si la cuenta de Cloudflare queda a nombre de Nexo, los datos están en su infraestructura. Sigue pendiente saber si ese JSON incluye las imágenes o solo referencias, y los términos comerciales de salida no los veo yo en esta reunión.

**Anthropic, retención y entrenamiento.** No sé sus políticas de retención ni de entrenamiento, y no voy a adivinar. Lo dejo como pendiente, junto con el DPA que hace falta igual. Para el piloto hay una opción concreta: sin clave de Anthropic, las fotos quedan «sin validar» para revisión humana y no salen hacia Anthropic. Como el piloto en Gran Avenida partiría sin voz, se podría operar sin Anthropic.

**Pendientes para después de la reunión:**
1. Si el respaldo incluye las imágenes.
2. La región de los Durable Objects.
3. La retención y el entrenamiento en Anthropic.
4. El enlace al repositorio y los esquemas de la traza y de los CSV.

Con eso, ¿les parece que armemos una propuesta de piloto para Gran Avenida con Pehuén, con tres condiciones de entrada: el enlace firmado con aceptar y declinar, el endpoint para Nexo y el panel limpio del historial ficticio?

### Nexo Hábitat

Tomás: Las tres condiciones de entrada me parecen razonables, pero les sumo dos para la propuesta.

1. **Fechas, no intenciones.** Necesitamos un plazo de su lado para construir y probar el enlace firmado y el endpoint, y cuánto trabajo nos piden a nosotros, con tope de dos semanas. Si no hay algo andando bien antes de Departamental, en junio, pierde sentido.
2. **Las fotos tienen que sostenerse ante un tercero.** Si el respaldo no incluye las imágenes o la traza no se puede verificar, para el caso Pehuén no me sirve. Eso lo veo como condición, no como mejora futura.

Sobre la ley, nosotros entendíamos que la 21.719 ya entró en vigencia este mes. Revisen la fecha, porque no quiero que el DPA y la política de brechas se armen sobre una fecha equivocada.

Las unidades de Gran Avenida creo que son numéricas, pero lo confirmo con Matías.

Mándenme el repo y los esquemas de la traza y los CSV con los pendientes. Con eso reviso la arquitectura antes de comprometer nada. Cuando tengan la propuesta, que incluya qué pasa con los datos si el piloto termina y no seguimos.

### ATALAYA (oferente)

Tomás, Catalina, anoto las dos condiciones y van a quedar en la propuesta como condiciones de entrada, no como mejoras.

**Fechas.** Hoy no tengo un plazo para construir y probar el enlace firmado y el endpoint, y no se los voy a inventar en esta reunión. La propuesta va a traer fechas concretas de nuestro lado, el detalle de lo que les pedimos a ustedes y un tope de dos semanas para su trabajo. Si al dimensionarlo vemos que no llegamos con algo probado antes de Departamental en junio, se los diremos así, sin estirar el plan. También va a incluir los otros ajustes previos a operar con datos reales: desactivar la aceptación simulada del técnico, reemplazar las direcciones y el canal de demostración y limpiar el panel.

**Fotos ante un tercero.** De acuerdo con que sea condición. Primero les respondo si el respaldo incluye las imágenes o solo referencias. Si son referencias, o si hace falta sellar la traza para que se pueda verificar, ese desarrollo entra en la propuesta con su plazo. Si no podemos comprometerlo, el piloto con Pehuén no arranca así.

**Ley 21.719.** Según la información que tengo, la Ley 21.855, publicada en el Diario Oficial el 23-11-2026, postergó su entrada en vigencia del 1 de diciembre de 2026 al 15 de octubre de 2027. Probablemente por eso ustedes tenían diciembre en mente. Les recomiendo que su equipo legal lo confirme. Igual propongo armar el DPA, la política de conservación y el procedimiento de brechas según las exigencias de la 21.719 desde ya. Así, si la fecha fuera otra, no hay que rehacer nada.

**Datos al terminar el piloto.** Queda como sección propia en la propuesta. Lo que ya existe es esto: si la cuenta de Cloudflare queda a nombre de Nexo, la instalación y los datos son suyos, y la jefatura puede bajar el respaldo completo en JSON y el reporte CSV sin pasar por soporte. Lo que falta definir es el procedimiento de borrado verificado y el retiro de nuestro acceso de soporte. Eso lo escribiríamos como compromiso en la propuesta.

**Pendientes de nuestro lado:**
1. Repositorio y esquemas de la traza y de los CSV.
2. Si el respaldo incluye las imágenes.
3. Región de los Durable Objects.
4. Retención y entrenamiento en Anthropic.
5. Propuesta de piloto con fechas, condiciones de entrada y salida de datos.

De su lado, Matías confirma si las unidades de Gran Avenida son numéricas. Si además nos pueden dar una idea de cuántos tickets al mes entran en Gran Avenida y cuántos se derivan a Pehuén, nos ayuda a dimensionar el piloto. ¿A quién le enviamos el material?

### Nexo Hábitat

Gracias por la claridad con lo de la ley. Lo reviso con nuestro equipo legal, porque nosotros teníamos entendido otra cosa. Mientras no lo confirmemos, armen el DPA y la política de brechas con las exigencias de la 21.719, como proponen.

Sobre el material, mándenlo a Tomás con copia a mí. Les paso los correos por separado después de la reunión.

Sobre los números de Gran Avenida:
- En los primeros 90 días posteriores a la entrega entraron 1.140 tickets, casi el triple de lo proyectado.
- No tengo el volumen mensual actual a mano, y tampoco cuántos de esos se derivaron a Pehuén, porque no lo medimos bien. Lo saco con Matías y se lo envío.
- Las unidades numéricas las confirmo con él.

Dos cosas para la propuesta:
1. Que diga con claridad qué parte del piloto depende de ustedes y qué parte de nosotros, con fechas.
2. Que incluya cómo se mide el antes y el después. Hoy no tenemos desglose por etapa, y sin esa línea base no vamos a poder demostrar si el piloto sirvió.

Quedamos atentos a la propuesta y a las respuestas de los pendientes, sobre todo las imágenes en el respaldo. Gracias por la honestidad con los límites del prototipo, que ayuda a conversar en serio.
