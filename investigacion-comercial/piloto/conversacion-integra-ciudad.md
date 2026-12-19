# Reunión con Grupo Integra Ciudad

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/integra-ciudad.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 8 mensajes · inicio 2026-12-19T18:39:50.903Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el tiempo. Les escribo del equipo VibeSolvers. Desarrollamos ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, diagnostica con pocas preguntas y explica lo básico con el manual de uso de la vivienda. También registra el caso y arma una solicitud justificada para la constructora. La idea de fondo es simple: la IA conversa, la garantía y la urgencia las deciden reglas, y lo que compromete a la empresa lo aprueba una persona de su equipo.

Desde el inicio les cuento algo importante. ATALAYA es un prototipo que construimos esta semana en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos en operación. Por eso, más que hacerles una presentación larga, me gustaría entender primero cómo trabajan ustedes.

Para partir, ¿me cuentan con quién tengo el gusto y qué rol tiene en Grupo Integra Ciudad? Y a grandes rasgos, ¿cómo funciona hoy su postventa? Me interesa saber cuántos proyectos tienen en garantía, por qué canal les llegan los reclamos y dónde sienten que se les traba más el proceso.

### Grupo Integra Ciudad

Hola, soy Carolina Vergara, gerenta de postventa de Integra. Gracias por avisar de entrada que es un prototipo, se agradece.

Hoy tenemos 9 proyectos en curso (6 en la RM, 3 en Valparaíso) y 31 entregados. Entregamos entre 1.100 y 1.400 unidades al año, casi todas integración social DS 19. Los reclamos nos llegan por formulario web (conectado a Planok), WhatsApp (un número por zona, atendido de 9 a 18), teléfono, correo y los administradores de los edificios, que mandan fotos sueltas. Cerca del 40% llega por WhatsApp y se pasa a mano a Planok.

Lo que más se nos traba:
- **Subcontratistas:** cierran por correo con un "reparado" sin evidencia, y después el problema vuelve.
- **Áreas comunes:** no tienen unidad asociada, así que se quedan fuera del sistema.
- **Reportes al SERVIU:** los armamos en planillas, a mano.

Además, ya usamos Planok y no pienso reemplazarlo. Mi duda principal es cómo se conecta ATALAYA con él, porque no quiero que mi gente ingrese todo dos veces. ¿Qué tienen hoy funcionando en ese sentido, y qué es solo idea?

### ATALAYA (oferente)

Gracias, Carolina. Sobre Planok, hoy **no existe ninguna integración**. ATALAYA no lee ni escribe en Planok ni en ningún otro sistema de postventa.

**Lo que funciona hoy:**
- **Entrada por planillas CSV.** ATALAYA carga proyectos, equipo, subcontratos y unidades, con validación fila por fila. Eso es el catálogo, no los casos.
- **Salida de un reporte CSV.** Se abre bien en Excel con configuración chilena y no incluye nombres ni teléfonos. No está en el formato de importación de Planok ni de nadie.

**Lo que es solo idea:** una sincronización automática diaria (por API, Google Sheets o archivo). No está construida. Además, no sé qué ofrece Planok para integraciones, si API o importación masiva. Eso lo tendríamos que ver con ustedes o con ellos.

Si partiéramos mañana tal como está, su equipo tendría que pasar los casos a Planok a mano. Es justo lo que no quieren. No se lo voy a disfrazar: la conexión con Planok sería un desarrollo que habría que acordar antes del piloto.

Sobre los otros tres puntos, separo lo que existe de lo que no:
- **Cierres sin evidencia:** está construido. Quien va a la visita confirma o corrige en una pantalla de cierre la partida, la causa real y si quedó resuelto. Si no quedó resuelto, el caso se reabre, y cada corrección queda auditada. El técnico puede mandar fotos del informe por el chat del caso. Hoy, sin embargo, no es obligatorio adjuntarlas para cerrar; eso sería un ajuste.
- **Áreas comunes:** el sistema reconoce cuando una falla está en una instalación común (pasillo, shaft, fachada) y la deriva a la administración. Lo que no sé confirmarle es si un caso puede quedar registrado sin una unidad asociada. Lo reviso y le respondo.
- **Reportes al SERVIU:** no están construidos.

Dos preguntas para dimensionar esto:
1. ¿Su Planok tiene alguna forma de cargar requerimientos de forma masiva o por API, o hoy todo entra por el formulario y a mano?
2. Esos reportes al SERVIU, ¿tienen un formato fijo que les pidan, o los arman ustedes con los datos que tienen?

### Grupo Integra Ciudad

Sobre Planok, lo que sé es que está integrado al ERP desde 2018 y que ahí se registran solicitudes, visitas y órdenes de trabajo. Si tiene carga masiva o API, no te lo puedo asegurar. Eso lo ve Ignacio Rebolledo, nuestro jefe de TI, y tiene derecho a veto técnico, así que cualquier conexión pasa por él. Aviso desde ya que no tenemos desarrolladores, y no vamos a aceptar nada a medida que dependa de TI interno.

Sobre el SERVIU, el formato no es fijo. Para Parque Los Aromos pidieron el detalle de observaciones de las 187 viviendas con subsidio, separado por partida y con fechas de cierre. Planok no distingue subsidiadas de ventas libres, y por eso mi analista cruzó dos exportaciones con la nómina de beneficiarios a mano. Nos tomó 9 días y salió con 14 errores de fecha.

Mi pregunta es esta: ¿ATALAYA podría marcar la condición de subsidio por unidad en el catálogo y sacar ese cruce por partida con fechas? Hoy eso es lo que más me duele.

Y sobre los cierres, que la foto sea obligatoria no es un ajuste menor para mí. Es justo lo que necesito para discutir con un subcontratista que dice "reparado".

### ATALAYA (oferente)

Carolina, le respondo por partes.

**Subsidio por unidad y reporte por partida.** Hoy no existe. La planilla de unidades de ATALAYA tiene proyecto, torre, número de unidad y fecha de inscripción, pero no tiene un campo de subsidio. Tampoco hay un reporte que cruce condición, partida y fecha de cierre.

Lo que sí existe es la base que ese reporte necesitaría:
- cada caso queda con su partida, una de 11 alineadas con el art. 18 de la LGUC;
- el cierre registra quién lo hizo y cuándo, y si el técnico corrigió la partida;
- ya hay una exportación a Excel sin nombres ni teléfonos.

Agregar una columna de subsidio a la planilla de unidades y un reporte filtrado por esa columna, con partida y fechas, es un desarrollo acotado. Es una propuesta, no algo hecho, y no le doy plazo hasta revisarlo bien.

El límite importante es este: ese reporte solo cubriría los casos que pasen por ATALAYA. Lo histórico de Parque Los Aromos y lo que entre por el formulario web a Planok quedarían fuera mientras no exista una conexión. Para un reporte al SERVIU completo, la conexión con Planok es condición, no un detalle. Hay un segundo punto que debo corregir antes de cualquier uso real: hoy el panel mezcla un historial ficticio de demostración con los casos reales, y un reporte oficial no puede salir así.

**Foto obligatoria al cerrar.** Entiendo que para usted es central. Hoy no está construida. El técnico puede mandar fotos por el chat del caso, pero el sistema le deja cerrar sin ellas. Además, cuando hay una foto, un modelo de visión la revisa y la marca como «validada», «dudosa» o «no corresponde». Esa marca es un antecedente para su equipo: no aprueba ni rechaza nada por sí sola. Exigir la foto antes de cerrar entraría en el alcance del piloto como desarrollo nuestro.

**Sobre Ignacio y TI interno.** Tomo la condición: cualquier desarrollo lo haríamos nosotros, sin depender de su equipo. Le propongo una conversación corta con él para dos cosas. Primero, ver qué permite Planok, sea carga masiva, API o exportaciones programadas. Segundo, revisar de entrada lo que a TI le va a importar: los datos se procesan fuera de Chile (Cloudflare, ElevenLabs, Anthropic) y hoy no hay telefonía real conectada.

Tres preguntas para armar una propuesta realista:
1. ¿Cómo numeran las unidades en sus proyectos DS 19? Hoy el sistema solo acepta números de 2 a 5 dígitos, así que si hay casas con letras («B-3») habría que adaptarlo.
2. ¿La nómina de beneficiarios la tienen por proyecto en una planilla que se pueda cruzar por unidad?
3. Para un eventual piloto, ¿pensaría en un edificio con reportes al SERVIU vigentes, como Parque Los Aromos, o en uno más simple para partir?

### Grupo Integra Ciudad

Gracias por no maquillar nada, eso ayuda. Voy por tus preguntas:

1. **Numeración:** en los edificios es el clásico 101, 1204, etc. En las casas pareadas hay proyectos con "Lote 12" o con letra y número. Lo confirmo con los inspectores, pero asume que sí hay casos con letras.
2. **Nómina:** la tenemos por proyecto en Excel y se puede cruzar por unidad. Eso sí, no quiero RUT ni datos de familias dentro de ATALAYA, solo una marca de subsidio por unidad.
3. **Piloto:** no partiría con Los Aromos, que es un reclamo con el SERVIU y no es momento de experimentar. Elegiría un proyecto más simple. Además, desde febrero hasta fines de marzo estamos en pleno ciclo de entregas y no puedo cargar a los inspectores con esto.

Quiero saber tres cosas más:
- Las áreas comunes, que me dijiste que revisabas. Es de lo que más me duele, porque lo del administrador mandando fotos un viernes en la tarde no tiene unidad asociada.
- Cómo piensan cobrar. Si sumo subcontratistas y la constructora como usuarios y el precio sube por usuario, se cae.
- Qué perfiles de acceso existen hoy, porque la constructora y los subcontratistas no deberían ver todo.

Lo de los datos fuera de Chile lo tiene que ver Ignacio. Sin contrato con cláusula de tratamiento de datos y SLA, no avanzamos. Pero primero responde lo de áreas comunes.

### ATALAYA (oferente)

Carolina, parto por áreas comunes. Lo revisé y la respuesta es que **hoy ATALAYA no cubre bien su caso**.

- **Lo que existe:** cuando alguien reporta una falla en un pasillo, shaft, fachada o azotea, las reglas la derivan a la administración del edificio en vez de a la constructora. Los incidentes de edificio se ordenan por proyecto, torre e instalación. Por ejemplo, una filtración en una montante agrupa a todos los departamentos afectados en un solo caso y una sola solicitud.
- **Lo que no existe:** registrar un reclamo sin unidad. El registro pide proyecto y unidad, y los valida contra el catálogo. Tampoco hay un canal para que el administrador reporte con fotos. El agente de voz está pensado para residentes y propietarios. Si un mensaje entrante no calza con un reclamo, queda como tarea para un ejecutivo, sin crear caso. Además, esa entrada por mensajería nunca se ha probado con una cuenta real.

Un parche posible sería crear «unidades» ficticias por área común, como 9001 para la Torre A. No se lo recomiendo: ensucia los datos y no reconoce al administrador como quien reporta. Lo que propondría es un desarrollo con dos piezas. La primera es que un caso pueda quedar asociado a un área común del proyecto en vez de a una unidad. La segunda es que el administrador tenga su propio acceso para reportar con fotos. Hoy es una propuesta, no algo construido.

**Cobro:** no hay precio definido y no lo voy a negociar por aquí. La propuesta publicada es un piloto y luego una suscripción mensual **por inmobiliaria**, no por usuario. En infraestructura hay un costo por usuario que conviene que conozca. Cloudflare Access, que gestiona el inicio de sesión, es gratis hasta 50 usuarios y después cuesta US$7 por usuario al mes. Los subcontratistas no ocupan esos cupos, porque entran con enlaces firmados que vencen a los 30 días y abren solo su orden o su conversación.

**Perfiles:** hoy existen jefatura, ejecutivo, constructora, técnico y administración, y cada rol ve solo sus pantallas. Por ejemplo, la constructora ve su bandeja de solicitudes y el manual. Tengo tres límites que decirle:
- todas las cuentas con rol constructora ven **todas** las solicitudes, sin separar una constructora de otra;
- los ejecutivos ven todos los proyectos;
- el acceso por rol está probado en nuestras pruebas, pero no con una instalación real de Cloudflare Access.

Con varias constructoras, la separación entre ellas tendría que estar resuelta antes del piloto.

Tomo nota de las unidades con letras y «Lote 12», que también habría que adaptar, y de que solo quiere una marca de subsidio, sin RUT ni datos de familias. Sobre el contrato y el SLA con Ignacio, hoy no tenemos un SLA definido que pueda ofrecerle. Eso se acordaría en la propuesta.

Dado que febrero y marzo están tomados, ¿le parece que agendemos en enero una reunión con Ignacio para revisar Planok y los datos? Con lo que salga de ahí les armo una propuesta de piloto con el alcance de desarrollo explícito.

### Grupo Integra Ciudad

Gracias por la franqueza con las áreas comunes. Es lo que más me duele y hoy no lo resuelven, pero prefiero saberlo ahora y no a mitad de un piloto.

Sí, agendemos en enero. Que sea después de la primera semana, porque mi analista de reportes se va en enero y voy a andar apagando incendios. Ignacio va a preguntar por la API de Planok, dónde quedan los datos y cómo se gestionan los accesos. Le va a importar especialmente lo del tratamiento de datos fuera de Chile, por la Ley 21.719.

Antes de esa reunión, mándenme por escrito:
1. Qué existe hoy y qué sería desarrollo, tal como me lo contaste aquí. Lo necesito para mostrárselo a Ignacio y al gerente general.
2. Los desarrollos que condicionan un piloto: conexión con Planok, foto obligatoria al cerrar, marca de subsidio, áreas comunes con acceso para el administrador, y separación entre constructoras.
3. Qué pasa con el WhatsApp. Centralizarlo es una de mis prioridades y me dijiste que esa entrada nunca se probó con una cuenta real.

Dos condiciones para que esto avance: piloto fuera de febrero y marzo, y sin carga para mis inspectores. Y no quiero otra "app de 2022", así que el residente no baja nada.

Quedo atenta a su correo.
