# Reunión con Renta Viva

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/renta-viva.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:50:01.439Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas, gracias por el tiempo. Soy parte de VibeSolvers, el equipo que desarrolló ATALAYA, un sistema de agentes para la **postventa inmobiliaria**: atiende al propietario por voz, diagnostica, explica lo básico con el manual de uso de la vivienda, registra el caso y coordina con la constructora y los técnicos. Las decisiones que comprometen a la empresa, como la garantía del art. 18, la urgencia o a quién se deriva, las toman reglas y personas, no la IA.

Para ser claro desde el principio: ATALAYA es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos reales. Por eso lo que buscamos es partir con un piloto acotado y medir.

Antes de contarles más, me gustaría entender cómo trabajan ustedes:

- ¿Qué rol tienes en Renta Viva y cómo está armada hoy el área de postventa?
- ¿Por dónde les llegan los reclamos (teléfono, correo, WhatsApp, un portal) y más o menos cuántos al mes?
- ¿Dónde sienten que se traba más el proceso: en la atención inicial, en el diagnóstico o en la coordinación con la constructora y los subcontratistas?

### Renta Viva

Hola. Soy Camila Fuenzalida, gerenta de Experiencia y Operaciones Residenciales en Renta Viva. Ojo, nosotros no vendemos: arrendamos 3.240 departamentos en 14 edificios, así que lo nuestro es mantención continua y atención al residente, más que postventa clásica. Tenemos Customer Care, 34 técnicos propios y un coordinador que persigue garantías a las constructoras.

Recibimos unos 3.100 tickets al mes por app, WhatsApp (40%), correo, conserjería y una línea de emergencias. Todo entra a Zendesk.

Donde más se nos traba es en la coordinación con constructoras y subcontratistas, y en detectar cuando muchos tickets son el mismo problema. Esos casos nos han salido caros.

Antes de seguir, dos cosas. Entiendo que es un prototipo sin clientes, así que ¿cómo se conecta con Zendesk hoy, concretamente? Y ¿qué tendría que usar mi técnico en terreno?

### ATALAYA (oferente)

Gracias, Camila, el contexto ayuda mucho. Que ustedes arrienden cambia bastante el caso, y lo retomo al final.

**Zendesk:** hoy no hay ninguna conexión. ATALAYA no se integra con Zendesk ni con ningún otro CRM o ERP. Lo único que existe es:

- **Entrada:** importación manual de planillas CSV con el catálogo (edificios, unidades, equipo técnico, subcontratos, contactos, qué departamentos comparten montante).
- **Salida:** un reporte CSV de casos, sin nombres ni teléfonos.

Los tickets no se importan. Los casos que ATALAYA conoce son solo los que atiende él mismo. En un piloto funcionaría como un canal aparte, con un ejecutivo pasando a Zendesk lo que corresponda. Una integración real, por ejemplo crear o actualizar el ticket en Zendesk, sería un desarrollo a conversar en la propuesta, no algo hecho.

**El técnico en terreno** usa páginas web desde el celular, sin app que instalar:

- su orden de trabajo, con dirección, problema, lo revisado en la llamada y un antecedente si hay casos parecidos en el edificio;
- una invitación de calendario estándar;
- un chat para mandar fotos;
- una pantalla de cierre, donde confirma o corrige la categoría y la causa que registró el agente, y marca si quedó resuelto. Esa corrección es la que cuenta en los indicadores.

Hay un punto que tienen que saber. La coordinación de la hora es una «llamada» del agente que hoy suena en una página web abierta, no en su celular. La llamada telefónica real está pendiente de validación. Además, la demo tiene una aceptación automática cuando nadie tiene la página abierta, y hay que desactivarla antes de operar.

**Sobre el ajuste con Renta Viva:** ATALAYA está pensado para postventa de venta. Calcula la garantía legal del art. 18 y deriva a la constructora con una solicitud justificada. Para sus edificios eso aplicaría a lo que siga en garantía, que es justo lo que persigue su coordinador. Para la mantención del día a día, sus 34 técnicos propios calzarían con la agenda automática del equipo propio. Lo que mencionas de «muchos tickets que son el mismo problema» es una de las partes más trabajadas:

- agrupa una filtración y sus reclamos en un solo incidente;
- detecta focos, por ejemplo 4 o más casos del mismo tipo en 45 días y en pisos cercanos;
- manda una sola solicitud a la constructora por incidente.

Ojo con una brecha: el 40 % que les llega por WhatsApp hoy no entraría. ATALAYA tiene un chat web con aspecto de WhatsApp, y el adaptador de WhatsApp real existe pero nunca se ha probado con una cuenta real.

Para aterrizar esto, ¿me puedes contar uno de esos casos que les salieron caros y cómo lo detectaron? ¿Y sus edificios tienen numeradas las unidades de forma simple (tipo «1204») y saben qué departamentos comparten montante?

### Renta Viva

Te cuento el de Parque Mapocho, en agosto: un lote de termos defectuoso dejó sin agua caliente a 60 departamentos en dos semanas. Una noche entraron 26 tickets por WhatsApp y nadie vio que era el mismo problema. La guardia se saturó, un técnico hizo 4 visitas inútiles y recién al tercer día alguien detectó el patrón. Ahí sí me sirve lo de agrupar incidentes. Mirador Biobío es el otro caso, con filtraciones por ventanas y una constructora que tardó 5 semanas en reaccionar.

Las unidades están numeradas simple. Los montantes no los tenemos en una planilla, habría que levantarlos con los community managers o desde los planos. Además, en un caso como los termos el patrón no depende del montante, depende del equipo y del lote. ¿Eso lo agrupan también, o solo por cercanía física?

Me preocupan dos cosas. Sin integración con Zendesk y sin WhatsApp, el piloto sería un canal paralelo, y eso me duplica trabajo. Y las páginas web para el técnico: ¿qué pasa en un subterráneo sin señal? Ya nos quemamos con una app que se caía offline.

### ATALAYA (oferente)

Gracias, Camila. Parque Mapocho es justo el tipo de caso que hay que mirar, así que te respondo de frente.

**¿Agrupa por equipo y lote?** No. Hoy agrupa de dos formas:

- **Incidentes de filtración:** se agrupan por conexión física validada (montante, misma torre).
- **Focos:** 4 o más casos del mismo rubro en 45 días, en un máximo de 5 pisos seguidos. También muestra concentración entre proyectos y fallas por subcontratista.

Con los termos, probablemente habría saltado un foco de «agua caliente» en algún tramo de pisos, pero no habría dicho «es el lote X de termos». El sistema no tiene un catálogo de equipos instalados, y los CSV actuales no lo contemplan. Agrupar por equipo, modelo o lote sería un desarrollo nuevo. Es una propuesta razonable, pero no está hecha.

Además, esa noche los 26 tickets entraron por WhatsApp, así que ATALAYA ni siquiera los habría visto. Prefiero que lo tengas claro.

**El canal paralelo:** tienes razón. Sin Zendesk y sin WhatsApp, un piloto hoy duplica trabajo, y no te voy a decir lo contrario. Veo dos caminos:

1. **Acotarlo mucho:** un edificio, en modo observación, por un solo canal de voz. Por ejemplo, el desborde de la línea de emergencias, si la guardia se satura. Ojo: la telefonía real tampoco está probada todavía.
2. **Incluir en la propuesta del piloto un desarrollo para leer los tickets desde Zendesk,** de modo que los patrones y los incidentes trabajen sobre todo lo que les entra, no solo sobre lo que atiende el agente. Esto tampoco existe hoy, y no te puedo dar un plazo sin evaluarlo.

Para sus problemas, la segunda opción probablemente aporta más.

**Técnico sin señal:** hasta donde sé, las páginas no funcionan sin conexión. El dossier no menciona ningún modo offline. Lo que sí hay:

- la orden de trabajo es imprimible y se puede descargar como archivo (.md, .json) y como invitación de calendario antes de bajar al subterráneo;
- el cierre y las fotos, en cambio, requieren conexión.

Si ya se quemaron con eso, un modo offline debería quedar como requisito explícito del piloto, no como supuesto.

**Montantes:** sin esa planilla, ATALAYA igual registra y agrupa, pero no propone avisar a vecinos de abajo; le pide a la administración que delimite el alcance. Se puede partir así y levantar los montantes de un solo edificio.

**Mirador Biobío:** la solicitud justificada a la constructora y la alerta interna si no responde en 24 horas apuntan directo a esas 5 semanas. Eso sí, hoy la constructora tiene que entrar a su bandeja web: no hay aviso por correo.

Para armar algo que no te duplique trabajo, te pregunto dos cosas:

- ¿Tienen acceso a la API de Zendesk, o un administrador que pueda habilitarla?
- ¿Llevan registro de qué equipos (termos, bombas, ventanas) y de qué lote o proveedor hay en cada edificio, aunque sea en una planilla?

### Renta Viva

Sí, tenemos API de Zendesk. Ya la usa la app de residentes y el equipo de Data (Matías Riquelme) tiene admin, así que habilitarla no es el problema. Lo que me importa es que cualquier cosa que lea de Zendesk termine también en nuestro BigQuery, porque no quiero otro silo.

De equipos y lotes no hay registro. El inventario de repuestos está en Excel en dos bodegas y los técnicos compran sin orden de compra. Se podría reconstruir en parte con facturas y con los community managers, pero hoy no existe.

Entonces, tal como está, el piloto me serviría solo si incluye lectura de Zendesk y offline como requisitos medibles. Pasar por un canal paralelo no me sirve.

Tengo tres dudas más, que para nosotros son de fondo:
- ¿Quién respalda esto financieramente después del hackathon? Con la startup de 2024 nos quemamos cuando cerró.
- Por la Ley 21.719 necesitamos contrato de encargado de tratamiento, región de alojamiento definida y SSO con Google. ¿Dónde está hoy alojado el prototipo y qué subprocesadores usa (voz, LLM)?
- ¿Tienen algún pentest o certificación de seguridad, aunque sea en camino? Las AFP de nuestro fondo piden eso a los proveedores críticos.

### ATALAYA (oferente)

Gracias por la franqueza, Camila. Te contesto igual.

**Zendesk, BigQuery y offline como requisitos.** Me parece la condición correcta. Hoy no existe ninguno de los tres. Lo más cercano que hay es un reporte CSV de casos sin datos personales y un respaldo completo en JSON, pero nada que escriba en BigQuery. Los tres quedarían como desarrollos dentro de la propuesta del piloto, con criterios de aceptación medibles. No te doy plazos sin evaluarlos antes con Matías.

**Respaldo financiero.** No tengo una respuesta que darte. Somos el equipo de la hackathon y no puedo afirmar que exista financiamiento, una empresa constituida ni un compromiso de continuidad. Lo averiguo y te respondo por escrito. Lo que sí puedo describir es cómo está diseñado, porque reduce el riesgo que viviste en 2024:

- Cada inmobiliaria tiene su propia instalación, y las cuentas de Cloudflare y ElevenLabs pueden quedar a nombre de Renta Viva, con acceso de soporte para nosotros.
- El código es público.
- Si desaparecemos, ustedes conservan la instalación, los datos y el código.

Eso no reemplaza a un proveedor estable, pero significa que no quedarían rehenes.

**Alojamiento y subprocesadores.** Esto es lo que sé:

- **Cloudflare:** el sistema, los casos, la agenda, la traza y el chat, guardados en Durable Objects con SQLite. También el inicio de sesión (Access) y un modelo Mistral de Workers AI que arma la ficha en vivo de la llamada.
- **ElevenLabs:** la voz. Guarda el audio y la transcripción completa.
- **Anthropic:** Claude Sonnet 5.5, como modelo del agente y para revisar fotos.
- **Twilio:** solo si se activa SMS o WhatsApp. Hoy está apagado.

Hay dos detalles que conviene que sepas. Si Claude no responde en 8 segundos, ElevenLabs sigue la llamada con su modelo por defecto, y no sé qué proveedor hay detrás de ese modelo. Además, si la configuración no especifica Claude, el agente usa gpt-4.1-mini.

Nada se procesa en Chile. **No sé si se puede fijar una región** para cada servicio, así que lo dejo como pendiente. Hoy no hay ningún DPA firmado con estos proveedores, ni un contrato de encargo nuestro. Ambos son requisitos antes de tocar datos reales. Tampoco hay aviso de grabación en el saludo ni pantallas de derechos del titular. La retención de ElevenLabs habría que configurarla; según la documentación, por defecto serían 2 años, pero no está confirmado.

Un dato de contexto: la 21.719 se postergó al 15 de octubre de 2027 por la Ley 21.855. Igual coincido en que hay que diseñar como si ya rigiera.

**SSO con Google.** Está construido con Cloudflare Access, pero solo se probó con claves propias, no con un Access real. Tampoco hay aislamiento por edificio: un ejecutivo ve todos los proyectos.

**Pentest o certificación.** No hay ninguno, ni en curso. Lo que existe son 372 pruebas automáticas, el código público, permisos verificados en el servidor, firmas en los webhooks y una traza sin datos personales. Para un proveedor crítico de su fondo eso no alcanza, y no te voy a decir otra cosa.

Mi lectura honesta es que hoy ATALAYA no cumple sus requisitos para operar con datos reales. Lo que sí podría tener sentido es una etapa previa sin datos personales: una evaluación técnica con Matías sobre la lectura de Zendesk hacia BigQuery, el modo offline y la región, que termine en una propuesta con brechas, requisitos y costos claros. Ustedes decidirían con eso en la mano.

Para no proponerte algo que choque con su política, ¿la exigencia de pentest de las AFP aplica también a un piloto sin datos reales, o solo a la operación en producción?

### Renta Viva

Con el pentest no te puedo responder de memoria. El cuestionario de las AFP habla de proveedores críticos con acceso a datos o sistemas, así que una evaluación técnica sin datos personales probablemente no lo gatille. Igual lo confirmo con Matías y Legal antes de comprometerme, porque no quiero que después aparezca como sorpresa.

Sobre la fecha de la 21.719, Legal la tiene como ya vigente, así que lo reviso con ellos. De todos modos, para nosotros el diseño no cambia.

Tu propuesta de una etapa previa sin datos personales me parece razonable, con tres condiciones:
- Matías participa desde el inicio, porque tiene poder de veto técnico.
- No se paga implementación por adelantado.
- Lo que cierra la etapa es un documento con brechas, plazos y costos, y no una promesa.

Hay otra cosa que me complica. Que ElevenLabs caiga a un modelo que ni ustedes saben cuál es, con audio de residentes, es de lo primero que Legal va a objetar. ¿Se puede desactivar ese fallback para que la llamada falle de forma controlada?

Y para poder evaluarlo, ¿qué entregarían concretamente en esa etapa y en cuánto tiempo estiman tenerlo?

### ATALAYA (oferente)

Me parecen razonables las tres condiciones. Que Matías esté desde el inicio y con veto técnico nos sirve también a nosotros. La condición de no pagar implementación por adelantado la llevo al equipo y te respondo por escrito, porque no me corresponde cerrarla en esta reunión.

**El fallback de ElevenLabs.** No sé si se puede desactivar. Lo que tengo claro es esto:

- Hoy está configurado para que, si Claude no responde en 8 segundos, la llamada siga con el modelo por defecto de ElevenLabs.
- No sé qué proveedor hay detrás de ese modelo ni si ElevenLabs permite apagar el respaldo.
- Lo de gpt-4.1-mini es distinto: es un valor por defecto de configuración y se evita fijando Claude explícitamente.

Si se puede apagar, la falla controlada se haría con un desvío «si no contesta» a una persona o a un mensaje grabado. Eso es una propuesta documentada, pero no está probada. Lo dejo como pendiente prioritario, porque si no se puede apagar, Legal tiene razón en objetarlo y eso cambia la propuesta.

**Qué entregaríamos en la etapa previa.** Propongo que el entregable sea un documento con cuatro partes:

1. **Brechas:** lo que el código no resuelve hoy para Renta Viva. Por ejemplo, la integración con Zendesk y BigQuery, el modo offline, la agrupación por equipo y lote, el aislamiento por edificio, el aviso de grabación y la aceptación simulada del técnico.
2. **Diseño propuesto para cada brecha,** revisado con Matías, con criterios de aceptación medibles.
3. **Respuesta a lo regulatorio:** región por proveedor, el fallback, la lista de subprocesadores y los DPA necesarios.
4. **Plazos y costos:** de desarrollo y de operación. Para la operación hay precios publicados de referencia, pero con sus 3.100 tickets habría que recalcularlos.

Durante la etapa, Matías podría revisar el código público y probar la demo con datos ficticios, sin acceso a sus sistemas.

**Plazo.** No tengo una estimación seria para darte ahora, y prefiero no inventarla. Me comprometo a mandarte por escrito, después de esta reunión, una propuesta de alcance y duración para que la revises con Matías.

Para cerrar, estos son mis pendientes contigo:

- respaldo financiero y continuidad;
- si se puede desactivar el fallback;
- regiones de alojamiento;
- tu condición de pago;
- alcance y plazo de la etapa previa.

¿A quién se los mando, a ti con copia a Matías?

### Renta Viva

A mí, con copia a Matías Riquelme. Los correos te los paso por este mismo canal después de la reunión.

Agrega a la propuesta los criterios de aceptación medibles para Zendesk a BigQuery y para el offline, y la fecha en que tendríamos las respuestas de región y fallback. Tenemos una ventana de decisión en el primer trimestre de 2027 y necesito llegar a ella con información concreta, no con promesas.

Un último punto: para mis técnicos, cualquier cosa que suene a vigilancia es línea roja. Nada de GPS continuo ni métricas individuales de productividad. Que quede escrito en el alcance que la pantalla de cierre es para la calidad del dato, no para controlarlos.

Gracias por la franqueza. Quedo atenta a tu propuesta por escrito.
