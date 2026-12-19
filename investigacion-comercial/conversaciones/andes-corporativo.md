# Reunión con Andes Corporativo

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/andes-corporativo.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:45:20.427Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el tiempo. Soy del equipo VibeSolvers y estamos desarrollando ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, registra el caso con los datos que la persona confirma y decide con reglas, no con IA, la cobertura preliminar según el art. 18 de la LGUC y la urgencia. Después arma la solicitud para la constructora y coordina la visita, y todo lo que compromete a la empresa pasa por una persona de su equipo.

Prefiero ser transparente desde el inicio: es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos en operación.

Antes de mostrarles nada, me gustaría entender cómo trabajan ustedes:
- ¿Con qué cargo está a cargo de la postventa en Andes Corporativo?
- ¿Cuántos proyectos tienen en garantía y por qué canales les llegan hoy los reclamos (teléfono, correo, WhatsApp, un portal)?
- ¿Dónde sienten que se les va más tiempo: en atender al propietario, en diagnosticar o en coordinar con la constructora y los subcontratistas?

### Andes Corporativo

Hola. Soy Rodrigo Saavedra, Gerente de Operaciones y Postventa de Andes Corporativo. Antes de seguir, una aclaración: somos oficinas clase A y A+, no vivienda. Nuestros clientes son empresas (bancos, estudios de abogados, multinacionales), no propietarios de departamentos.

Tenemos 14 edificios entregados y 3 en curso. Los reclamos llegan por el portal de Planon, por correo al facility manager de la administradora, directo al ejecutivo comercial y, en urgencias, por teléfono a conserjería, que se escala por WhatsApp. Un tercio de los casos se registra después de resueltos, o nunca.

Lo que más tiempo nos consume es la coordinación con la constructora y los subcontratistas: quién responde, en qué plazo y con qué evidencia. Diagnosticar y atender al cliente pesan bastante menos.

Con eso, ¿cómo encaja ATALAYA en un contexto corporativo con SLA contractuales y un CAFM ya instalado? ¿Y qué atención por voz tienen hoy, con qué datos y para qué tipo de usuario?

### ATALAYA (oferente)

Gracias, Rodrigo, esa aclaración cambia bastante el encaje. ATALAYA está diseñado para vivienda, y no voy a forzarlo.

**La atención por voz hoy:**
- El usuario es el propietario residencial que llama con el problema a la vista. El agente diagnostica con dos o tres preguntas y orienta con 58 fichas basadas en el *Manual de uso y mantención de la vivienda* de la CChC.
- Funciona desde el navegador, no por teléfono, y solo con datos ficticios.
- Para sus clientes (un facility manager de un banco o una multinacional que ya reporta por Planon), un agente de voz probablemente es lo que menos valor aporta. Tampoco tenemos contenido para oficinas, como climatización central, ascensores, control de acceso o BMS.

**Dos brechas de fondo:**
- **Integración:** no hay integración con Planon ni con ningún CAFM, solo importación de CSV a mano. Una sincronización automática sería un desarrollo nuevo.
- **SLA:** el sistema está hecho para no comprometer plazos ante el usuario final. Lo que sí tiene es una alerta interna si la constructora no responde una solicitud en 24 horas (parámetro configurable) y una traza con hora de cada paso. Pero no gestiona SLA contractuales por cliente.

**Donde sí veo un encaje parcial es en lo que me dice que más les cuesta:**
- **Solicitud justificada a la constructora:** síntoma, evidencia marcada como declarada, comprobada o inferida, cobertura preliminar y la pregunta concreta para terreno. La constructora acepta, pide antecedentes o declina con motivo.
- **Asignación por reglas:** define quién va a terreno según la partida, la vigencia del plazo legal y el contrato del subcontratista.
- **Cierre auditado:** quien visitó confirma o corrige la causa, y eso alimenta la detección de fallas repetidas por subcontratista y las alertas antes de liquidar retenciones.

Eso sí, las 11 partidas están pensadas para vivienda y fijas en el código. Hoy tampoco hay separación entre constructoras ni envío de correos. Adaptarlo a oficinas sería un desarrollo, no una configuración.

Para saber si vale la pena explorarlo, ¿me cuenta tres cosas?
- ¿Los SLA que les duelen son con sus arrendatarios, con la constructora, o ambos?
- ¿Planon registra hoy la derivación a la constructora y su respuesta, o eso vive en correos y WhatsApp?
- ¿Ese tercio de casos que no se registra corresponde sobre todo a las urgencias que entran por conserjería?

### Andes Corporativo

Los SLA que duelen son con los clientes: están en los anexos de contrato, con multas diarias. Con la constructora no tenemos un SLA equivalente. La derivación es por correo formal y después depende de que respondan, y ahí se nos rompe la cadena.

Planon registra el caso y la OT, pero la derivación a la constructora y su respuesta viven en correos y WhatsApp. Las fotos y la evidencia quedan dispersas. Armar un informe con trazabilidad completa nos tomó tres semanas en un caso reciente.

El tercio sin registro viene en parte de las urgencias por conserjería, pero también de lo que le llega directo al ejecutivo comercial y nunca pasa a Planon.

Lo que usted describe sobre la solicitud justificada y el cierre auditado se parece a lo que necesitamos. Pero sin integración con Planon, sin separación por constructora y sin clientes en producción, hoy es otra capa más. ¿Qué certificaciones de seguridad tienen o planean, y quién respalda el proyecto si el equipo no sigue después del hackatón? Con nuestro historial, eso pesa mucho.

### ATALAYA (oferente)

Rodrigo, le respondo de frente en ambas cosas.

**Certificaciones:** no tenemos ninguna, ni ISO 27001 ni SOC 2. Tampoco puedo decirle que haya un plan para obtenerlas, porque no lo sé. Lo que sí está construido es esto:
- Inicio de sesión por rol con Cloudflare Access y sus cuentas de Microsoft 365 o Google, aunque probado solo con claves propias y no con un Access real.
- Enlaces firmados que vencen para quien no tiene cuenta.
- Firma en los webhooks y secretos fuera del repositorio.
- Una traza que no guarda datos personales.

Todo se procesa fuera de Chile, en Cloudflare, ElevenLabs y Anthropic, así que harían falta contratos de encargo con cada proveedor. Para una empresa con sus clientes, eso no basta como respaldo de seguridad.

**Continuidad:** no hay una empresa constituida ni un financista detrás. Somos un equipo de hackathon, y no le voy a ofrecer un respaldo que no puedo mostrar. Lo que mitiga en parte el riesgo:
- El código es público, en TypeScript estándar, con 372 pruebas automáticas.
- Cada cliente tiene su propia instalación, que puede quedar en su cuenta de Cloudflare.

Si el equipo no sigue, el sistema y los datos quedan en su poder. Pero alguien tendría que mantenerlo.

Con lo que me ha contado, no le recomendaría implementar ATALAYA hoy como sistema operativo. Coincido en que sería otra capa sin integración con Planon, y hay brechas que son desarrollo: partidas de oficinas, separación por constructora, envío de correos y SLA por cliente.

Lo que sí podría tener sentido, como propuesta, es tomar ese caso que les costó tres semanas y mapear con ustedes qué evidencia, qué respuestas de la constructora y qué hitos debería tener una solicitud trazable. Así ambos sabríamos si vale la pena el desarrollo. ¿Le haría sentido, o prefiere que retomemos cuando el proyecto tenga respaldo formal? En cualquier caso, quedo con el pendiente de confirmarle por escrito cómo se organizará el equipo después del evento.

### Andes Corporativo

Me hace sentido el ejercicio de mapeo, con condiciones: que no comprometa a ninguna de las partes y que lo que salga (evidencia, hitos y respuestas esperadas de la constructora) sirva como especificación aunque ATALAYA no siga. Usaría el caso de fachadas de Los Militares, que es el que nos costó las tres semanas.

Antes de dedicarle tiempo de mi equipo, necesito saber una cosa sobre la traza. Usted habla de "traza con hora de cada paso", pero para una auditoría necesito saber si es inmutable de verdad. ¿Los registros son de solo agregado, o alguien con acceso a la base puede editarlos? ¿Y de dónde sale la hora: del servidor o del dispositivo de quien reporta?

Si me confirma eso por escrito junto con lo del equipo, lo evalúo con TI. No le prometo más que eso, porque Daniela tiene poder de veto por seguridad.

### ATALAYA (oferente)

Acepto las condiciones, Rodrigo. El mapeo no compromete a ninguna de las partes y lo que salga queda como especificación de ustedes, la usen con ATALAYA o con otra herramienta. El caso de fachadas de Los Militares me parece un buen punto de partida.

Sobre la traza, le respondo con lo que sé y le marco lo que no sé:

**Qué está construido:**
- Cada caso tiene una línea de tiempo de solo agregado. Una corrección queda como un evento nuevo y nunca se edita uno anterior. Por ejemplo, en el cierre queda «valor del agente → valor corregido», con quién y cuándo.
- Cada evento registra el tipo de actor (cliente, IA, regla, técnico, subcontratista, supervisor o sistema), la regla con su versión, el evento que lo disparó, la duración y el costo.

**Qué no le puedo garantizar:**
- Ese «solo agregado» lo impone el código de la aplicación. No está documentado ningún mecanismo que haga evidente una alteración, como encadenamiento con hash, firma de eventos o almacenamiento WORM.
- Alguien con acceso administrativo a la cuenta de Cloudflare, o capacidad de desplegar código, podría en principio alterar los registros. Para una auditoría formal no lo llamaría inmutable.
- La traza tampoco guarda datos personales. Por eso el tipo de actor no siempre identifica a la persona concreta, y eso hay que revisarlo para su caso.
- Si falla la anotación de un evento, el flujo sigue y la falla queda visible en `/traza`. Puede haber vacíos, pero no quedan ocultos.

**Lo que hay como mitigación, aunque no reemplaza la inmutabilidad:** respaldos JSON exportables que pueden guardarse fuera de Cloudflare, recuperación a un punto de los últimos 30 días (hoy a mano con soporte) y una exportación de la traza en JSON.

**Sobre la hora:** las decisiones se registran en el servidor, porque las acciones llegan al Worker por webhook. Pero no tengo confirmado por escrito que todos los sellos de tiempo salgan del reloj del servidor y no del dispositivo, ni cómo se fecha una foto subida por el chat. Prefiero dejarlo como pendiente antes que afirmarlo.

Entonces, mis pendientes por escrito son:
1. Origen exacto de cada sello de tiempo.
2. Quién puede escribir en la base y con qué permisos.
3. Si se puede agregar evidencia de alteración (hash encadenado o copia externa periódica). Esto sería una propuesta, no algo existente.
4. Cómo se organiza el equipo después del evento.

Si le sirve, puedo redactarlo como preguntas y respuestas técnicas pensando en Daniela, para que lo evalúe sin filtros comerciales. ¿Hay algún requisito de seguridad o auditoría que su equipo de TI exija siempre y que convenga contestar de una vez?

### Andes Corporativo

Sí, hay requisitos que TI exige siempre, y conviene que los conteste de una vez:

- **Certificación:** ISO 27001 o SOC 2 Tipo II del proveedor. Ya me dijo que no la tienen, así que quede registrado como brecha.
- **DPA conforme a la Ley 21.719:** registro de tratamientos y notificación de brechas en 72 horas. Con Cloudflare, ElevenLabs y Anthropic como subprocesadores, necesito la lista completa y dónde se aloja cada dato.
- **Subprocesadores:** no se aceptan los que no estén informados de antemano.
- **Derecho a auditoría** sobre el proveedor.
- **Exportación completa de datos** y portabilidad, con cláusula de *escrow* por lo que pasó en 2023.
- **SSO con Azure AD.** Ustedes mencionan Microsoft 365 vía Cloudflare Access, pero lo probaron solo con claves propias. Quiero saber si eso funciona contra un tenant real.
- **Referencias de clientes corporativos.** Hoy no tienen, y eso también cuenta.

Además, los modelos BIM y planos de edificios con data centers de clientes son confidenciales. Para el mapeo de Los Militares no deberían subirse a ningún servicio externo, y usaríamos solo datos anonimizados.

Sobre sus cuatro pendientes: sí, redáctelo como preguntas y respuestas para Daniela, sin lenguaje comercial. Agregue una quinta pregunta: qué pasa con la hora si el técnico sube evidencia sin señal en una sala de máquinas, o sea, si se distingue la hora del evento de la hora de recepción. Con eso lo evalúo con ella.

### ATALAYA (oferente)

Rodrigo, le dejo el estado de cada requisito para que quede registrado desde ya. El documento para Daniela se lo envío después de la reunión, con los pendientes que no puedo cerrar hoy.

**Requisitos de TI:**
- **ISO 27001 / SOC 2 Tipo II:** no las tenemos. Queda como brecha.
- **DPA y Ley 21.719:** hoy no hay DPA firmados con ningún proveedor, ni registro de tratamientos, ni procedimiento de notificación de brechas. Los tres figuran como requisitos previos a operar con datos reales. Un dato de contexto: la Ley 21.855 postergó la 21.719 al 15-10-2027, así que hoy rige la 19.628. Igual pueden exigirla por contrato desde ya, y nos parece razonable.
- **Subprocesadores:** Cloudflare (aplicación, base de datos, Access y el resumen en vivo con Workers AI), ElevenLabs (voz, con el audio y la transcripción completa), Anthropic (modelo conversacional y revisión de fotos) y Twilio (opcional, hoy apagado). Todos procesan fuera de Chile; no tengo las regiones exactas de cada uno y queda como pendiente. Hay un punto que su regla de subprocesadores informados detectaría: si Claude no responde en 8 segundos, ElevenLabs continúa con su modelo por defecto, y no sé qué proveedor está detrás. Habría que identificarlo o desactivar ese respaldo.
- **Derecho a auditoría y escrow:** no hay empresa constituida que pueda firmar esas cláusulas, así que hoy no puedo comprometerlas. Lo que existe: el código es público y auditable, y la instalación puede quedar en su cuenta de Cloudflare. Para exportar hay un respaldo completo en JSON, la traza en JSON y un reporte CSV. El audio queda en ElevenLabs y se gestiona aparte.
- **SSO con Azure AD:** la integración con Microsoft vía Cloudflare Access está construida, pero no se probó contra un tenant real. No le aseguro que funcione hasta probarlo con un tenant de prueba.
- **Referencias corporativas:** no tenemos.

**Confidencialidad para el mapeo:** de acuerdo. El ejercicio no necesita ATALAYA ni ningún servicio externo. Lo hacemos en un documento con datos anonimizados, sin BIM ni planos. Aunque ATALAYA siguiera, el sistema no usa modelos BIM: la tabla de conexiones es una lista de texto que su equipo valida.

**Quinta pregunta:** no sé si el sistema distingue la hora del evento de la hora de recepción. Lo que sí sé es que el chat es web y no tiene modo sin conexión documentado, así que sin señal la evidencia no se puede subir. Si al final se registra solo la hora de llegada al servidor, eso sería una brecha para su caso de sala de máquinas. Va como pregunta 5 en el documento.

Para preparar el mapeo de Los Militares, ¿quiénes de su equipo participarían, y prefieren que la anonimización la hagan ustedes antes de compartir el caso?

### Andes Corporativo

Participaríamos yo, la coordinadora de casos y SLA y el ingeniero de postventa que siguió las inspecciones de fachada. Si hace falta, sumamos al analista BIM/CAFM solo para confirmar qué datos del activo se registran en Planon, sin compartir ningún modelo.

La anonimización la hacemos nosotros antes de compartir nada. Sacamos nombres del cliente, del subcontratista y de las personas, y también direcciones, pisos y fechas exactas. Ustedes reciben solo la cronología con los hitos, los tipos de evidencia y las respuestas de la constructora. Nada de fotos ni correos originales.

Dos cosas para el documento de Daniela:
- Sobre el respaldo de ElevenLabs cuando Claude no responde: pídanles identificar el proveedor o desactivarlo. No lo evaluaría con ese punto abierto.
- Anoten también las regiones de alojamiento de cada subprocesador, aunque sea como pendiente.

Cuando lleguen el documento y el borrador del mapeo, los reviso con Daniela. No les prometo plazos ni nada más que eso. Gracias por la franqueza, que aquí vale más que una demo.
