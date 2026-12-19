# Reunión con Inmobiliaria Tamarugal

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/tamarugal-inmobiliaria.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 8 mensajes · inicio 2026-12-19T18:45:20.429Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, muchas gracias por el espacio. Soy parte del equipo VibeSolvers y les vengo a presentar ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, diagnostica con un par de preguntas y resuelve lo básico con el manual de uso de la vivienda. Cuando hace falta, registra el caso y prepara una solicitud justificada para la constructora. La garantía del art. 18 de la LGUC, la urgencia y quién va a terreno las deciden reglas escritas, no la IA. Y todo lo que compromete a la empresa pasa por una persona de su equipo.

Desde ya les cuento que es un prototipo construido en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos en operación. Por eso, si les hace sentido, lo natural sería conversar sobre un piloto acotado.

Antes de seguir me gustaría entender cómo trabajan ustedes:
- ¿Cuántos proyectos tienen hoy en postventa?
- ¿Por qué canales les llegan los reclamos (teléfono, correo, WhatsApp, portal)?
- ¿Cómo coordinan con la constructora y sus subcontratistas?
- ¿Dónde sienten hoy que se les traba más el proceso?

### Inmobiliaria Tamarugal

Hola. Hoy tenemos 6 proyectos en curso: 3 en Antofagasta, 2 en Calama y 1 en Iquique/Alto Hospicio. Además tenemos 31 entregados que siguen generando postventa.

Los reclamos entran por un call center externo (teléfono, correo, formulario web), y por WhatsApp directo a los supervisores, que es cerca del 40%. A eso se suman los trabajadores mineros con turnos 7x7, que llaman fuera de horario o desde faena.

Donde más se traba es que el mismo reclamo queda registrado dos o tres veces y cada supervisor lo cruza a mano con un Excel. Así se pierde tiempo y nadie sabe cuántos casos hay de verdad.

Ahora te hago yo unas preguntas. Dices "atiende por voz". Si el cliente me escribe al WhatsApp del supervisor, ¿quién carga el ticket? ¿Y qué pasa en Calama cuando el supervisor está en terreno sin señal?

Además, ¿"prototipo con datos ficticios" significa que nunca lo han probado con un reclamo real?

### ATALAYA (oferente)

Bien concreto, gracias. Les respondo de frente.

**WhatsApp:** hoy ATALAYA no se conecta al WhatsApp de nadie. Si el cliente le escribe al celular del supervisor, nadie carga ese ticket automáticamente. Lo que existe es:
- un chat web con aspecto de WhatsApp, donde el cliente escribe y manda fotos y la foto se revisa con IA para que una persona la valide;
- un adaptador para recibir WhatsApp y SMS reales por Twilio, que mete el mensaje en el chat del caso si el teléfono coincide con un reclamo, o lo deja como tarea de un ejecutivo si no coincide.

Ese adaptador está apagado y nunca se probó contra una cuenta real. Además exigiría un número de empresa verificado en Meta, no los celulares personales de los supervisores. Mover ese 40 % a un canal único sería parte del piloto, no algo que ya funcione.

**Calama sin señal:** el agente atiende al propietario sin depender del supervisor, así que el caso queda registrado aunque él esté en terreno. Cuando recupere señal, lo ve en la agenda. Pero todas las pantallas son web y necesitan conexión, y no conozco un modo sin conexión. Si el técnico debe confirmar o cerrar la visita desde faena, eso hay que resolverlo. Para los mineros 7x7 el agente atiende a cualquier hora, aunque hoy solo desde el navegador: la conexión con un número telefónico real todavía no está probada.

**Reclamos duplicados:** ATALAYA vincula reportes del mismo incidente en una sola solicitud a la constructora, y un reintento no duplica folios. Eso sirve si los reclamos entran por ATALAYA. Con su call center externo no hay integración, así que en esos casos seguiría el cruce manual.

**Reclamos reales:** correcto, nunca lo hemos probado con un reclamo real. Por eso proponemos partir en modo observación: el agente atiende y registra, pero no sale nada hacia afuera sin que su equipo lo revise.

Para pensar el piloto me ayudaría saber:
- ¿El call center registra los casos en algún sistema o planilla que puedan exportar?
- ¿Los WhatsApp de los supervisores son números personales o corporativos?
- ¿Qué volumen mensual de reclamos manejan, más o menos?

### Inmobiliaria Tamarugal

Se agradece que no nos vendan humo. Ya nos quemamos con un portal en 2022 que nadie usó, así que lo que me cuenta de WhatsApp y de Calama pesa mucho.

Sus preguntas:
- **Call center:** usa un Zendesk que administra Contacta Sur. Nosotros no tenemos acceso de escritura y no tengo claro si podemos exportar los datos. Lo que sí recibimos es un reporte mensual y un correo por caso al supervisor.
- **WhatsApp:** son números personales, los clientes los guardan desde el día de la entrega. Pasarlos a un número de empresa sería un tema de gestión del cambio, no solo técnico.
- **Volumen:** el Zendesk marcó unos 1.240 casos "cerrados" en el último semestre, pero con duplicados y con cierres por "derivado a terreno". Los casos reales son bastante menos y no sabría darle la cifra exacta.

Dos dudas: si el supervisor sigue en terreno sin señal, ¿el piloto le resuelve algo o le suma una pantalla más? Y los datos de los mineros (RUT, turnos, faena) son confidenciales, ¿dónde quedan alojados y se pueden exportar completos si nos vamos?

### ATALAYA (oferente)

Lo del portal de 2022 me sirve para no repetir ese error, así que respondo pensando en eso.

**El supervisor en terreno:** si el piloto se diseña mal, le suma una pantalla. ATALAYA no le sirve en faena porque todo es web y necesita conexión. Lo que sí puede quitarle es trabajo que hoy hace a mano:
- el agente atiende al propietario sin pasar por su celular y registra el caso con los datos que el cliente confirmó en voz alta;
- los reportes del mismo incidente quedan en una sola solicitud.

Su rol en el piloto sería revisar la lista de casos cuando tenga señal, idealmente reemplazando el cruce con el Excel y no sumándose a él. Si al final de la observación sus supervisores no sienten ese ahorro, el piloto no está funcionando y conviene saberlo antes de escalar.

**Datos de los mineros:**
- ATALAYA no pide RUT, turno ni faena. El reclamo guarda nombre, teléfono, proyecto, unidad y el problema, y la traza no guarda datos personales.
- Si el cliente menciona su turno o su faena durante la llamada, eso queda en el audio y la transcripción en ElevenLabs. La retención se configura en esa cuenta.
- Casos, agenda y chat quedan en Cloudflare, en una instalación propia de ustedes, y la cuenta puede estar a nombre de la inmobiliaria.
- Todo se procesa fuera de Chile (Cloudflare, ElevenLabs y Anthropic), así que antes de usar datos reales hacen falta los contratos de encargo con cada proveedor.
- Antes de operar también hay que agregar el aviso de grabación al inicio de la llamada, que hoy no está.

**Exportar si se van:** su jefatura puede descargar un respaldo completo en JSON de lo que guarda ATALAYA. Con las cuentas a nombre de ustedes, el audio queda en su propia cuenta de ElevenLabs. No sé en detalle cómo se exporta masivamente desde ElevenLabs; lo dejo como pendiente para responderles después de la reunión.

Para aterrizar el piloto necesito tres datos:
- **Numeración de las unidades.** En los 31 entregados, ¿hay casas o unidades con letras, como «B-3»? Hoy el sistema solo acepta números de 2 a 5 dígitos, y eso define qué proyecto conviene elegir.
- **Llamadas fuera de horario.** ¿Contacta Sur podría derivar las llamadas fuera de horario a otro número? Ahí está el dolor de los 7x7, aunque la conexión telefónica real todavía hay que probarla.
- **Proyecto para partir.** ¿Cuál les genera hoy más carga de WhatsApp y de duplicados?

### Inmobiliaria Tamarugal

Gracias por la franqueza, aunque con lo del audio fuera de Chile y sin contratos de encargo todavía, mi directorio y las mineras van a hacer preguntas. Mis respuestas:

- **Numeración:** no lo tengo de memoria. En los departamentos casi seguro son números, pero en las casas pareadas de Calama puede haber letras o lotes. Lo reviso con Camila y se lo confirmo.
- **Fuera de horario:** Contacta Sur no nos va a regalar nada, porque somos su cliente y esto los reemplaza. Tendría que preguntarles si pueden desviar el 600 en la noche, y no sé si querrán. Nuestro contrato sigue vigente un tiempo más, así que no quiero pelear con ellos antes de tener algo probado.
- **Proyecto:** Mirador Coloso tiene más duplicados (61 tickets por 22 departamentos), pero está con reclamo en el SERNAC. No pondría un prototipo sin clientes reales ahí. Me inclino por un proyecto de Calama con convenio minero, en modo observación, porque ahí duele lo de los turnos. Pero sin señal en terreno y sin telefonía real probada, me preocupa que quede en una demo.

Antes de ir más lejos, necesito saber tres cosas:

1. ¿Cuánto cuesta al año operar esto, con ElevenLabs, Cloudflare y Anthropic incluidos? Mi tope es lo que hoy pagamos al call center.
2. ¿Quién les da soporte y capacitación en Antofagasta o Calama? Sin TI propia, no puedo depender de un equipo que atienda solo por videollamada.
3. ¿Cómo muestra ATALAYA los plazos de la constructora y las garantías de los subcontratistas? Hoy esa información se nos pierde en correos.

### ATALAYA (oferente)

Las tres son razonables antes de seguir. Respondo con lo que sé y marco lo que no sé.

**1. Costo de operación**
Tengo una estimación con precios publicados, en dólares y sin IVA, para una inmobiliaria mediana (300 llamadas de 4 minutos, 600 SMS y 400 WhatsApp al mes):
- unos **US$203 al mes**, en un rango de 180 a 250, es decir, **unos US$2.400 al año** (2.200 a 3.000);
- lo que más pesa es ElevenLabs (US$99 al mes en el plan Pro, con unos 1.238 minutos) y los SMS (unos US$48);
- Cloudflare son US$5 al mes, y Access es gratis hasta 50 usuarios.

Tres advertencias:
- El costo del modelo por minuto no tiene tarifa oficial confirmada (rango de US$6 a 54 al mes en ese escenario). Se mediría caso a caso desde el primer día.
- En observación no sale ningún SMS ni WhatsApp, así que un piloto en un solo proyecto de Calama costaría bastante menos que esa cifra.
- Eso es solo infraestructura. El precio del servicio de ATALAYA no está definido y no lo puedo dar hoy. La propuesta es un piloto y después una suscripción mensual.

No conozco lo que pagan a Contacta Sur, así que no puedo asegurar que quede bajo su tope. Eso habría que compararlo con la propuesta formal.

**2. Soporte y capacitación en el norte**
El soporte documentado tiene tres niveles:
- su jefatura de postventa: pausas, reglas e importación de planillas, sin TI;
- nosotros: configuración, número, accesos y recuperación;
- los proveedores de infraestructura.

La recomendación es respuesta en horario hábil y un contacto de emergencia si se cae el agente. No sé si el equipo puede comprometer presencia en Antofagasta o Calama, ni tengo un plan de capacitación presencial definido. No se lo voy a prometer aquí. Lo dejo como pendiente para responderles por escrito. Si la respuesta es «solo remoto», prefiero que lo sepan antes de decidir, por lo que les pasó en 2022.

**3. Plazos de constructora y garantías de subcontratistas**
- **Garantía por caso:** cada caso muestra en texto el cálculo del art. 18. Por ejemplo: «5 años desde la recepción definitiva 2023-03-10 → vigente hasta 2028-03-10».
- **Quién va a terreno:** se decide con la planilla de subcontratos, que trae proyecto, partida, empresa y fecha de término del contrato. Si el contrato del subcontratista venció, el caso pasa a la constructora aunque la garantía legal siga vigente.
- **Plazos de la constructora:** las solicitudes van a una bandeja propia, no a correos, donde aceptan, piden antecedentes o declinan con motivo. Si no responden en 24 horas, sale una alerta interna a su ejecutivo. Cada paso queda con hora en la traza del caso.
- **Indicadores:** el panel muestra visitas devueltas, aceptación al primer envío y pendientes vencidos.

Límites que deben conocer:
- hoy no hay aviso por correo a la constructora; tiene que entrar a mirar su bandeja;
- no hay separación entre constructoras distintas;
- las 11 partidas de garantía están fijas en el código;
- la vista de retenciones a subcontratistas existe, pero los contratos reales no se pueden cargar todavía y el panel mezcla historial ficticio. Eso hay que resolverlo antes de que les sirva de verdad.

Sobre su directorio y las mineras: tienen razón en preguntar. Los contratos de encargo, el aviso de grabación y la política de retención irían como condiciones previas en la propuesta del piloto, no como algo posterior.

Mi sugerencia de siguiente paso: cuando Camila confirme la numeración de Calama, les envío una propuesta de piloto en observación para ese proyecto. Incluiría los pendientes de soporte y exportación desde ElevenLabs, los ajustes que el código necesita antes de operar y una forma de probar la entrada fuera de horario sin depender de Contacta Sur. ¿Les parece?

### Inmobiliaria Tamarugal

Me parece bien que me lo digan así. Mándenme la propuesta, pero con condiciones: piloto de Calama en modo observación, sin pagos grandes por adelantado y con salida clara si a los 60 o 90 días los supervisores no sienten el ahorro. Además, la respuesta por escrito sobre soporte presencial en el norte y sobre la exportación de ElevenLabs, con los contratos de encargo y el aviso de grabación como requisitos previos, no como promesa.

Los US$2.400 al año de infraestructura no me asustan, pero lo que importa es el precio del servicio. Ahí quiero ver cifras, no un "después lo definimos".

Tengo plazos. La minera de Calama nos pidió un plan de mejora antes de febrero y el directorio quiere algo medible en marzo. Si la propuesta llega pronto, con fechas realistas de qué estaría funcionando y cuándo, la puedo mover. Si llega con tres meses de levantamiento, no.

Camila les confirma la numeración de Calama esta semana. Gracias por no maquillar nada.
