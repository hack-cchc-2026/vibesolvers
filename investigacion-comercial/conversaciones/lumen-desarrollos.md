# Reunión con Lumen Desarrollos

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/lumen-desarrollos.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:45:20.424Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas, gracias por el tiempo. Soy parte de VibeSolvers, el equipo que desarrolló ATALAYA en la Hack CChC 2026. ATALAYA es un sistema de agentes para la **postventa inmobiliaria**: atiende al propietario por voz, lo orienta con el manual de uso de la vivienda, registra el caso y aplica reglas para la garantía del art. 18 de la LGUC, la urgencia y a quién derivar. Además prepara una solicitud justificada para la constructora. La IA conversa, las reglas deciden y las personas de su equipo aprueban lo que compromete a la empresa.

Les cuento desde ya que es un prototipo: funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos en operación. Por eso, más que venderles algo terminado, me interesa ver si calza con su realidad y, si tiene sentido, conversar un piloto acotado.

Antes de mostrar nada, me gustaría entender cómo trabajan ustedes:

- ¿Cuántos proyectos tienen hoy en postventa y cuántos reclamos reciben más o menos al mes?
- ¿Por dónde les llegan los reclamos (teléfono, correo, WhatsApp, un portal)?
- ¿Quiénes los atienden y cómo los derivan a la constructora y a los subcontratistas?
- ¿Dónde sienten que se les traba más el proceso?

### Lumen Desarrollos

Hola, gracias por la presentación. Soy Catalina Urrutia, Gerenta de Experiencia de Clientes en Lumen Desarrollos. Hacemos departamentos de lujo en Vitacura, Las Condes y Lo Barnechea.

Tenemos 4 proyectos en construcción, 2 en venta en verde y 27 edificios entregados, así que la postventa cubre bastante base instalada. Entregamos entre 85 y 115 unidades al año, y el volumen de casos varía según la entrega. Cada ejecutiva concierge atiende cerca de 110 familias de por vida.

Los reclamos llegan sobre todo por WhatsApp, directo al celular de cada ejecutiva (cerca del 70 %). El resto, por correo y teléfono. Tenemos un portal, pero casi nadie lo usa. Después las ejecutivas registran el caso en Salesforce y Mauricio Pérez, nuestro coordinador técnico, lo clasifica y lo deriva a la constructora, al proveedor o lo descarta si es diseño interior del cliente.

Dos cosas antes de seguir, porque para nosotros son críticas:

1. Nuestros clientes no hablan con un bot. Dijiste que ATALAYA "atiende al propietario por voz". ¿Eso es lo que ve el cliente? ¿Cómo se ve y se escucha desde el lado de él?
2. Salesforce no lo vamos a reemplazar. ¿Cómo se conecta con él, y qué ve exactamente la constructora o un maestro en su celular?

Y una pregunta más: ¿qué significa "prototipo" en concreto? ¿Qué corre de verdad y qué es maqueta?

### ATALAYA (oferente)

Gracias, Catalina, muy claro. Voy directo a las tres preguntas.

**1. Lo que ve y escucha el cliente.** Hoy el cliente habla con un agente de voz que se presenta como asistente virtual de postventa de la inmobiliaria, con el nombre y la voz que ustedes elijan. Hace dos o tres preguntas para diagnosticar, le lee de vuelta sus datos para confirmarlos y le da un folio. Está diseñado para no prometer plazos ni cobertura. No se hace pasar por una persona y no lo propondríamos así. Hay dos cosas que debo aclarar:
- No hay teléfono real conectado. Hoy se le habla desde el navegador. Desviar un número existente es una propuesta documentada, pero no está probada.
- El chat que tiene ATALAYA se parece a WhatsApp, pero es una página web. No es WhatsApp real. Esa integración está construida pero apagada, y nunca se probó con una cuenta real.

Si sus clientes no hablan con un bot, no les propondría poner el agente al frente. Lo más sensato para ustedes sería usarlo como respaldo fuera de horario o cuando la ejecutiva no alcanza a contestar, o derechamente dejarlo detrás de la ejecutiva.

**2. Salesforce, la constructora y el maestro.** No hay integración con Salesforce. Hoy los datos entran por planillas CSV que se importan a mano: proyectos, equipo, subcontratos y unidades. Lo que sale es un reporte CSV sin datos personales. Una sincronización automática sería un desarrollo a conversar, no algo que exista.
- **La constructora** entra a una bandeja web. Ahí ve cada solicitud con el síntoma, las pruebas hechas, la cobertura preliminar, por qué hace falta ir a terreno y la regla que la respalda, sin nombre ni teléfono del propietario. Desde ahí acepta, pide antecedentes o declina. Hoy no le llega ningún correo de aviso, porque no hay correo saliente: tiene que entrar a mirar.
- **El maestro** recibe un enlace firmado que vence a los 30 días. Con él abre su orden de trabajo, que se puede imprimir y trae una invitación de calendario, y su chat para mandar fotos. La llamada que le confirma la hora hoy suena en una página web, no en su celular.

**3. Qué corre y qué es maqueta.** Funciona de verdad, probado con datos ficticios y con 372 pruebas automáticas: la conversación por voz desde el navegador, el manual con 58 fichas, las reglas de garantía del art. 18 y de urgencia, el filtro y la bandeja de la constructora, la agenda, el cierre con corrección del técnico, la trazabilidad y los controles para pausar o pasar a modo observación. Está simulado o pendiente: la telefonía, el WhatsApp y los SMS reales, el correo, la integración con sistemas y el historial del panel, que hoy es ficticio. Antes de operar con propietarios reales además hay ajustes de código que faltan, como agregar el aviso de grabación.

Por lo que cuentas, el punto donde más podríamos ayudar quizás no es el contacto con el cliente, sino lo que viene después: la clasificación que hoy hace Mauricio y la derivación a la constructora. ¿Cuánto se demora hoy un caso entre que la ejecutiva lo registra en Salesforce y la constructora lo acepta? ¿Y qué parte de los casos termina siendo orientación o diseño interior, sin visita?

### Lumen Desarrollos

Gracias por la franqueza, se agradece que separes lo que corre de lo que es maqueta.

Sobre tu pregunta: no tengo la cifra exacta, porque hoy no se mide bien. Las ejecutivas registran el caso en Salesforce a fin de día, Mauricio lo clasifica después y Ébano recibe un Excel semanal. Entre que el cliente escribe y Ébano se entera pueden pasar fácilmente varios días, y la visita tarda 4,5 días hábiles en promedio. Tampoco tengo el porcentaje de orientación o diseño interior, pero es una parte importante y hoy consume tiempo de Mauricio.

Lo que más nos duele no es tanto el contacto con el cliente, sino la **trazabilidad de quién entra a cada unidad**: identidad, NDA nominativo vigente, hora de entrada y de salida. ¿ATALAYA hace algo de eso con el enlace firmado del maestro? Un enlace que vence a los 30 días y puede reenviarse me preocupa, porque ya tuvimos un caso de una llave que pasó de un técnico a otro.

Y como Rodrigo, nuestro CISO, va a preguntarlo: ¿dónde corre hoy ATALAYA, con qué nube y con qué subprocesadores (voz, modelo de IA, almacenamiento)? ¿Y las fotos de los maestros dónde quedan guardadas?

### ATALAYA (oferente)

Catalina, voy por partes.

**Control de acceso a la unidad.** ATALAYA no hace eso hoy. No verifica identidad, no registra NDA ni su vigencia, y no marca la hora de entrada y de salida. Tu preocupación con el enlace firmado es válida:
- El enlace abre solo la orden y el chat de ese maestro y vence a los 30 días.
- No está atado a una persona. Si se reenvía, quien lo reciba lo puede abrir, igual que esa llave.
- Lo único nominativo que existe es el registro de cierre: quien fue a la visita confirma o corrige el diagnóstico, y queda auditado quién y cuándo. Pero eso es lo que el sistema registra, no una verificación de identidad en la puerta.

Lo que sí tiene es la estructura para montarlo encima: técnicos identificados por id, órdenes por visita y una traza que no se puede editar. Una **propuesta de desarrollo**, que no existe hoy, sería:
- un registro de técnicos autorizados con su NDA y la fecha de vencimiento;
- enlaces de un solo uso y de vida corta, válidos solo para la ventana de la visita;
- check-in y check-out con verificación de identidad;
- bloqueo de la orden si el NDA está vencido.

Para dimensionarlo me ayudaría saber cómo lo controlan hoy. ¿Lo lleva la conserjería con un libro? ¿Dónde guardan los NDA?

**Para Rodrigo, la infraestructura y los subprocesadores:**
- **Cloudflare.** Corre en un Cloudflare Worker con dos bases SQLite dentro de Durable Objects. Ahí quedan los casos, la agenda, la traza, el chat y las **fotos de los maestros**. Cada inmobiliaria tendría su propia instalación, que puede estar en una cuenta a nombre de Lumen. La ficha en vivo de la llamada la genera Workers AI, también de Cloudflare, con el modelo Mistral Small 3.1.
- **ElevenLabs.** Pone la voz y guarda el audio y la transcripción completa, con la retención que se configure en la cuenta. ATALAYA solo guarda un resumen de 600 caracteres.
- **Anthropic.** Su modelo Claude es el que conversa, y además revisa las fotos para ver si muestran el daño descrito. Las fotos se le envían solo para esa revisión.
- **Twilio.** Sería opcional, para SMS o WhatsApp, y hoy está apagado.

Todo esto se procesa **fuera de Chile**. Antes de usar datos reales harían falta contratos de encargo (DPA) con cada proveedor, una política de conservación y el aviso de grabación. Hoy rige la Ley 19.628, y la 21.719 entra el 15 de octubre de 2027, pero recomendamos operar desde ya según la 21.719.

Hay datos que no tengo: en qué región física guarda Cloudflare los datos y cuánto tiempo retiene Anthropic las fotos que revisa. Los dejo como pendiente para responderle a Rodrigo por escrito.

Le adelanto también a Rodrigo dos brechas:
- El acceso por rol con Cloudflare Access solo está probado con claves propias, no con un Access real.
- No hay separación por constructora ni por proyecto: una cuenta con rol de constructora ve todas las solicitudes, y un ejecutivo ve todos los proyectos.

**Algo de lo que contaste.** El Excel semanal a Ébano es justo donde la bandeja de la constructora podría acortar días: cada caso le llega justificado apenas se clasifica, en vez de esperar al envío de la semana. ¿Ébano trabaja con todos sus edificios o tienen varias constructoras?

### Lumen Desarrollos

Hoy es bastante artesanal. Exigimos NDA nominativo y los archiva la asistente, pero la conserjería lleva un cuaderno con nombres incompletos, y de ahí salió el problema de la llave. Por eso check-in y check-out con identidad, más bloqueo por NDA vencido, sería lo que más valor tendría para nosotros. Pero hoy no existe, y lo evaluaríamos como desarrollo, no como funcionalidad.

Ébano hace cerca del 80 % de nuestros proyectos y el resto se licita. Tendría que funcionar con varias constructoras, y ahí me preocupa la brecha que mencionaste: no puede ser que una constructora vea casos de otra, ni de otros edificios.

Dos cosas para Rodrigo:
- Nosotros entendemos que la Ley 21.719 entra en vigencia en diciembre de 2026, no en octubre de 2027. Revisen la fecha, porque cambia la urgencia de los DPA.
- Va a preguntar por los subprocesadores fuera de Chile, sobre todo ElevenLabs y Anthropic, con audio y fotos de clientes de alto perfil. Esperamos la respuesta por escrito sobre región y retención.

Y una pregunta mía: cuando el maestro manda fotos por el chat, ¿quedan también en la galería de su celular? Para nosotros eso es línea roja.

### ATALAYA (oferente)

Catalina, voy por partes.

**Fotos del maestro y la galería.** No lo sé con certeza y prefiero no adivinar en algo que para ustedes es línea roja. El chat del maestro es una página web que se abre con su enlace, no una aplicación instalada, así que ATALAYA no controla la galería del teléfono. Si el maestro saca la foto con la cámara de su celular y después la sube, esa foto queda en su galería, y nada en el sistema lo impide. Si se toma directo desde la página, el resultado depende del teléfono y del navegador, y no lo tengo verificado. Lo anoto como pendiente y lo probaríamos con los equipos que usan sus maestros antes de cualquier piloto.

Lo que sí sé es dónde terminan las fotos que se suben: en la instalación de Cloudflare. Además se envían a Anthropic para revisarlas. Esa revisión se puede apagar: sin la clave de Anthropic, la foto queda como «sin validar» y no sale a ese proveedor. ¿Los maestros usan su celular personal o equipos de la empresa?

**Ley 21.719.** Según nuestra información, la Ley 21.855, publicada en el Diario Oficial el 23-11-2026, postergó su entrada en vigencia del 1 de diciembre de 2026 al 15 de octubre de 2027. Igual les pido que Rodrigo lo confirme con su asesoría legal, que es lo que corresponde. En la práctica no cambia mucho para el piloto: con cualquiera de las dos fechas, los DPA, el aviso de grabación y la política de conservación son requisitos antes de tocar un solo dato real. Por eso recomendamos operar desde ya según la 21.719.

**Varias constructoras.** Estoy de acuerdo: con su modelo, la separación por constructora y por proyecto es requisito, no un extra. Hoy no existe y sería desarrollo previo. Un piloto en un edificio de Ébano, con un solo edificio habilitado, acota el riesgo, pero no reemplaza esa separación si después suman otras constructoras.

**Para Rodrigo.** Le mandamos por escrito la lista de subprocesadores, con lo que sabemos y lo que falta confirmar: la región física de Cloudflare y la retención de audio en ElevenLabs y de fotos en Anthropic.

Propongo como siguiente paso un documento de alcance con tres bloques separados:
- lo que existe y se usaría tal cual (bandeja de la constructora, reglas de garantía, cierre y trazabilidad);
- los ajustes obligatorios antes de operar;
- los desarrollos que ustedes priorizan: separación por constructora y proyecto, y check-in y check-out con identidad y bloqueo por NDA vencido.

Así evalúan cada cosa por lo que es. ¿Les parece? Si sí, me ayudaría saber quién del lado de Ébano y quién de conserjería o administración participaría en esa definición.

### Lumen Desarrollos

Me parece bien el documento de tres bloques, con una condición: que cada desarrollo traiga plazo estimado. Para nosotros una implementación de más de 4 meses es inviable, y ya nos pasó con Salesforce.

Sobre los maestros, no te sé decir si usan celular personal o de la empresa. Son de Ébano y tengo que preguntar, pero asumo que personal. Entonces el tema de la galería es bloqueante: sin una prueba real con sus equipos, no hay piloto.

Sobre la fecha de la Ley 21.719, puede que ustedes tengan razón. Le pido a Rodrigo que lo confirme con nuestra abogada, que es la DPO. Igual los DPA y el aviso de grabación van antes de cualquier dato real.

Una pregunta sobre Salesforce: cuando dices que la sincronización sería un desarrollo, ¿lo harían ustedes directamente con la API, o dependería de nuestro partner? Y ¿cuánto tiempo estiman para una versión mínima, solo con crear y actualizar casos?

Para la definición propongo a Mauricio Pérez, a Rodrigo y a la asistente que maneja las llaves. Ébano y las administraciones los sumaría después, cuando tengamos claro el alcance.

### ATALAYA (oferente)

Catalina, de acuerdo con la condición. Cada desarrollo del documento irá con su plazo estimado.

**Plazos.** Hoy no tengo estimaciones para ninguno de los desarrollos, y no te voy a dar una cifra improvisada en un chat. En el documento cada desarrollo llevará un rango, con sus supuestos y sus dependencias. Si el alcance completo no cabe en 4 meses, lo vamos a decir ahí mismo y les propondremos qué partir primero. Prefiero eso a repetirles la experiencia de Salesforce.

**Salesforce.** No hay nada construido ni definido. No sé todavía si convendría hacerlo nosotros directamente contra la API o a través de su partner, y tampoco tengo un plazo para la versión mínima. Depende de cosas que hoy no conozco:
- cómo está modelado el caso en su Salesforce y qué campos son obligatorios;
- qué acceso nos darían a un sandbox y qué reglas pone el partner sobre quién toca la instancia;
- la dirección del flujo.

Lo tercero es lo más importante. Entiendo que Salesforce seguiría siendo la fuente de verdad. Lo natural sería que ATALAYA tome el caso que la ejecutiva registra, lo clasifique, arme la solicitud para la constructora y devuelva a Salesforce el estado (aceptado, declinado, visita agendada, cerrado). ¿Lo ven así? Mientras no exista esa integración, se puede operar con los CSV que ATALAYA ya importa y exporta. Es manual, pero sirve para validar el flujo sin esperar el desarrollo. Sumaría a la persona de su partner a una conversación corta para dimensionar esto.

**Galería.** Entendido: es bloqueante y va primero. La prueba con los celulares reales de los maestros de Ébano sería el primer hito, antes de cualquier otra cosa. Si el resultado no es aceptable, habría que buscar otra forma de capturar las fotos, y eso también sería desarrollo.

**Equipo de definición.** Me parece bien partir con Mauricio, Rodrigo y la asistente de las llaves. A cada uno le pediría algo concreto:
- **Mauricio:** sus criterios para clasificar y para descartar como diseño interior, idealmente con ejemplos anonimizados. Así vemos qué cubren las reglas de garantía actuales y qué no.
- **Rodrigo:** sus requisitos de seguridad por escrito, para responderle con la lista de subprocesadores.
- **La asistente:** cómo maneja hoy los NDA y las llaves, que es la base del desarrollo de check-in y check-out.

¿Te parece que agendemos esa sesión y les enviemos antes la lista de subprocesadores para Rodrigo?

### Lumen Desarrollos

Sí, agendemos la sesión. Mándenle la lista de subprocesadores a Rodrigo antes, con lo pendiente marcado (región de Cloudflare y retención en ElevenLabs y Anthropic). Sin eso va a llegar a la reunión en modo veto.

Sobre Salesforce, el flujo que describes es el correcto: Salesforce sigue siendo la fuente de verdad y ATALAYA devuelve los estados. Les pido dos cosas para el documento:
- Que la integración use un usuario con permisos mínimos. Nuestro último pentest encontró permisos excesivos en Salesforce y Rodrigo no va a aceptar otro.
- Que indiquen cuánto de ese desarrollo se puede hacer sin depender del partner para cada ajuste. Hoy cada cambio menor nos cuesta tiempo y plata, y no quiero repetir esa dependencia. Antes de sumar a Nexo a la conversación, veamos primero el alcance entre nosotros.

Mientras tanto, validar el flujo con los CSV me parece razonable, siempre con datos ficticios o anonimizados hasta que estén los DPA.

Con el documento de tres bloques, los plazos por desarrollo y la prueba de galería como primer hito, tenemos algo concreto que llevar adentro. Cualquier compromiso de gasto por sobre lo que tengo aprobado tendría que pasar por directorio, así que lo ordenamos después, cuando el alcance esté claro. Gracias por la franqueza durante toda la conversación.
