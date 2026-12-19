# Reunión con Rauco Viviendas

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/rauco-viviendas.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 14 mensajes · inicio 2026-12-19T18:50:40.343Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

¡Hola! Gracias por el espacio. Les escribe el equipo VibeSolvers. Desarrollamos ATALAYA, un sistema de agentes para la postventa inmobiliaria. Un agente de voz atiende al propietario, diagnostica y explica lo básico con el manual de uso de la vivienda. Después registra el caso, y reglas, no la IA, calculan la garantía del art. 18 de la LGUC, la urgencia y quién va a terreno. Todo lo que compromete a la empresa pasa por una persona.

Les cuento desde el inicio que es un prototipo construido en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos reales. Por eso queremos entender bien su operación antes de proponer nada.

Para partir, me gustaría saber con quién converso y cómo funciona hoy su postventa:
- ¿Cuántos proyectos y unidades tienen en período de garantía?
- ¿Por dónde les llegan los reclamos (teléfono, correo, WhatsApp, portal)?
- ¿Dónde sienten hoy el mayor atasco: en atender a tiempo, en diagnosticar o en coordinar con la constructora y los subcontratistas?

### Rauco Viviendas

Hola, soy Claudio Valenzuela, gerente general de Rauco Viviendas, en Curicó. Me acompaña Macarena, mi hermana, que ve administración y escrituras.

Tenemos cuatro loteos en curso en O'Higgins y el Maule, y unas 1.900 casas entregadas en total, entre 220 y 280 por año. Son viviendas DS 1, y buena parte de los dueños son gente mayor, más de la mitad pasa de los 60.

Los reclamos llegan sobre todo por teléfono fijo a la oficina y los sábados en las salas de ventas. También cartas a mano y a veces por la junta de vecinos o un concejal. El atasco está en todos lados, pero sobre todo en coordinar con la constructora: nadie sabe cuánto se demoran ni qué quedó pendiente.

Le adelanto que mis clientes no son de apps. Tengo una señora de 81 años con teléfono de tapita. ¿Su agente de voz atiende por teléfono normal? ¿Y cuánto cuesta, más o menos?

### ATALAYA (oferente)

Mucho gusto, Claudio y Macarena. Gracias por el contexto: casas DS 1, propietarios mayores y reclamos que llegan por teléfono fijo es justo el escenario en que pensamos la voz y no una app.

**Sobre el teléfono:** hoy el agente atiende desde el navegador, no desde un teléfono normal. Ningún número está conectado todavía, y eso hay que resolverlo antes de un piloto. Para hacerlo, lo más simple sería que su número de oficina desvíe al agente las llamadas que nadie contesta, sin cambiar el número. Ese desvío lo configura su compañía telefónica o su proveedor de central. Es un camino documentado, pero todavía no lo hemos probado con una línea real. La ventaja es que la señora de 81 años no tendría que instalar nada: marcaría el mismo número de siempre y, si la secretaria está ocupada, la atendería el agente en vez de sonar sin respuesta. El agente se presenta como asistente virtual, habla con frases cortas, le lee de vuelta sus datos para que los confirme y, si ella prefiere hablar con una persona, deja una solicitud para que la llamen.

**Sobre costos:** el precio del servicio aún no está definido. La propuesta es partir con un piloto y después una suscripción mensual. Lo que sí tenemos son costos de operación con precios publicados. Una llamada de 4 minutos cuesta entre US$0,34 y 0,50 en voz y modelo de IA. Para unas 300 llamadas al mes, más algunos SMS, la infraestructura completa ronda los US$200 mensuales, en un rango de 180 a 250. Con sus números les puedo dar una cifra más ajustada.

Sobre la coordinación con la constructora, que mencionaba como el mayor atasco, me gustaría entender un poco más:
- ¿Cuántas llamadas de reclamo reciben al mes, más o menos? ¿Se les pierden llamadas fuera de horario o cuando la oficina está llena?
- Hoy, cuando llega un reclamo, ¿cómo se lo pasan a la constructora (correo, WhatsApp, planilla) y quién hace el seguimiento?
- ¿Trabajan con una sola constructora en los cuatro loteos o con varias?

### Rauco Viviendas

Gracias por ser claro en que es un prototipo, eso se agradece. El desvío de llamadas me suena razonable, pero ojo: si la señora Ester se encuentra con una máquina, tiene que poder pedir una persona sin vueltas.

Cuántas llamadas son, no se lo sé: nadie lo mide. Gladys cuenta filas en un Excel, y sé que se pierden llamadas en la colación (13:30 a 15:00), después de las 18:00 y los fines de semana.

Trabajamos con una sola constructora, Lircay, que dirige mi cuñado. Para algunas cosas hay subcontratistas, como Techos Maule para los techos. Los reclamos no se los pasamos por correo ni sistema: Gladys llama por teléfono a don Luis, el maestro de postventa, cada viernes y le dicta la lista. Él arma su ruta como puede y después nadie sabe cuándo cerró cada caso.

Don Luis anda en terreno por zonas donde casi no hay señal. ¿Cómo funcionaría esto para él, sin internet? Y ¿qué pasa con Gladys en todo esto?

### ATALAYA (oferente)

Totalmente de acuerdo con lo de la señora Ester.

**Pedir una persona:** el agente tiene una función para eso. Si ella dice «quiero hablar con alguien», el agente no insiste: deja una solicitud de devolución de llamada con el motivo, y aparece en la lista «Por contactar» de su equipo. Hoy no transfiere la llamada en vivo a un anexo, sino que deja la tarea para que la llamen. Si para ustedes es indispensable que pase directo a Gladys, lo estudiamos como mejora, pero no existe todavía. Por eso conviene partir desviando solo las llamadas que nadie contesta: en horario normal sigue atendiendo Gladys como siempre, y el agente toma la colación, después de las 18:00 y los fines de semana, que hoy se pierden.

**Don Luis sin señal:** el sistema necesita conexión. No tiene modo sin internet, y no se lo voy a vender como si lo tuviera. Lo que hoy existe y le serviría:
- una orden de trabajo imprimible por visita, con dirección, problema, lo que se revisó en la llamada y teléfono del cliente. Gladys podría imprimirle la ruta en papel, como hace hoy, pero ordenada;
- el agente puede llamar al técnico para confirmar una hora. Hoy esa llamada suena en una página web, no en su celular. La llamada a su teléfono real está construida pero pendiente de probar. Además, hay que desactivar una simulación que hoy da la visita por aceptada si nadie responde, y eso es parte del trabajo previo al piloto;
- el cierre de cada visita (qué era, si era garantía o mal uso, si quedó resuelto) puede hacerlo don Luis cuando tenga señal o Gladys por él, con lo que él le cuente por teléfono. Así se resuelve justo lo que me decía: saber cuándo y cómo cerró cada caso.

**Gladys** no sale del proceso; pasa a ser la ejecutiva de postventa dentro de ATALAYA. Devuelve las llamadas de quien pidió una persona, revisa cada caso nuevo, aprueba lo que se envíe y registra los cierres. Su Excel se reemplaza por un panel y un reporte descargable con tiempos y casos pendientes, que además empezaría a medir algo que hoy nadie mide: cuántas llamadas llegan.

Unas preguntas para ver qué tan bien calza:
- ¿Cómo identifican las casas? ¿Con números simples o con algo como «Mz 4 Casa 12»? Hoy el sistema solo acepta unidades numéricas, y en loteos eso puede requerir un ajuste.
- ¿Don Luis tiene un smartphone, aunque lo use solo con señal?
- ¿Lircay estaría dispuesta a revisar las solicitudes en una pantalla web, o eso tendría que seguir pasando por Gladys?

### Rauco Viviendas

Las casas las identificamos por dirección y lote, tipo "Pasaje Los Aromos 345" o "Mz 4 Casa 12", según el loteo. Si el sistema no lo acepta, hay que ajustarlo, porque con solo números no funciona. Don Luis tiene un celular con WhatsApp, pero no sé qué tan cómodo está con otras cosas.

Lo de Lircay lo hablo con cuidado. Por ahora prefiero que todo pase por Gladys y que ellos no vean nuestra base de clientes. Si un día se abre algo, que lo decida yo y que sea solo lo que les toca a ellos.

Me importa mucho la garantía. Las fechas de recepción municipal están en carpetas de papel por loteo. ¿Cómo calcula el sistema el vencimiento y quién carga esas fechas? Y si lo probáramos, ¿ustedes vienen a Curicó a capacitar a Gladys en persona, o es todo remoto? Tuvimos mala experiencia con un sistema que nadie usó.

### ATALAYA (oferente)

**Cómo se calcula el vencimiento:** no lo decide la IA, sino reglas fijas del art. 18 de la LGUC. Si la señora Ester llama por una filtración en el techo, el agente solo identifica de qué partida se trata. En este caso es «impermeabilización y techumbre», que es instalación y tiene 5 años. La regla cuenta desde la recepción definitiva del loteo y calcula hasta qué fecha está vigente. Las terminaciones (pintura, puertas, pisos) son 3 años desde la inscripción en el Conservador, casa por casa. Lo estructural son 10 años. Cada cálculo queda escrito en el caso, por ejemplo: «5 años desde la recepción definitiva 2023-03-10 → vigente hasta 2028-03-10». Ante el propietario siempre se comunica como cobertura preliminar, nunca como «está cubierto» o «no lo cubre».

**Quién carga las fechas:** ustedes, en planillas que se importan. La fecha de recepción va una vez por proyecto, y la de inscripción en el Conservador, casa por casa (si falta, se usa la general del proyecto). Aquí Macarena es clave, porque las inscripciones salen de escrituras. Pasar las carpetas de papel a planilla es trabajo de ustedes, y yo lo pondría como primer paso, porque sin esas fechas no hay cálculo confiable. Lo bueno es que el sistema valida fila por fila y, si una fecha viene mal, no guarda nada y dice qué fila corregir. Si Techos Maule tiene un contrato con fecha de término, también se carga, y el sistema sabe si todavía le toca ir a ellos o a Lircay.

**Dos ajustes que les debo decir claro:**
- **Las direcciones tipo «Mz 4 Casa 12»** hoy no pasan la validación, como le adelanté. Es un desarrollo necesario antes de un piloto con ustedes, no algo que exista.
- **Que todo pase por Gladys** es lo correcto para ustedes, pero hoy el sistema supone que la constructora responde en su propia pantalla. Además, cualquier cuenta de constructora ve todas las solicitudes. Esas solicitudes no llevan el nombre ni el teléfono del propietario, pero igual habría que adaptar el flujo para que Gladys gestione con Lircay sin que ellos entren. Lo incluiría en la propuesta.

**Capacitación en persona o remota:** eso no está definido en lo que tengo y no se lo voy a prometer acá. Lo dejo como pendiente para responderle en la propuesta del piloto. Su experiencia con el sistema que nadie usó sí calza con cómo está pensado el inicio. Las primeras semanas son en «modo observación»: el agente atiende y registra, pero no sale nada, y Gladys revisa cada caso real. Si en esas semanas Gladys no lo usa, lo vamos a ver ahí, antes de comprometer nada.

Para dimensionar la carga de fechas:
- ¿Cada loteo tiene una sola recepción municipal o se recibió por etapas?
- ¿Macarena tiene las inscripciones del Conservador en algún registro digital, o también están solo en papel?

### Rauco Viviendas

Cada loteo se ha recibido por etapas, no siempre de una vez. Por eso tenemos Los Aromos I, II y III, o Lontué I, como proyectos distintos. Dentro de uno puede haber más de una recepción parcial, así que eso Macarena lo tendría que revisar carpeta por carpeta. Las inscripciones del Conservador están en las escrituras, que son papel, y algunas escaneadas en un disco externo que tiene ella. Digital ordenado no hay nada.

Ahora le planteo lo que más me pesa, y lo digo de frente:

- **Dónde quedan los datos:** mi papá ya nos hizo borrar una planilla de Google "porque los datos quedan en Estados Unidos". ¿Dónde se guardan los datos de los propietarios y las grabaciones de las llamadas? ¿Quién tiene acceso?
- **Reportes:** el banco y el SERVIU nos están pidiendo indicadores de reclamos. ¿Qué reporte sale hoy, concretamente? ¿Mide cuánto se demora Lircay en cada caso?
- **Contrato:** ¿hay permanencia o penalidad si lo probamos y no funciona? Lo del sistema que nadie usó nos costó una multa.
- **Atención:** si algo falla un sábado, ¿hay alguien en Chile a quien llamar?

### ATALAYA (oferente)

Gracias por plantearlo así, Claudio. Antes de los cuatro puntos, una nota sobre las etapas: el sistema maneja una fecha de recepción por proyecto. Si dentro de Los Aromos I hubo dos recepciones parciales, habría que cargarlas como dos proyectos distintos para que el cálculo no falle. Es trabajo de Macarena con las carpetas, pero se puede hacer.

**Dónde quedan los datos.** Hoy todo se procesa fuera de Chile, y no lo voy a maquillar:
- **Casos, agenda e historial:** quedan en Cloudflare, en una instalación solo para ustedes, que puede estar a nombre de Rauco.
- **Audio y transcripción de las llamadas:** los guarda ElevenLabs, con un plazo de retención que se configura. Por defecto podría ser bastante largo y eso hay que confirmarlo. ATALAYA guarda solo un resumen corto de cada llamada.
- **Datos del reclamo:** nombre, teléfono, proyecto, casa y el problema. No pide RUT ni correo.
- **Acceso:** su equipo entra con su correo y un rol (Gladys, usted, don Luis). El proveedor tendría acceso de soporte solo si ustedes lo autorizan.
- **Lo que falta antes de usar datos reales:** contratos de tratamiento de datos con cada proveedor, el aviso de grabación al inicio de la llamada (hoy no está) y una política de conservación.

Si la condición de su papá es que los datos no salgan de Chile, hoy ATALAYA no la cumple. Prefiero que lo sepan ahora.

**Reportes.** Hoy existen un panel y un reporte descargable en Excel sin nombres ni teléfonos:
- **Panel:** tiempo de primera respuesta, casos resueltos en la llamada, pendientes vencidos, fallas por partida y por subcontratista, garantía frente a mal uso y nota de satisfacción.
- **Tiempos de Lircay:** cada paso del caso queda con fecha y hora, así que el dato existe. Pero un indicador directo de «días que demora Lircay por caso» no lo tengo confirmado en el panel.
- **El flujo que ustedes quieren:** si todo pasa por Gladys, esa medición depende de que ella registre cuándo aceptó Lircay y cuándo se cerró.
- **Antes de un piloto:** hay que sacar del panel unos datos de ejemplo que hoy vienen mezclados.

¿Me pueden mandar qué indicadores les piden el banco y el SERVIU? Así les digo cuáles salen tal cual y cuáles habría que construir.

**Contrato y permanencia.** No hay condiciones definidas. La propuesta es un piloto de 4 a 6 semanas en un loteo, partiendo en modo observación, y recién después una suscripción. Permanencia y salida las tienen que ver por escrito en la propuesta, y les recomiendo exigirlo.

**Un sábado con problemas.** Lo documentado recomienda soporte en horario hábil más un contacto de emergencia si se cae el agente, pero no hay nada formalizado ni puedo asegurarles hoy a alguien en Chile un sábado. Mientras tanto, ustedes mismos pueden pausar el agente desde su pantalla, y el desvío «si no contesta» devolvería las llamadas a un mensaje grabado. Eso último tampoco está probado.

Me quedan como pendientes para la propuesta: capacitación presencial, soporte de fin de semana, condiciones de contrato y el reporte para banco y SERVIU. ¿Lo de los datos en Chile es una condición que no se transa para ustedes, o es algo que su papá evaluaría con los contratos de datos en la mano?

### Rauco Viviendas

Lo de los datos no es una condición cerrada, pero mi papá lo va a preguntar, y si no tengo una respuesta clara, ahí se cae todo. Yo lo podría defender si veo los contratos de datos, el aviso de grabación y que la retención del audio sea corta y la fijemos nosotros. Que ElevenLabs guarde audios con un plazo largo por defecto no me gusta nada. Eso tiene que quedar resuelto por escrito antes de cargar un solo dato real.

Los indicadores del banco y del SERVIU se los consulto con Macarena y se los mando. Por ahora sé que piden cuántos reclamos entran, cuánto se tarda la primera respuesta y cuántos quedan cerrados. El banco, además, quiere ver un procedimiento de postventa por escrito. Si el sistema me ayuda a tener eso ordenado, me sirve harto.

Lo de soporte un sábado y la capacitación presencial en Curicó no es negociable para mí. Sin eso, no avanzo.

Pregunta práctica: si arrancamos con un loteo, ¿se pueden cargar también los reclamos antiguos que tenemos en papel y Excel? Quiero ver cuántos quedaron abiertos, no solo los nuevos.

### ATALAYA (oferente)

Entendido, Claudio. Queda anotado como condición previa: **antes de cargar un solo dato real** deben estar por escrito los contratos de datos con cada proveedor, el aviso de grabación al inicio de la llamada y una retención corta de audio fijada por ustedes. La retención se configura en la cuenta de ElevenLabs, así que conviene que esa cuenta esté a nombre de Rauco. Así la deciden ustedes y no nosotros. La documentación del proyecto menciona 90 días como objetivo, pero el plazo lo pueden definir más corto.

**Soporte el sábado y capacitación presencial en Curicó:** los tomo como condiciones que no se transan. No puedo comprometerlas en este chat porque no están definidas. Las llevo al equipo y se las respondo por escrito en la propuesta. Si no podemos cumplirlas, se lo diremos claramente, antes de que inviertan tiempo en las carpetas.

**Reclamos antiguos:** hoy no se pueden cargar. El sistema importa planillas de proyectos, equipo, subcontratos, casas y contactos, pero no tiene un formato para reclamos históricos. Desarrollarlo es posible y tiene sentido para ustedes, pero es una propuesta, no algo que exista. Además, hoy el panel trae mezclados datos de ejemplo que hay que sacar antes de mostrar cifras reales. Una forma práctica de partir sería que Gladys y Macarena pasen a una planilla **solo los reclamos que siguen abiertos** del loteo piloto, con fecha, casa y problema. Así se ve el pendiente real y queda definido qué columnas tendría ese importador.

**Lo del banco y el SERVIU:**
- **Reclamos que entran y primera respuesta:** el panel los tiene, pero solo cuentan los que pasan por el sistema. Por eso importa partir desviando las llamadas que hoy se pierden.
- **Casos cerrados:** salen de los cierres que registra Gladys o don Luis después de cada visita.
- **Procedimiento por escrito:** el sistema no lo redacta. Pero cada paso sigue reglas definidas que quedan registradas (cuándo se deriva, a quién, con qué plazo de garantía). Eso es buena base para que ustedes escriban el procedimiento, y lo podemos armar juntos como parte del piloto.

Para preparar la propuesta:
- ¿Qué loteo elegiría para partir? Idealmente uno con recepción reciente y pocas etapas, para que Macarena tenga menos carpetas que revisar.
- ¿Más o menos cuántos reclamos abiertos calcula que hay en ese loteo?

### Rauco Viviendas

Partiría con Altos de Lontué I, en Sagrada Familia. Es chico, tiene pocas etapas y ya tuvimos ahí el lío de las puertas, así que Macarena conoce esas carpetas. Los Aromos sería peor: tiene tres etapas y ahí está el problema de los techos.

Reclamos abiertos en ese loteo no se lo sé con precisión, y no quiero inventarle un número. Sé que en los últimos tres años tenemos unos 600 reclamos entre todos los loteos sin fecha de cierre, y que una parte importante, calculo que cerca de un tercio, sigue sin resolver. Eso lo tendría que contar Gladys con Macarena.

Una duda antes de seguir: cuando ese reclamo antiguo se cargue en planilla, ¿el sistema calcula igual la garantía y avisa cuáles están por vencer? Eso es lo que yo quiero ver primero, porque con eso puedo contrastar lo que dice Lircay.

### ATALAYA (oferente)

Buena elección, Claudio. Altos de Lontué I con el tema de las puertas sirve para mostrar el cálculo: las puertas son **terminaciones**, con 3 años desde la inscripción en el Conservador **casa por casa**. Ahí las escrituras de Macarena pesan más que la fecha de recepción.

**Lo que existe hoy:** el cálculo de garantía corre cuando se registra un reclamo nuevo. Identifica la partida y calcula el plazo y la fecha de vencimiento con las fechas cargadas. Queda escrito en cada caso, por ejemplo «3 años desde la inscripción 2023-05-12 → vigente hasta 2026-05-12».

**Lo que no existe:**
- **Un importador de reclamos antiguos.** Habría que construirlo.
- **Un aviso de reclamos por vencer.** El sistema no tiene hoy una lista ni una alerta de casos cuya garantía vence pronto.

Como la regla ya calcula la fecha de vencimiento, construir esa lista ordenada por fecha sobre los reclamos importados es una propuesta razonable. Pero es una propuesta, no algo hecho.

**Algo que deben definir antes:** hoy no sé si el cálculo puede hacerse con la **fecha en que el propietario reclamó** y no con la fecha de hoy. Para contrastar con Lircay eso importa mucho. Pongamos que un vecino reclamó por su puerta en 2024 y el plazo venció en 2026. Si eso sigue cubierto por haber reclamado a tiempo es una pregunta legal que no les puedo responder. Conviene verla con su abogado, y la respuesta define cómo debe calcular el importador. Lo dejo como pendiente técnico para la propuesta.

Para que la planilla de reclamos abiertos sirva, cada fila debería traer:
- la casa;
- la fecha del reclamo;
- una descripción del problema;
- idealmente, la partida (puertas, techo, gasfitería…).

Si la partida no viene, la regla la intenta deducir de la descripción y, si no puede, aplica el plazo más largo y lo marca para revisión.

Hago un resumen de lo que llevo a la propuesta:
- **Condiciones suyas:** capacitación presencial en Curicó, soporte en sábado, contratos de datos, aviso de grabación, retención corta de audio a nombre de Rauco y condiciones de salida sin multa por escrito.
- **Desarrollos previos:** direcciones tipo «Mz 4 Casa 12», flujo con Lircay solo a través de Gladys, importador de reclamos antiguos y lista de vencimientos.

¿Le parece que, mientras preparamos eso, Gladys y Macarena partan contando los reclamos abiertos de Lontué I en una planilla simple con esas columnas? Ese conteo les sirve a ustedes con o sin ATALAYA.

### Rauco Viviendas

Sí, que partan contando los abiertos de Lontué I. Eso lo necesito igual, con o sin ustedes. Se lo planteo a Gladys con cuidado, como una ayuda para ordenar su trabajo y no como una auditoría. Si ella siente que la están reemplazando, esto no parte.

Lo de contrastar con Lircay me importa harto. Lo de la fecha del reclamo versus la fecha de hoy lo consulto con nuestro abogado y se lo confirmo. Que el sistema muestre la fecha en que el vecino reclamó es clave para mí.

Una cosa más para la propuesta: dijeron que la infraestructura ronda los US$200 al mes, y a eso hay que sumarle lo suyo. Necesito ver el costo total mensual puesto en pesos, porque mi tope para partir es bajo los $250.000. No quiero sorpresas después.

Les mando los indicadores del banco y del SERVIU en cuanto los vea con Macarena. Quedo atento a la propuesta por escrito, con capacitación en Curicó, soporte de sábado y salida sin multa. Con eso lo converso en el almuerzo con mi papá. Gracias por hablar claro, se agradece.
