# Reunión con Inmobiliaria Las Tranqueras S.A.

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/las-tranqueras.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 8 mensajes · inicio 2026-12-19T18:48:05.090Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el tiempo. Soy parte del equipo VibeSolvers. Construimos ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, resuelve lo básico con el manual de uso de la vivienda, registra el caso y, con reglas y no con IA, calcula la garantía del art. 18 de la LGUC, la urgencia y quién va a terreno. Además arma la solicitud para la constructora y coordina la visita. Todo lo que compromete a la empresa lo aprueba una persona.

Para ser claros desde el inicio: es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos reales. Por eso nos interesa conversar con inmobiliarias como Las Tranqueras, para ver si tiene sentido partir con un piloto acotado.

Antes de mostrarles más, me gustaría entender cómo trabajan ustedes:
- ¿Con quién tengo el gusto y qué rol tiene en la postventa?
- ¿Cuántos proyectos tienen hoy en período de garantía, y son edificios, casas o ambos?
- ¿Cómo les llegan los reclamos de los propietarios: teléfono, correo, WhatsApp, un portal?
- ¿Dónde sienten hoy el mayor cuello de botella: en atender, en diagnosticar o en coordinar con la constructora y los subcontratistas?

### Inmobiliaria Las Tranqueras S.A.

Hola, soy Carolina Etchepare, subgerenta de Postventa de Las Tranqueras. Con mi equipo de unas 30 personas en Santiago atendemos a propietarios de todo el país.

Tenemos 41 proyectos en curso y más de 190 entregados. El número exacto en garantía lo tendría que sacar de SAP, pero la mayoría son edificios y hay algunos condominios de casas, sobre todo en segunda vivienda.

Los reclamos llegan por formulario web, correo, call center externo (Atento), visitas a salas de venta y un piloto de WhatsApp solo en Biobío. Todo termina transcrito a mano en SAP.

El cuello de botella más grave está en diagnosticar y coordinar, más que en atender. Cuando 60 vecinos reclaman la misma filtración, hoy entran como 60 casos sueltos y nadie ve que es una falla del edificio. Después, entre coordinar con los inspectores y los subcontratistas, se nos van los plazos.

Dos preguntas antes de que muestren más:
1. ¿Cómo se conecta ATALAYA con SAP S/4HANA? ¿Es bidireccional o hay que pasar archivos?
2. Dicen que no usa IA para calcular la garantía y la urgencia. ¿Cómo detecta entonces una falla sistémica entre casos de un mismo edificio?

### ATALAYA (oferente)

Gracias, Carolina. Voy directo a sus dos preguntas.

**1. SAP S/4HANA.** Hoy no hay integración con SAP ni con ningún ERP, ni bidireccional ni de una vía. Lo que existe es importación por CSV: ustedes exportan desde SAP proyectos, equipo, subcontratos y unidades, y los cargan en una pantalla que valida fila por fila. De vuelta, ATALAYA genera un reporte CSV de casos sin nombres ni teléfonos, pero no escribe en SAP. Si siguen usando SAP como sistema oficial, alguien tendría que traspasar los casos. Una sincronización automática con SAP es una propuesta que habría que diseñar con su equipo de TI, no algo construido.

**2. Fallas sistémicas sin IA.** Hay dos mecanismos, ambos por reglas:
- **Incidente de edificio:** cuando alguien reporta agua activa, se abre un incidente. Si otro vecino conectado por la misma montante o instalación reporta después, su caso se vincula a ese incidente, con una sola solicitud a la constructora. Para eso usa una tabla de conexiones validada (qué departamentos comparten montante), que ustedes cargan. El número de departamento por sí solo no basta. Sin esa tabla, no vincula ni contacta a nadie y pide a la administración que delimite el alcance.
- **Focos:** sobre el historial cuenta, por ejemplo, 4 o más casos del mismo rubro en 45 días en hasta 5 pisos seguidos. Si comparten la vertical, apunta al shaft. Los umbrales son parámetros que se ajustan.

La IA solo extrae del relato la partida y las señales de riesgo. El conteo y la vinculación son reglas.

Para su caso hay tres límites importantes. Primero, ATALAYA solo ve los casos que entran por él; hoy no hay forma de cargar el historial de SAP ni los reclamos que llegan por el formulario, por Atento o por las salas de venta. Segundo, la detección de focos está probada con datos ficticios, no con casos reales, y el panel todavía mezcla un historial de demostración que habría que sacar antes de operar. Tercero, el importador exige unidades numéricas, así que una casa tipo «B-3» no pasaría; para partir, conviene un edificio.

Para pensar un piloto: ¿tienen algún edificio reciente con reclamos de filtración recurrentes? ¿Cuentan con los planos de montantes para armar esa tabla de conexiones? ¿Y qué rol cumple hoy Atento: solo recibe y transcribe, o también diagnostica?

### Inmobiliaria Las Tranqueras S.A.

Carolina: Te soy franca. Para nosotros "planillas como mecanismo de integración" es una línea roja. Hoy ya transcribimos unos 900 casos al mes de Atento a SAP, y si ATALAYA suma otro traspaso manual, hacemos más grande el problema que queremos resolver. Entiendo que es un prototipo, pero necesito saber si ven la integración con SAP como algo factible o como un "ya veremos".

Sobre sus preguntas: Mirador Collao, en Concepción, es el caso que nos duele. Son 186 departamentos DS 19, y entre marzo y junio entraron 64 reclamos de filtración como casos sueltos. Los planos de montantes existen, pero los tiene CTI, nuestra constructora relacionada, y eso no es trivial de conseguir.

Atento solo recibe y registra en su propio sistema, con errores de tipificación. Quien diagnostica es el ejecutivo nuestro, o el coordinador técnico después.

Dos cosas más antes de seguir:
1. Mencionaron atención por voz. ¿Dónde se aloja, con qué proveedor de voz e IA, y en qué región quedan los datos? ¿Tienen ISO 27001 o SOC 2?
2. ¿Qué hay para el inspector en terreno? Si no tiene una app que funcione sin conexión, el problema de 2018 se repite: los inspectores no la usaron.

### ATALAYA (oferente)

Gracias por la franqueza, Carolina. Respondo en el mismo tono.

**SAP.** Para ustedes, la integración con SAP es condición de entrada, y lo entiendo: sumar otro traspaso manual sobre los 900 casos de Atento no tiene sentido. Hoy no existe ninguna conexión con SAP. Lo único documentado es una propuesta de sincronización automática diaria de datos maestros hacia ATALAYA, vía API, Google Sheets o un archivo en un bucket, y tampoco está construida. La vuelta, que los casos de ATALAYA se escriban en SAP, ni siquiera está diseñada. No conozco las interfaces de su S/4HANA, así que no puedo decirles con fundamento si es fácil ni cuánto toma. Tampoco voy a prometer un plazo que no puedo respaldar. Si su línea roja exige integración antes de cualquier piloto, hoy no la cumplimos. Lo que sí podemos hacer es levantar el alcance con su equipo de TI y presentarlo como parte de la propuesta: qué se escribe en SAP, cuándo y con qué datos.

**Infraestructura y datos.**
- **Dónde corre:** ATALAYA corre en Cloudflare Workers, con una instalación propia por inmobiliaria que puede quedar a nombre de ustedes.
- **Proveedores de IA y voz:** la voz es de ElevenLabs, que guarda el audio y la transcripción con la retención que se configure en la cuenta. El agente piensa con Claude Sonnet 5.5, de Anthropic, que también revisa las fotos.
- **Región:** todo se procesa fuera de Chile. No sé en qué región exacta queda cada dato; lo averiguo y les respondo.
- **Certificaciones:** VibeSolvers no tiene ISO 27001 ni SOC 2. Tampoco sé qué certificaciones tiene cada proveedor; lo dejo como pendiente para después de la reunión.
- **Requisitos antes de usar datos reales:** contratos de encargo (DPA) con cada proveedor, una política de conservación y agregar el aviso de grabación al primer mensaje, que hoy no está.

**Inspector en terreno.** No hay app móvil y nada funciona sin conexión. El técnico usa páginas web: la orden de trabajo, que se puede imprimir o descargar antes de salir; un chat para mandar fotos con un enlace firmado; y la pantalla de cierre, donde confirma o corrige lo que dijo el agente. Todo eso requiere señal. Una app sin conexión sería un desarrollo nuevo. Si en 2018 el problema fue ese, no les diría que esto lo resuelve.

**Mirador Collao.** Es exactamente el caso para el que está pensado el incidente de edificio: un solo incidente con una sola solicitud a la constructora, en vez de 64 casos sueltos. Pero sin la tabla de montantes de CTI no vincula los casos de los vecinos entre sí. Además, solo vería los reclamos que entren por ATALAYA.

Tres preguntas para ver si hay camino:
1. ¿Su equipo de TI tiene hoy alguna interfaz habilitada para que un sistema externo cree o lea avisos en S/4HANA?
2. ¿Aceptarían una fase de observación en Collao si el alcance de la integración queda acordado por escrito?
3. ¿Quién en CTI podría liberar los planos de montantes?

### Inmobiliaria Las Tranqueras S.A.

Gracias por no maquillar nada, eso suma. Pero con lo que me dices hoy hay tres requisitos nuestros sin cumplir: integración con SAP, datos en región sudamericana y ISO 27001 o SOC 2. Con voz de propietarios procesada fuera de Chile, además, la Ley 21.719 nos obliga a mirar muy bien la transferencia internacional. Eso no lo resuelve una fase de observación.

Tus preguntas:
1. No sé si tenemos una interfaz habilitada para sistemas externos en el S/4HANA. Lo tiene que responder Rodrigo (TI) con Accenture, que da el soporte. Hay que sumar que migramos a RISE en 2027, así que cualquier diseño de integración debería considerarlo.
2. No puedo aceptar una fase en Collao por mi cuenta. Cualquier cosa con datos reales pasa por el CISO y Compras, y Collao además está en mediación SERNAC, así que es un caso muy sensible. Si hay algo, sería formal y con datos ficticios o anonimizados.
3. Los planos son de CTI y eso lo maneja su gerencia. No es un correo que yo mande sin preparar el terreno.

Una duda que me importa mucho: Lomas de Pucón. Un sábado a las 15:00 nadie contestó. ¿Qué hace ATALAYA con una emergencia fuera de horario? ¿Quién recibe la alerta y cómo se asegura de que alguien la tome?

### ATALAYA (oferente)

Entendido, Carolina. Esos tres requisitos hoy no los cumplimos: no hay integración con SAP, el procesamiento es fuera de Chile y VibeSolvers no tiene ISO 27001 ni SOC 2. Una fase de observación no resuelve ninguno. Tienen razón en mirar la transferencia internacional con cuidado: aunque hoy rige la Ley 19.628 y la 21.719 entra en vigor en octubre de 2027, conviene diseñar desde ya como lo pide la nueva ley. Y con Collao en mediación SERNAC, también descartaría usar datos reales de ese edificio.

**Lomas de Pucón: una emergencia un sábado a las 15:00**

Hay que separar lo que funciona de lo que falta.

**Lo que sí funciona:**
- El agente atiende a cualquier hora, sin horario hábil. Reconoce las señales de riesgo (gas, agua corriendo, riesgo eléctrico, sin agua) y sube la urgencia a alta.
- Si es agua activa, abre un incidente.
- Una emergencia nunca queda bloqueada por los topes de la conversación.
- Si la persona está en riesgo, le da el 131, el 132 o el 133 y le ofrece hablar con una persona.
- Si la llamada se corta con una emergencia abierta, queda una tarea urgente.

**La alerta con acuse de recibo:**
- Existe solo para gas, en la demo: alerta a la guardia por SMS y a la administración por correo. Si nadie acusa recibo en 5 minutos, alerta al respaldo.
- Hay una planilla de turnos de guardia y otra de responsables por edificio, para saber a quién avisar en cada momento.

**Lo que hoy no garantiza que alguien la tome:**
- Los SMS y correos reales están apagados. Twilio nunca se probó con una cuenta real y no hay proveedor de correo. La alerta quedaría en una cola manual, que alguien tiene que estar mirando.
- El protocolo de gas no se puede cargar con datos reales. Fuera de la demo, el caso escala a una persona y el agente no dice que avisó a nadie.
- La agenda de los sábados tiene bloques solo a las 9 y a las 11. A las 15:00 no ofrecería una visita ese mismo día.
- Si Lomas de Pucón tiene unidades con letras, como «Casa B-3», hoy no pasaría la importación.

En resumen: el sábado a las 15:00 alguien contestaría, registraría el caso y daría instrucciones seguras. Pero para que una persona de guardia reciba la alerta y la acuse, hay que activar la mensajería y cargar los protocolos. Hoy no se lo puedo asegurar.

**Propuesta de siguiente paso, con datos ficticios**

Les propongo algo formal, sin datos reales, que no pide nada a CTI ni al CISO todavía:

1. Les envío por escrito los pendientes de hoy: la región de procesamiento y las certificaciones de ElevenLabs, Anthropic y Cloudflare, y qué contratos de encargo (DPA) firma cada uno. Con eso pueden evaluar si existe una alternativa con datos en Sudamérica o si queda descartado.
2. Hacemos una demo con un edificio ficticio que imite a Collao y una emergencia de sábado, para usted y, si le parece, para Rodrigo y el CISO.
3. Tenemos una conversación técnica con Rodrigo y Accenture para dimensionar la integración con SAP, considerando la migración a RISE. Con eso decidimos juntos si es factible o no, sin «ya veremos».

¿Le hace sentido partir por el punto 1 y que, según lo que encontremos, evalúen si seguimos?

### Inmobiliaria Las Tranqueras S.A.

Sí, parto por el punto 1, pero con una corrección: la Ley 21.719 entra en vigencia en diciembre de 2026, o sea ahora. Ya nombramos Delegado de Protección de Datos, así que la transferencia internacional de voz de propietarios no es una discusión futura para nosotros. Incluyan en lo escrito la región de procesamiento, las certificaciones y los DPA de ElevenLabs, Anthropic y Cloudflare, y si hay una alternativa con datos en Sudamérica. También necesito saber cuánto tiempo retiene ElevenLabs el audio.

Sobre los otros puntos:
- **Demo:** acepto una con datos ficticios, primero conmigo y con Rodrigo. El CISO entra después, si lo anterior no nos descarta. Usen un edificio tipo Collao y la emergencia del sábado, y muestren qué pasa a las 15:00 sin la mensajería real.
- **SAP:** la conversación técnica la coordino con Rodrigo, que decide si se suma Accenture. No les aseguro que la integración sea viable, y sin ella no podemos avanzar.
- **Proceso:** cualquier compra pasa por RFI y licitación formal en Ariba, con evaluación de seguridad. Si esto sigue, tendrán que participar en ese proceso y presentar estados financieros auditados. No hay atajos, ni con un piloto.

Quedo atenta a lo que me envíen.
