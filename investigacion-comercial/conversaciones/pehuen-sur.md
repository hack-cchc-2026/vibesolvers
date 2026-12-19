# Reunión con Inmobiliaria Pehuén Sur

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/pehuen-sur.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 12 mensajes · inicio 2026-12-19T18:47:27.347Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas, gracias por el tiempo. Les escribo del equipo VibeSolvers. Desarrollamos ATALAYA, un sistema de agentes para la postventa inmobiliaria.

En simple, ATALAYA atiende al propietario por voz y resuelve en la misma llamada lo que se puede explicar con el manual de uso. Si hace falta, registra el caso. La garantía del art. 18, la urgencia y quién va a terreno se deciden con reglas, no con la IA, y lo que compromete a la empresa siempre lo aprueba una persona de su equipo.

Desde ya les cuento algo para que lo tengan presente: es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos reales. Por eso lo que vengo a explorar es si tiene sentido un piloto acotado con ustedes.

Antes de mostrarles más, me gustaría entender cómo trabajan hoy:
- ¿Con quién estoy conversando y qué rol tienes en Pehuén Sur?
- ¿Cuántos proyectos tienen en período de garantía, y más o menos cuántos reclamos de postventa reciben al mes?
- ¿Por dónde les llegan los reclamos (teléfono, correo, WhatsApp, un portal) y cómo los derivan a la constructora?

### Inmobiliaria Pehuén Sur

Hola, buenas. Soy Felipe Sandoval, gerente de operaciones de Pehuén Sur, y me llevo la postventa día a día. Mi papá, Hernán, es el dueño y se suma más tarde.

Garantías vigentes tenemos varias etapas, porque entregamos unas 80 casas al año desde 2023, así que hay harto período abierto. Cuántos reclamos al mes, la verdad, no te lo sé decir con exactitud, porque no medimos nada formal. En invierno me llegan de 30 a 50 WhatsApp diarios, y ese es parte del problema.

Los reclamos entran por el teléfono fijo de la oficina (los anota la Marcela en un cuaderno), por mi celular personal, por visitas a la oficina y por un Gmail que casi nadie revisa. Los derivo yo: a las 8:00 le digo a don Lucho, el maestro de postventa, qué casas visitar, y si es de especialidad llamo directo al subcontratista.

Una consulta antes de seguir: ¿cómo lo usaría don Lucho, que anda con un celular simple en la camioneta? Y cuando dices que atiende por voz, ¿sigue habiendo una persona nuestra que conteste?

### ATALAYA (oferente)

Gracias, Felipe. Que no tengan medición formal es justamente algo que un piloto les ayudaría a ordenar. Respondo tus dos preguntas sin adornos.

**Sobre don Lucho.** Hoy ATALAYA llama al técnico, pero esa llamada suena en una página web (`/tecnico`), no en su celular. También hay un chat web y una orden de trabajo imprimible. Con un celular simple, nada de eso le sirve tal como está. La llamada saliente real a su teléfono está programada para hacerse con el mismo proveedor de voz, pero nunca la hemos probado con un número real, así que es un pendiente y no algo listo. Para un piloto les propondría lo siguiente: que don Lucho siga recibiendo sus visitas como hoy, de ti o de la Marcela, pero apoyado en una orden de trabajo impresa o dictada desde el sistema, con dirección, problema, lo que se revisó en la llamada y la garantía preliminar. La llamada automática a su celular la incorporaríamos cuando esté validada.

**Sobre si contesta una persona.** Sí, y esa es la forma que recomendamos para partir. Ustedes mantienen su número y lo desvían al agente solo cuando nadie contesta. La Marcela sigue atendiendo igual, y el agente toma las llamadas que hoy se pierden. Además, el agente puede dejar una devolución de llamada de una persona cuando el propietario la pide o cuando el caso no le corresponde. Una precisión importante: hoy se habla con el agente desde el navegador. El desvío telefónico está documentado, pero no lo hemos probado todavía, así que sería parte del trabajo del piloto.

Tengo un par de preguntas, porque cambian cómo lo armaríamos:
- ¿Cómo identifican las casas: con número (por ejemplo «45») o con letras («Casa 3B», «Lote A-12»)? Hoy el sistema solo acepta unidades numéricas, y si usan letras habría que ajustarlo.
- De esos 30 a 50 WhatsApp diarios en invierno, ¿qué parte crees que se resuelve explicando algo, como condensación o un automático que saltó, y qué parte termina en visita?
- ¿Con cuántos subcontratistas de especialidad trabajan, y ellos le responden a ustedes directamente o a través de una constructora?

### Inmobiliaria Pehuén Sur

Gracias por hablar claro, se agradece. Las casas las identificamos por número de lote, pero el número se repite entre loteos y etapas: hay un "lote 12" en Arrayanes y otro en Labranza. Habría que identificar por proyecto y número, y unas pocas casas pareadas tienen letra.

De los WhatsApp, a ojo, un 40 % es "¿esto es normal?" (condensación, un automático que saltó, cómo ventilar) y el resto termina en visita. En invierno la condensación y las filtraciones son la mayoría, y ahí está el problema.

Subcontratistas de especialidad son unos seis o siete, entre techos, gasfitería, electricidad y terminaciones. Les hablo yo directo, no pasan por la constructora, aunque mi tío Ricardo siempre opina sobre qué es "mal uso" del propietario.

Dos dudas mías. ¿Cada reclamo queda con fecha, hora y lo que se conversó, de forma que se lo pueda mostrar a SERVIU o al banco? Y los datos de los propietarios, ¿dónde quedan guardados? Mi papá es súper reacio a la nube.

### ATALAYA (oferente)

Gracias, Felipe. Tus dos preguntas son clave, sobre todo si tu papá se suma después.

**Registro de cada reclamo.** Sí. Cada caso tiene una línea de tiempo que no se edita, solo se agregan eventos. Cada evento registra fecha y hora, quién actuó (el propietario, el agente, una regla, el técnico o alguien de tu equipo), con qué regla y cuánto tardó. Si alguien corrige algo, por ejemplo el técnico al cerrar la visita, queda como un evento nuevo del tipo «lo que dijo el agente → lo corregido», con quién y cuándo. Lo conversado queda de dos formas:
- en el sistema, un resumen de la llamada y los datos que el propietario confirmó;
- en ElevenLabs, nuestro proveedor de voz, el audio y la transcripción completa, con la retención que se configure en la cuenta.

Todo eso se exporta en JSON, y hay un reporte para Excel sin nombres ni teléfonos. Lo que no sé es si ese formato le sirve tal cual a SERVIU o a un banco: no tenemos ninguna certificación ni un informe pensado para ellos. Me lo anoto como pendiente. Otra cosa: hoy el agente no avisa al inicio que la llamada se graba, y eso hay que agregarlo antes de atender a un propietario real.

**Dónde quedan los datos.** Te lo digo sin rodeos: todo está en la nube y fuera de Chile. Los casos, la agenda y el registro quedan en Cloudflare, la voz en ElevenLabs y, si se usa, la revisión de fotos en Anthropic. No existe una versión instalada en un servidor de la oficina. Lo que sí hay:
- cada inmobiliaria tiene su propia instalación, sin mezclar datos con otras, y la cuenta puede quedar a nombre de Pehuén Sur;
- se guarda lo mínimo: nombre, teléfono, proyecto, casa y el problema, sin RUT, correo ni dirección del propietario;
- tú puedes descargar un respaldo completo cuando quieras y guardar una copia en la oficina, por ejemplo cada semana.

Antes de operar con datos reales habría que firmar los contratos de encargo de datos con cada proveedor y aprobar una política de acceso y conservación. Hoy rige la Ley 19.628. La 21.719 entra en vigencia el 15 de octubre de 2027, y conviene trabajar desde ya como ella pide. Si para tu papá la condición es que nada salga de la oficina, ATALAYA tal como está no cumple, y prefiero que lo sepan ahora.

**Sobre lo que me contaste:**
- **Identificación de las casas.** Identificar por proyecto y número calza con cómo funciona el sistema: el «lote 12» de Arrayanes y el de Labranza serían casas distintas. Hay dos ajustes pendientes: las casas pareadas con letra no pasan hoy la validación, y tampoco los lotes de un solo dígito, porque exige números de 2 a 5 dígitos.
- **Subcontratistas.** El sistema supone que las solicitudes pasan por una constructora que acepta o declina. En su caso, esa bandeja la tomarías tú o la persona que derive a los subcontratistas, y la revisión pasaría por ahí.
- **La discusión del mal uso.** Al tío Ricardo le podría interesar esto: el agente no decide qué es mal uso. Solo lo considera si el propietario mismo lo reconoce, y al cerrar la visita el técnico confirma la causa real. Así queda una base para discutir con hechos.

Una pregunta para preparar la conversación con tu papá: ¿lo que le preocupa es que los datos estén fuera de la oficina, o quién puede verlos y qué pasa si se pierden?

### Inmobiliaria Pehuén Sur

Honesto, lo de mi papá es más de principio: él dice que "los datos de mis clientes no los voy a tener en un computador en Estados Unidos". Pero yo te diría que lo que más me ha dolido es perderlos: se me cayó el celular a un charco y perdí tres meses de chats. Que pueda bajar un respaldo y guardarlo en la oficina me ayuda harto para conversarlo con él, y que no se guarde el RUT también suma.

Te pregunto tres cosas más, porque en la once del domingo mi papá va a querer saber esto en cinco minutos:
- ¿Cuánto se demora en dejar andando un piloto chico, por ejemplo un solo loteo, y qué tendríamos que hacer nosotros? No tenemos a nadie de TI ni quiero consultores.
- Sin hablar de precios cerrados, ¿qué orden de costo mensual esperan? Yo tengo en mente algo bajo y predecible, de unas 4 a 6 UF al mes, y que no haya contrato largo con multa de salida.
- Los propietarios, ¿tienen que descargar algo o crear una cuenta? Para mí eso es línea roja: la gente llama por teléfono y listo.

### ATALAYA (oferente)

Buenísimo. Que el dolor sea perder información ayuda harto, porque eso sí lo resuelve el respaldo. Respondo las tres en orden.

**1. Plazo y qué harían ustedes.** El plan que tenemos documentado parte en *observación* en unos 5 días hábiles. En ese modo el agente atiende y registra, pero no sale ningún mensaje sin que ustedes lo revisen. El piloto en un loteo vendría entre la segunda y la tercera semana. Lo que les tocaría a ustedes:
- Exportar cuatro planillas: proyectos, equipo (don Lucho y los subcontratistas), subcontratos por especialidad y casas por proyecto. Puede ser en Excel.
- Pasarnos los correos de quienes van a entrar al sistema y su rol.
- Desviar el teléfono al agente solo cuando nadie contesta.
- Revisar los casos durante las primeras semanas: tú o la Marcela, en una pantalla web.

La instalación, la carga y la configuración las hacemos nosotros, así que no necesitan a nadie de TI. Lo que no te voy a prometer es la fecha exacta. Antes de atender a propietarios reales hay ajustes pendientes que todavía no tienen plazo estimado: el aviso de grabación, adaptar el agente a sus proyectos, aceptar casas con letra y lotes de un dígito, y desactivar una simulación de la demo. Eso lo dejaríamos acordado en la propuesta del piloto. Tampoco sé si el desvío funciona en el teléfono fijo de la oficina, porque depende de su compañía telefónica. ¿Con cuál trabajan?

**2. Costos.** El precio del servicio no está definido y no lo voy a negociar aquí. Tus 4 a 6 UF y lo de no tener contrato largo con multa me los anoto tal cual para la propuesta. Lo que sí te puedo dar es el costo de operación, con precios públicos en dólares:
- Cloudflare: US$5 al mes.
- Voz (ElevenLabs): US$0,08 por minuto, más el modelo de IA. Una llamada de 4 minutos sale entre US$0,34 y 0,50. Los planes van desde US$22 (275 minutos) hasta US$99 (1.238 minutos).
- Como referencia, una inmobiliaria mediana con 300 llamadas al mes más SMS y WhatsApp llega a unos US$203 al mes. Un loteo con solo llamadas debería quedar bastante por debajo, pero no tengo su volumen para calcularlo.

**3. Propietarios.** Lo diseñamos para que el propietario no tenga que hacer nada: llama al número de siempre, sin descargar nada ni crear una cuenta. Si algún día le mandamos un chat, le llega un enlace que abre directo, también sin cuenta. Eso sí, hoy al agente se le habla desde el navegador, y la conexión telefónica es justamente lo que validaríamos en el piloto.

Una cosa que debes tener clara: el grueso de tus reclamos llega por WhatsApp a tu celular, y hoy ATALAYA no está conectado a WhatsApp real. El piloto ordenaría las llamadas, pero los WhatsApp seguirían llegándote igual, salvo que más adelante conectemos ese canal. ¿Cuántas llamadas recibe la Marcela al día en invierno, más o menos? Con ese dato te armo un número más concreto para la once.

### Inmobiliaria Pehuén Sur

Marcela debe recibir unas 10 a 15 llamadas al día en invierno, pero es a ojo, porque en el cuaderno no se cuenta nada. La compañía del fijo no la tengo a mano, la reviso en la boleta y te aviso.

Te soy franco: mi dolor grande es el WhatsApp, y si el piloto solo toma las llamadas que hoy no se contestan, no me saca el celular de encima. ¿Se podría armar algo simple para que el WhatsApp se vaya ordenando, aunque sea que alguien del equipo pase los casos al sistema a mano? ¿O que el aviso de "llame a este número" sirva para que la gente cambie de canal?

También me preocupa el Gmail. Una vez se nos quedó un correo 19 días sin leer, y eso casi termina en demanda. ¿El sistema puede recibir esos correos o hay que copiarlos a mano?

### ATALAYA (oferente)

Te entiendo, Felipe. Si el WhatsApp es el dolor grande, un piloto que solo tome las llamadas perdidas se queda corto. Te cuento qué hay y qué no en cada canal.

**WhatsApp.** Hoy ATALAYA no se conecta a WhatsApp real. Lo que tiene es un chat web con aspecto de WhatsApp, al que se entra con un enlace y sin cuenta. Hay tres caminos, con distinto grado de avance:
- **Redirigir al teléfono.** Es lo más inmediato y calza con tu 40 % de «¿esto es normal?». Esas consultas son justo las que el agente resuelve en la llamada con el manual de uso, por ejemplo la condensación. Ustedes dejarían en su WhatsApp una respuesta automática del tipo «para reclamos de postventa llame a este número». Eso se configura en el WhatsApp de ustedes, no en ATALAYA. Para que funcione, convendría publicar un número de postventa que atienda siempre el agente, en vez de desviar el fijo solo cuando Marcela no contesta. Eso requiere un número propio con trámites de documentos, y no lo hemos probado.
- **Pasar casos a mano.** No sé si hoy existe una pantalla para que alguien de tu equipo cree un caso desde cero. Lo que conozco entra por el agente de voz o por el chat de un reclamo ya creado. Lo dejo como pendiente para confirmarte, y si no existe, sería una propuesta de desarrollo.
- **WhatsApp real.** Hay código para que los WhatsApp que lleguen a un número de empresa (no a tu celular personal) entren al caso del propietario. Nunca lo hemos probado con una cuenta real, y requiere verificar la empresa en Meta, lo que toma días o semanas. Además, hoy las respuestas de tu equipo no salen por WhatsApp. Sería una segunda etapa, no el piloto.

**Gmail.** ATALAYA no recibe correos: hoy habría que copiarlos a mano. Recibir correos sería un desarrollo nuevo que podríamos proponer, pero no existe. Mientras tanto, se puede poner una respuesta automática en ese Gmail que mande al número de postventa. Lo que sí ayuda con el caso de los 19 días es que todo lo que entra al sistema queda con responsable y tarea, y no se cierra porque alguien no lo vio. Hay incluso un indicador de pendientes vencidos.

**Costo con tu dato.** Si las 10 a 15 llamadas diarias pasaran todas por el agente, serían unas 300 al mes. Con llamadas de 4 minutos, eso da un costo de operación del orden de US$130 al mes (voz US$99, modelo de IA unos US$24 aunque esa tarifa no está confirmada, y Cloudflare US$5). Con un número propio se suman unos US$20. Si se redirigen los WhatsApp al teléfono, las llamadas suben. Es una estimación, y en el piloto se mediría caso a caso.

Dos preguntas para afinar esto: ¿los WhatsApp te llegan al WhatsApp normal o al WhatsApp Business? Y del Gmail, ¿cuántos correos de reclamo llegan más o menos a la semana?

### Inmobiliaria Pehuén Sur

Mis WhatsApp llegan al normal, a mi celular personal, no uso Business. Del Gmail, a ojo llegarán 2 o 3 correos de reclamo a la semana, la mayoría de la administradora de Altos de Labranza, pero como nadie lo revisa no te puedo asegurar el número.

Lo de redirigir al teléfono me sirve para partir, pero te soy franco: hay gente de toda la vida que me escribe a mí y no va a cambiar de canal así no más. Por eso lo de pasar casos a mano es lo que más me importa que confirmes. Si Marcela o yo podemos crear un caso desde cero en la pantalla, ya me ordena el WhatsApp aunque sea con esfuerzo nuestro.

Tu número de operación, unos US$130 al mes, me deja tranquilo como orden de magnitud, aunque entiendo que no es el precio del servicio. Cuando sepas si existe esa pantalla y tengas el plan del piloto por escrito, me lo mandas y lo converso con mi papá.

### ATALAYA (oferente)

Perfecto, Felipe. Te dejo el resumen de lo conversado y lo que queda pendiente de mi lado.

**Lo que te confirmo después de la reunión:**
- **Crear un caso desde cero en pantalla.** Si existe, te explico cómo lo usarían tú o la Marcela. Si no existe, te lo propongo como desarrollo para el piloto, con su alcance. Mientras tanto se me ocurre una alternativa, que habría que probar antes de recomendarla: que la Marcela registre el caso hablando con el agente desde el navegador. Como el agente está pensado para el propietario y verifica la relación con la vivienda, no sé si calza bien para ese uso.
- **Si el registro de cada caso sirve para SERVIU o el banco.** No sé si el formato actual les sirve, ni qué informe esperan ellos.
- **Los ajustes antes de atender propietarios reales.** El aviso de grabación, adaptar el agente a sus proyectos, aceptar casas con letra y lotes de un dígito, y desactivar la simulación de la demo. Van con su alcance en la propuesta, sin fechas que no pueda respaldar.

**Lo que llevaría el plan por escrito:** un loteo, partiendo en observación y luego en piloto, por 4 a 6 semanas, con lo que tendrían que hacer ustedes y lo que cambia en el día a día de la Marcela, don Lucho y tú. También los indicadores que se medirían, como el porcentaje resuelto en la llamada, el tiempo de primera respuesta y los pendientes vencidos. Así tendrían por primera vez números propios en vez de cálculos a ojo. Tus 4 a 6 UF y que no haya contrato largo con multa van anotados tal cual.

**De tu lado, cuando puedas:**
- la compañía del fijo, que sale en la boleta;
- qué loteo te parece mejor para partir. Altos de Labranza podría ser buen candidato, porque su administradora ya escribe seguido.

Para la once con tu papá, si le sirve, le puedo mostrar en cinco minutos una llamada de prueba con datos ficticios. Ahí se ve cómo atiende el agente y cómo queda registrado el caso, y también le explico de frente lo de la nube. Gracias por la franqueza, Felipe, ayuda harto a armar algo que de verdad les sirva.

### Inmobiliaria Pehuén Sur

Dale, quedamos así. Te aviso la compañía del fijo apenas revise la boleta. Altos de Labranza me parece buen punto de partida, porque ahí el Gmail es el problema y la administradora escribe harto. Lo converso con mi papá igual.

Lo de la llamada de prueba en la once me sirve, pero que sea corta y sin términos en inglés, porque mi papá se desconecta al tiro. Él te va a preguntar dos cosas, así que llega con la respuesta:
- ¿Qué pasa si se cae internet o el sistema? ¿La llamada se pierde o igual queda alguien que conteste?
- ¿El propietario sabe desde el inicio que habla con un asistente y puede pedir hablar con una persona de nosotros cuando quiera?

Lo otro que necesito por escrito es qué se hace con el audio y cuánto tiempo se guarda. Mándame el plan cuando tengas lo de la pantalla para crear casos. Gracias por hablar claro.
