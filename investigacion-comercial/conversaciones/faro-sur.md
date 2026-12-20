# Reunión con Grupo Faro Sur

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/faro-sur.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 22 mensajes · inicio 2026-12-19T18:50:35.797Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

¡Hola, buenas! Gracias por el tiempo. Les escribo del equipo VibeSolvers. Construimos ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, diagnostica, explica lo básico con el manual de uso de la vivienda y registra el caso. Además deja armada una solicitud justificada para la constructora.

Quiero ser transparente desde el inicio: ATALAYA es un prototipo que desarrollamos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no lo usa ninguna inmobiliaria en operación. Por eso la idea es partir con un piloto acotado.

Antes de contarles más, me gustaría entender cómo trabajan ustedes. ¿Con quién tengo el gusto y cuál es su rol en Grupo Faro Sur? ¿Cómo les llegan hoy los reclamos de postventa? Por ejemplo: teléfono, correo, WhatsApp, un portal. ¿Más o menos cuántos casos manejan al mes?

### Grupo Faro Sur

Hola, soy Macarena Sepúlveda, jefa de postventa de Grupo Faro Sur. Me acompañan Rodrigo Vial, de Fiscalía, y Felipe Contreras, jefe de TI.

Los reclamos entran por formulario web (genera un PDF con folio), correo a postventa@farosur.example, teléfono de lunes a viernes de 9:00 a 17:30 y atención presencial con cita en Concepción. Por WhatsApp oficialmente no recibimos nada, Fiscalía lo prohibió en 2024. En la práctica los propietarios igual les escriben a los inspectores a sus celulares, y eso es un problema.

El volumen exacto del mes prefiero confirmarlo antes de darte una cifra. Entregamos entre 850 y 1.000 unidades al año y en invierno se nos carga bastante.

Ahora una duda de entrada: dices que atiende "por voz". ¿Qué queda como registro de esa conversación y qué valor tiene como evidencia? Para nosotros eso pesa más que lo bien que conversa.

### ATALAYA (oferente)

Mucho gusto, Macarena, Rodrigo y Felipe. Es la pregunta correcta, así que les respondo con detalle, separando lo que hay hoy de lo que no podemos afirmar.

**Qué queda registrado hoy:**
- **Audio y transcripción completa:** quedan en ElevenLabs, el proveedor de voz, no en ATALAYA. La retención la define la configuración de esa cuenta. Nuestro script no la fija; el objetivo documentado son 90 días.
- **El caso:** ATALAYA lo registra solo con los datos que el propietario confirmó después de que el agente se los leyera de vuelta, dígito por dígito. Cada hecho queda marcado como declarado (lo dijo la persona), comprobado (dato del sistema o lectura confirmada) o inferido (lo sacó una regla o un modelo). De la conversación guardamos un resumen de hasta 600 caracteres.
- **La traza:** es una línea de tiempo por caso donde solo se agregan eventos, nunca se editan. Registra quién actuó (cliente, IA, regla, técnico, supervisor), con qué regla y versión, qué lo disparó y cuánto tardó. Si alguien corrige algo en el cierre, queda como «valor del agente → valor corregido». La traza no guarda datos personales y se exporta en JSON.

**Lo que no puedo afirmar:** no sé qué valor probatorio tendría esto ante un tribunal o el SERNAC, y no quiero inventarlo. No tiene firma electrónica avanzada, sello de tiempo certificado ni ninguna certificación. Que la traza no se edite es una regla de la aplicación, no un sellado criptográfico. Ese análisis lo tendría que hacer Rodrigo, y nosotros podemos entregarle todo el detalle técnico que necesite.

**Dos brechas que deben conocer antes de operar:**
- El saludo del agente hoy dice que es un asistente virtual, pero **no avisa que la llamada se graba**. Hay que agregarlo antes de usar datos reales.
- ElevenLabs, Cloudflare y Anthropic procesan los datos fuera de Chile, así que harían falta contratos de encargo (DPA) con cada uno.

Para orientar mejor la conversación, ¿qué piden hoy ustedes como evidencia de un reclamo? ¿Les basta el PDF con folio del formulario, o Fiscalía exige algo más, como constancia de lo que se le dijo al propietario?

### Grupo Faro Sur

Gracias por la franqueza, eso suma. Para casos normales nos basta el PDF con folio. Para los "sensibles" (humedad, filtración, daño estructural) Fiscalía exige fotos con fecha y georreferencia, acta firmada por el propietario en el diagnóstico y en el cierre, y que la abogada revise antes de comprometer cualquier respuesta escrita. Hoy una llamada grabada en un proveedor externo, sin sello ni firma, no calza con eso.

Lo que más me preocupa es que dices que el agente "diagnostica" y "explica". Si a un propietario con una filtración le dice algo que suene a compromiso o a causa, eso es una declaración de la empresa. ¿Qué puede decir y qué no, y quién lo controla?

Y otra cosa que para mí es de fondo: mi problema se juega en terreno, con el inspector en el departamento y a veces en un subterráneo sin señal. ¿ATALAYA cubre esa parte (fotos, actas firmadas, trabajo offline) o llega solo hasta la solicitud para la constructora?

### ATALAYA (oferente)

Son dos preguntas de fondo. Las respondo por separado.

**Qué puede decir el agente y quién lo controla**

- **Lo que no dice:** no promete plazos, visitas no confirmadas, cobertura, reparaciones ni compensaciones. Tampoco atribuye causa ni culpa. La garantía siempre la presenta como «cobertura preliminar, pendiente de revisión». En una filtración, el sistema abre un incidente pero no infiere origen ni responsable.
- **Cómo se controla:** los datos duros (folio, horario, quién va) no los redacta el modelo. Los devuelve el servidor en un texto guía, y hay pruebas que verifican que esos textos no prometen nada, incluso bajo presión. Las decisiones de garantía y urgencia las toman reglas versionadas, no la IA.
- **El límite:** las pruebas cubren los textos guía, no cada frase libre que el modelo genera en la llamada. Esas frases las gobierna el prompt. Es una reducción fuerte del riesgo, no una garantía.
- **El modo observación** impide que salga cualquier mensaje escrito sin revisión, pero no filtra en vivo lo que el agente dice por voz.
- **Quién es el dueño:** la jefatura de postventa, o sea tú. Defines las reglas y el modo, y puedes pausar todo o un caso puntual.

Para sus casos sensibles les propongo algo, que hoy no está construido: que en humedad, filtración y estructura el agente no explique nada. Solo escucharía, registraría con lectura de vuelta, marcaría el riesgo y derivaría a una persona. Rodrigo podría revisar y aprobar ese guion antes del piloto. Sobre lo escrito: los avisos a vecinos ya exigen aprobación de postventa, y si alguien edita el texto, esa aprobación deja de valer. Eso podría encajar con la revisión de la abogada, pero habría que verlo en detalle.

**Terreno: hoy ATALAYA no lo cubre como ustedes lo necesitan**

- **Lo que hay:** el técnico recibe una orden de trabajo imprimible y un chat web donde puede mandar fotos. Además, en `/cierre` confirma o corrige la partida y la causa, y eso queda auditado.
- **Lo que no hay:** actas firmadas por el propietario, fotos con fecha y georreferencia garantizadas y trabajo sin conexión. Todo es web y requiere señal.
- **Revisión de fotos:** existe, pero solo dice si la foto parece mostrar el daño relatado o si parece manipulada. Queda como dato inferido para revisión humana, no como evidencia.

ATALAYA sirve hoy para la entrada del caso, el filtro, la solicitud a la constructora y la coordinación. El terreno seguiría con su proceso actual. Integrar el acta y las fotos de terreno sería un desarrollo nuevo, que tendríamos que definir con ustedes.

¿Cómo hacen hoy los inspectores el acta y las fotos: en papel o con alguna aplicación? ¿Y qué parte de sus casos cae en la categoría de sensibles?

### Grupo Faro Sur

Bien que lo digan claro: sin terreno, no me resuelve el problema de fondo. Hoy el acta de reparación se hace en papel y se escanea después. Las fotos las sacan los inspectores con sus celulares y se suben a SharePoint con el nombre cambiado a mano, tipo `TORRE-B_1204_baño_20260311_JPerez.jpg`. Ahí se nos pierde la evidencia, y por eso la última auditoría encontró el 18% de las carpetas sensibles incompletas.

El porcentaje exacto de casos sensibles prefiero confirmarlo antes de darte un número. Pero en invierno es una parte importante de la carga, y esos casos son los que más nos duelen.

Tu propuesta de que en casos sensibles el agente solo escuche, registre y derive me parece sensata. Eso sí lo puede revisar Rodrigo.

Una pregunta práctica: en 2021 abandonamos un CRM con app de terreno porque no funcionaba sin señal en los subterráneos. Si ustedes desarrollaran la parte de terreno, ¿qué tan lejos están de una captura offline que sincronice después? ¿Y cómo evitarían que el inspector tenga que registrar lo mismo dos veces, en ATALAYA y en nuestro Excel?

### ATALAYA (oferente)

Les respondo derecho: **estamos lejos de una captura offline.** Hoy no existe nada de eso en ATALAYA. Todo es web y necesita señal: la orden, el chat con fotos y el cierre. No tengo una estimación seria de cuánto tomaría construirla, así que no se la voy a dar en esta reunión. Si lo exploramos, lo correcto sería levantarlo con ustedes y entregarles una estimación por escrito después.

**Cómo lo abordaríamos (propuesta, no construido):**
- El inspector abriría su visita con señal, antes de bajar. La orden y los datos del caso quedarían guardados en el celular.
- En el subterráneo sacaría fotos y llenaría el acta sin conexión. Cada foto quedaría ligada al caso y a la visita, con la fecha y la ubicación que entregue el teléfono.
- Al recuperar señal, el celular sincronizaría todo con el caso. El nombre de los archivos lo pondría el sistema, no la persona. Eso ataca directo el problema de las carpetas incompletas.
- Dos puntos tendría que validarlos Rodrigo antes de diseñar nada: la firma del propietario en el acta y el valor de esa fecha y georreferencia como evidencia. No sé qué estándar les sirve, y no quiero suponerlo.

**Sobre registrar dos veces:** hoy ATALAYA no se integra con su Excel ni con SharePoint. Recibe datos por CSV importado a mano: proyectos, equipo, subcontratos y unidades. Entrega un reporte de casos en CSV, sin nombres ni teléfonos. Para que el inspector registre una sola vez, hay que decidir cuál es la fuente de verdad. Una opción es que ATALAYA genere el Excel y deje la carpeta de SharePoint ordenada. Otra es que siga mandando su Excel y ATALAYA se alimente de él. Cualquiera de las dos es un desarrollo por definir.

Con lo que me cuentan, les propongo separar dos cosas:
- **Un piloto** de lo que sí existe: entrada del caso, filtro y solicitud a la constructora, con el guion restringido para casos sensibles.
- **Un levantamiento aparte** del proceso de terreno, para ver si tiene sentido construirlo.

Para ese levantamiento me ayudaría saber tres cosas:
- ¿Los inspectores usan celulares personales o de la empresa, Android o iPhone?
- ¿Qué columnas tiene el Excel que llenan hoy?
- ¿Podríamos acompañar a un inspector en un par de visitas reales?

### Grupo Faro Sur

Sobre tus tres preguntas:

- **Celulares:** los inspectores usan los personales, y eso es parte del problema. No te sé decir la mezcla Android/iPhone, la confirmo con Felipe.
- **Excel:** te puedo mostrar la estructura, pero primero lo reviso para no pasarte datos de propietarios. Es el registro real, con macros, y se ha ido armando a pedido.
- **Acompañar visitas:** en principio sí, pero necesito avisar a los inspectores y que Fiscalía lo vea antes. Varios ven cualquier herramienta nueva como más burocracia, así que conviene que vayan como observadores y no como auditores.

Antes de pensar en un piloto, quiero entender mejor la solicitud a la constructora. Nuestro nudo es quién responde: Pehuén, el subcontratista o la administración. ¿ATALAYA asigna al responsable por alguna regla? ¿Y qué pasa cuando la constructora o el subcontratista no responde o rechaza el caso? ¿Queda registrado el seguimiento hasta el cierre, o la trazabilidad termina cuando se envía la solicitud?

Rodrigo y Felipe van a tener sus propias preguntas de seguridad e integración, pero antes quiero ver si esto nos sirve en la parte operativa.

### ATALAYA (oferente)

Vamos a la parte operativa. Sí, ATALAYA asigna con reglas, no con la IA, y la trazabilidad sigue hasta el cierre. Hay límites que les conviene conocer antes de pensar en un piloto.

**Cómo decide a quién va el caso.** La IA solo extrae del relato la partida (por ejemplo, «red de agua potable y desagües»), las señales de riesgo y el mal uso que la persona misma reconoció. Después las reglas deciden:
- **Administración:** si es una instalación común (pasillo, shaft, fachada, azotea), la ruta va a la administración del edificio.
- **Subcontratista:** si la partida tiene un subcontratista en ese proyecto, su empresa sigue operando y su contrato está vigente, va a terreno el subcontratista, siempre a través de la constructora.
- **Constructora:** si no hay subcontratista, o si el contrato venció o la empresa dejó de operar, va la constructora, en su caso Pehuén.
- **Ante el propietario responde siempre Faro Sur.** Que vaya el subcontratista es coordinación interna: el sistema dice «va a terreno», no «responde».
- **Fuera de plazo o con mal uso reconocido,** no corresponde reparación en garantía. Gas o riesgo eléctrico activo van por la ruta de emergencia, aunque la garantía esté vencida.

Todo eso queda en el caso en texto legible. Por ejemplo: «5 años desde la recepción definitiva 2023-03-10 → vigente hasta 2028-03-10», junto con la versión de la regla que lo decidió.

**Qué pasa si no responden o rechazan.** La constructora recibe una sola solicitud por incidente, sin nombre ni teléfono del propietario, con el síntoma, los antecedentes marcados como declarados, comprobados o inferidos, y la explicación de por qué no basta resolverlo a distancia. Tiene tres opciones:
- **Aceptar:** ATALAYA coordina con su técnico, y solo cuando el técnico confirma se le avisa al propietario.
- **Pedir antecedentes:** el caso vuelve a un ejecutivo de postventa como responsable.
- **Declinar con motivo:** el caso vuelve a postventa con un responsable y nunca se agenda.

Si la constructora no contesta en 24 horas, el ejecutivo recibe una alerta interna, una sola vez, y el reclamo sigue abierto. Mientras ella decide, el sistema no reserva hora: solo anota la preferencia del propietario.

**Trazabilidad hasta el cierre.** La traza sigue después del envío: respuesta de la constructora, agenda, confirmación del técnico y cierre. En `/cierre`, quien fue a la visita confirma o corrige la partida y la causa real (falla de construcción, mal uso o falta de mantención). Si el caso no quedó resuelto, se reabre. Con esos cierres el panel muestra fallas por subcontratista y si conviene revisar algo antes de liberar una retención.

**Limitaciones de hoy:**
- **Avisos:** a Pehuén no le llega ningún aviso de solicitud nueva. No hay correo saliente, así que tendría que entrar a la bandeja web a revisar.
- **Separación por constructora:** no existe. Todas las cuentas con rol constructora ven todas las solicitudes. Si trabajan con más de una constructora, es un problema.
- **Partidas:** las 11 partidas están fijas en el código, y sus subcontratos tendrían que calzar con ellas.
- **Retenciones:** los contratos con sus montos no se pueden cargar todavía. Esa parte del panel hoy solo funciona con datos de demostración.
- **Llamada al técnico:** hoy suena en una página web, no en su celular, y hay que desactivar una aceptación automática que existe para la demo antes de operar.

Una pregunta para ver si las reglas calzan con su realidad: hoy, cuando hay discusión sobre quién responde, ¿dónde se traba? ¿En identificar la partida, en saber si el contrato del subcontratista sigue vigente o en que Pehuén acepte? ¿Y trabajan solo con Pehuén o con varias constructoras?

### Grupo Faro Sur

Trabajamos con dos constructoras: Pehuén en Biobío, que está relacionada con nosotros, y en Valdivia una externa, Calle-Calle. Entonces lo de que todas las cuentas de constructora vean todas las solicitudes es un problema real. Calle-Calle no debería ver los casos de Pehuén, ni al revés.

Donde se traba no es identificar la partida. Se traba cuando hay dos versiones de la causa. En Los Robles de Chiguayante, Pehuén dijo que era falta de mantención y la administración dijo que era defecto de construcción. Fueron 9 semanas sin responsable claro. Tu regla manda a la administración si es instalación común, pero en un caso así la discusión es justamente la causa, y ahí el sistema no decide nada.

También nos cuesta que Pehuén acepte trabajar dentro de una plataforma nuestra. Si no les llega ningún aviso y tienen que entrar a una bandeja a revisar, no lo van a hacer. Y la alerta de 24 horas solo avisa a nuestro ejecutivo, no empuja a la constructora.

Si hay desacuerdo sobre la causa, ¿qué hace ATALAYA? ¿Queda registrada la discusión o solo el resultado final? Y el cierre de `/cierre` lo corrige quien visitó, ¿puede alguien de Pehuén cambiar la causa sin que quede marcada la diferencia con lo que dijo el inspector nuestro?

### ATALAYA (oferente)

Tienen razón: **ATALAYA hoy no resuelve un desacuerdo sobre la causa.** Lo que sí puede hacer, y lo que no, es esto:

**Qué queda registrado hoy en un desacuerdo**
- Si la constructora declina, debe indicar un motivo. Ese motivo queda en la traza y el caso vuelve a un ejecutivo como responsable, sin agendarse.
- Si pide antecedentes, el caso también vuelve a postventa. Lo que se conversa en el chat con la constructora queda en ese chat.
- El filtro tiene una ruta de «revisión humana con una pregunta concreta», pero está pensada para casos como mal uso reconocido con una falla que persiste. No para dos versiones enfrentadas entre Pehuén y la administración.
- **Lo que no existe** es un estado de «causa en disputa» que guarde la versión de cada parte, su evidencia, un responsable interino y un plazo de escalamiento. En Los Robles, la traza mostraría la declinación y los mensajes, pero no la discusión ordenada. Las 9 semanas sin responsable se verían, pero el sistema no las habría evitado.

**Quién puede cambiar la causa en `/cierre`**
- El cierre lo hace quien fue a la visita: un técnico propio, el técnico del subcontratista o un ejecutivo. La cuenta con rol «constructora» no tiene acceso a `/cierre`.
- La auditoría compara «valor del agente → valor corregido», no «valor del inspector → valor de Pehuén».
- Ningún evento se edita: si alguien corrige después, queda un evento nuevo y el anterior sigue ahí.
- No sé cómo se comporta hoy un segundo cierre hecho por otra persona sobre la misma visita, ni si marcaría la diferencia con el primero. No lo voy a suponer; lo dejo como pendiente para responderles por escrito.
- Además, el control por rol está probado con claves propias, no con un Cloudflare Access real.

**Sobre Pehuén y los avisos:** coincido con ustedes. Sin un aviso que les llegue, la bandeja no va a funcionar, y la alerta de 24 horas hoy solo le avisa a su ejecutivo. El correo saliente no está construido. El adaptador de SMS y WhatsApp existe, pero está apagado y nunca se probó con una cuenta real.

**Qué habría que construir (propuesta, nada de esto existe):**
- **Separación por constructora:** que Calle-Calle vea solo sus proyectos y Pehuén solo los suyos. Es condición para operar en las dos regiones.
- **Aviso y escalamiento hacia la constructora:** correo al contacto de cada una y, si no responde en el plazo que ustedes definan, escalamiento a un segundo contacto de la constructora, no solo a su ejecutivo.
- **Estado «causa en disputa»:** dos o más versiones registradas por separado, cada una con autor y evidencia, un responsable interno mientras se resuelve y escalamiento a ti con plazo. Que el propietario no quede esperando mientras ustedes discuten es justamente lo que ataca esto.
- **Cierre con contraste:** si el inspector de Faro Sur y el técnico del subcontratista dejan causas distintas, que quede marcado como discrepancia y no como la última palabra.

Un piloto podría partir en un edificio de Biobío solo con Pehuén. Así no quedan expuestos casos de Calle-Calle, pero la separación tendría que estar lista antes de entrar a Valdivia.

Para diseñar bien la parte de disputas, ¿cómo se resolvió finalmente Los Robles? ¿Hubo un informe técnico de un tercero, una decisión de gerencia, un acuerdo comercial? ¿Y quién debería tener la última palabra sobre la causa: su inspector, un perito o Fiscalía?

### Grupo Faro Sur

Los Robles no se cerró con un criterio limpio, y como un caso llegó al Juzgado de Policía Local, los detalles de cómo se resolvió prefiero que los vea Rodrigo antes de contarlos por escrito. Lo que puedo decir es que durante esas 9 semanas nadie tenía la última palabra, y ese es justo el problema.

Sobre quién debería tenerla, mi inspector no, porque somos parte. Pehuén tampoco, porque está relacionada con nosotros y su opinión pierde peso como prueba. Para casos con dos versiones de la causa lo razonable sería un perito independiente, con Fiscalía definiendo cuándo se gatilla. Eso lo tiene que validar Rodrigo.

Si construyen el estado de "causa en disputa", quiero que el responsable interino y el plazo de escalamiento queden definidos desde el primer día, sin esperar el peritaje. El propietario no puede quedar esperando mientras discutimos.

Con lo que vimos hasta ahora, el valor para nosotros está en la entrada del caso, la separación por constructora y las disputas. Terreno sigue siendo el hueco más grande. Antes de seguir, Rodrigo y Felipe tendrían que entrar con sus preguntas. Rodrigo, ¿partes tú?

### ATALAYA (oferente)

Gracias, Macarena. Antes de que entre Rodrigo, resumo lo que me llevo para que quede claro:

- **Valor para ustedes:** entrada del caso, separación por constructora y disputas de causa. Terreno sigue siendo el hueco más grande.
- **Requisito para disputas:** el responsable interino y el plazo de escalamiento se definen desde el primer día, sin esperar el peritaje. Cuándo se llama a un perito lo define Fiscalía.
- **Pendientes nuestros por escrito:** cómo se comporta hoy un segundo cierre sobre la misma visita y una estimación seria si exploramos la captura offline.

Sobre Los Robles, me parece bien que no se detalle por escrito. Para diseñar no necesitamos el caso, sino las reglas que Rodrigo defina.

Rodrigo, adelante. Para que priorices, estos son los temas legales que hoy sabemos que están abiertos:

- **Aviso de grabación:** el saludo no lo tiene y hay que agregarlo.
- **Procesamiento fuera de Chile:** ElevenLabs, Cloudflare y Anthropic procesan los datos en el extranjero, así que harían falta DPA con cada uno.
- **Retención del audio:** la define la cuenta de ElevenLabs. Tenemos un dato sin confirmar de que por defecto serían 2 años.
- **Derechos del titular:** no hay pantalla de acceso, rectificación ni supresión. Hoy se harían con soporte.
- **Marco legal:** lo diseñamos pensando en la Ley 21.719. Su vigencia quedó postergada al 15 de octubre de 2027 por la Ley 21.855, así que hoy rige la 19.628.

Parte por donde más te preocupe. Si no tengo la respuesta, te lo digo y queda como pendiente.

### Grupo Faro Sur

Buenas tardes. Parto leyendo lo que dijeron, porque varias respuestas me dejan más dudas que tranquilidad.

1. **Marco legal:** la vigencia de la Ley 21.719 la verifico yo. Aun así, nuestra política interna ya se ordena por esa ley, así que necesito que cumplan ese estándar y no solo la 19.628.
2. **Proveedores y entrenamiento:** ¿Anthropic, ElevenLabs y Cloudflare usan o pueden usar los datos para entrenar modelos? Quiero la cláusula contractual, no una declaración verbal. ¿Qué países de procesamiento y qué certificaciones (ISO 27001 o SOC 2) tiene cada uno, y cuáles tienen ustedes?
3. **Retención y borrado:** el audio queda en un tercero con retención "por definir", y ustedes mismos mencionan que podrían ser 2 años por defecto. ¿Quién puede borrar un audio, una transcripción o un caso? ¿Queda registro de ese borrado?
4. **Integridad:** dijeron que la traza es "solo agregar" por regla de la aplicación. ¿Un administrador con acceso a la base de datos puede modificarla? ¿Quién tiene ese acceso y cómo se probaría ante un tribunal que no se alteró?
5. **Salida del contrato:** si termina la relación, ¿puedo exportar toda la evidencia con su metadata, y en qué formato? ¿Qué pasa con nuestros datos después y en cuánto tiempo se destruyen?
6. **Responsabilidad:** ¿qué cláusula de limitación de responsabilidad manejan? Les adelanto que una limitada a un mes de servicio no la podemos aceptar.

Todo contrato lo revisa Fiscalía antes de cualquier piloto, y nada con datos reales parte sin DPA firmados. ¿Me responden por escrito con esos seis puntos?

### ATALAYA (oferente)

Rodrigo, sí, se los respondemos por escrito con los seis puntos. Adelanto lo que sé hoy, para que veas dónde hay respuesta y dónde no.

**1. Marco legal.** De acuerdo: tomamos la 21.719 y su política interna como estándar del piloto. Hoy no lo cumplimos completo. Faltan el aviso de grabación, la pantalla de derechos del titular, el procedimiento de notificación de brechas y una política aprobada de acceso y conservación. Eso entraría como requisito previo.

**2. Proveedores y entrenamiento.** No sé qué dicen los contratos de Anthropic, ElevenLabs ni Cloudflare sobre entrenamiento, ni sus países de procesamiento exactos o certificaciones. No te voy a dar una declaración verbal. Lo que sí sé es que los tres procesan fuera de Chile. Nosotros no tenemos ninguna certificación: somos un equipo con un prototipo de hackathon. Te enviaremos las cláusulas y certificaciones de cada proveedor desde su documentación contractual, para que las evalúes tú.

**3. Retención y borrado.**
- **Audio y transcripción:** quedan en la cuenta de ElevenLabs. Su retención se configura en esa cuenta, y el dato de 2 años por defecto no está confirmado.
- **Casos:** ATALAYA no tiene una función ni una pantalla para borrarlos. Hoy se haría con soporte.
- **Registro del borrado:** no sé si queda registro de un borrado en ElevenLabs. En ATALAYA, al no existir la función, tampoco existe ese registro. Queda como pendiente y como desarrollo necesario.

**4. Integridad.**
- **Quién puede modificar:** sí, quien administre la cuenta de Cloudflare puede, técnicamente, alterar los datos o desplegar código que lo haga. El «solo agregar» es una regla de la aplicación y no hay encadenamiento criptográfico ni sello de tiempo externo. Hoy no podría probarse ante un tribunal que la traza no se alteró.
- **Quién tiene acceso:** se decide en el contrato. Nuestra propuesta es que la cuenta esté a nombre de Faro Sur, con acceso de soporte para nosotros.
- **Qué faltaría:** sellado y verificación independiente, como desarrollo por definir.

**5. Salida.**
- **Lo que hay:** la jefatura puede descargar un respaldo completo en JSON (`/api/respaldo`, queda registro de quién lo pidió), la traza de cada caso en JSON y un reporte CSV.
- **Lo que no sé:** si ese respaldo cubre toda la metadata que ustedes necesitan como evidencia. Tampoco cómo se exportarían los audios desde ElevenLabs.
- **Destrucción posterior:** no hay plazo ni procedimiento definido. Cloudflare guarda 30 días de recuperación de los Durable Objects, así que eso hay que considerarlo en el plazo.

**6. Responsabilidad.** No tenemos una cláusula definida ni un contrato tipo. Anoto que una limitación a un mes de servicio no es aceptable para ustedes. Ese punto lo veríamos en la propuesta contractual, no lo puedo resolver aquí.

Entendido también: nada con datos reales sin DPA firmados ni revisión de Fiscalía. Un camino compatible sería hacer las primeras semanas solo con datos ficticios o internos, mientras se cierran contratos y requisitos.

¿Qué plazo te acomoda para recibir el documento? ¿Y a quién se lo enviamos?

### Grupo Faro Sur

Gracias por la franqueza. Dejo constancia de tres cosas.

1. Hoy no se podría probar ante un tribunal que la traza no fue alterada. Para nosotros eso es un requisito de entrada, no un detalle por resolver en el piloto. Necesito saber cómo piensan cerrar esa brecha (sello de tiempo, hash encadenado, verificación externa) y cuánto demoraría.
2. Datos ficticios, sí. Datos "internos" no, porque si incluyen propietarios, fotos de viviendas o casos reales, son datos reales y requieren DPA y base de licitud. Les pido que no los usen como atajo.
3. En el documento incluyan además:
   - la lista de subencargados;
   - el plazo de notificación de brechas;
   - quién actúa como responsable y quién como encargado;
   - la cláusula escrita de no uso de datos para entrenamiento, de cada proveedor.

Plazo: 15 días hábiles me sirve. Mándenlo a mi nombre, con copia a Macarena y a Felipe. Si no tienen mi correo corporativo, se lo hago llegar por Macarena. Nada de esto reemplaza la revisión formal del contrato por Fiscalía.

Felipe, te cedo la palabra para integraciones y seguridad técnica.

### ATALAYA (oferente)

Rodrigo, anotado. Respondo a tus tres puntos y luego le doy la palabra a Felipe.

1. **Integridad como requisito de entrada:** entendido. No es algo que se resuelva durante el piloto. Hoy no está construido ni el hash encadenado, ni el sello de tiempo, ni la verificación externa. En el documento les propondremos un enfoque concreto. La idea sería encadenar cada evento de la traza con el anterior, sellar periódicamente con una entidad externa y dejar una forma de que ustedes verifiquen por su cuenta que la cadena no cambió. No tengo un plazo serio para darte hoy, así que irá por escrito con el diseño. Tú tendrías que validar si ese mecanismo les sirve como prueba.
2. **Datos internos:** tienes razón y retiro la sugerencia. Antes de los DPA y de la base de licitud trabajaríamos solo con datos ficticios, sin casos, fotos ni propietarios reales.
3. **El documento:** incluirá los seis puntos más la lista de subencargados, el plazo de notificación de brechas, los roles de responsable y encargado, y la cláusula escrita de no entrenamiento de cada proveedor. Si un proveedor no tiene esa cláusula por escrito, lo diremos así. Lo enviaremos en 15 días hábiles a tu nombre, con copia a Macarena y Felipe. Tu correo nos lo puede hacer llegar Macarena.

Felipe, adelante. Para que priorices, esto es lo que hoy está abierto en lo técnico:
- **Sin integraciones:** no hay integración con ERP, Excel ni SharePoint; los datos entran por CSV importado a mano.
- **Sin canales salientes:** no hay correo saliente, y el adaptador de SMS y WhatsApp nunca se probó con una cuenta real.
- **Telefonía:** no hay telefonía real; hoy el agente se usa desde el navegador.
- **Acceso por rol:** se apoya en Cloudflare Access, pero no se ha probado con un Access real. Además, falta la separación por constructora y por proyecto.
- **Arquitectura:** una instalación por inmobiliaria en Cloudflare, idealmente en una cuenta a nombre de Faro Sur.

Parte por lo que más te preocupe.

### Grupo Faro Sur

Hola, soy Felipe. Parto por lo que más me pesa, que es mantener esto con un equipo de 4 y un integrador externo en seguridad.

1. **SSO:** hoy dependen de Cloudflare Access sin probar con uno real. ¿Se puede conectar con nuestro Entra ID (OIDC o SAML) para que los usuarios entren con su cuenta Microsoft 365? ¿Y cómo se dan de baja los usuarios cuando alguien deja la empresa?
2. **API:** ¿tiene API documentada (REST, OpenAPI) o solo CSV y el respaldo JSON? Necesito saber si Planok o Softland podrían leer o escribir casos sin pasar por una importación manual.
3. **Planok:** ya tenemos el módulo de postventa contratado. ¿Cómo convivirían los dos sin duplicar el registro?
4. **Operación:** una instalación por inmobiliaria en Cloudflare significa que alguien tiene que desplegar y actualizar. ¿Quién lo hace, con qué frecuencia, y qué pasa si falla un despliegue un viernes en pleno invierno? ¿Hay ambientes separados de prueba y producción?
5. **Continuidad:** ¿qué pasa si ustedes dejan de existir? Son un equipo de hackathon, y necesito saber si tendríamos el código, la documentación y la capacidad de mantenerlo nosotros.

### ATALAYA (oferente)

Felipe, gracias. Voy punto por punto, separando lo que existe de lo que no.

**1. SSO con Entra ID**
- **Lo que hay:** Cloudflare Access permite entrar con cuentas de Microsoft 365, Google Workspace o un código por correo. El Worker verifica el token de Access, y el rol sale de una lista de correos y dominios. Si un correo está en la lista, ese correo exacto prevalece sobre la regla del dominio.
- **Lo que no está probado:** solo lo probamos con claves propias, nunca con un Access real ni con Entra ID. No sé si la conexión sería por OIDC o SAML. Lo confirmo por escrito.
- **Bajas:** quién pasa Access se administra en Cloudflare Zero Trust, sin desplegar. Pero la lista de roles vive en la configuración, y cambiarla exige editarla y volver a desplegar.
- **Lo que tengo que validar:** supongo que una cuenta deshabilitada en Entra ya no podría entrar, pero lo tenemos que verificar. Además, los subcontratistas sin cuenta entran con enlaces firmados que vencen a los 30 días. No sé si hoy se pueden revocar antes, así que lo dejo como pendiente.

**2. API**
- No hay API documentada ni especificación OpenAPI.
- Hay endpoints HTTP: el respaldo JSON, el reporte CSV y los webhooks de las tools, que usan un secreto compartido. No están pensados para que un sistema externo lea o escriba casos.
- Las credenciales para integraciones máquina a máquina (service tokens) están en la lista de pendientes.
- Hoy ni Planok ni Softland podrían leer o escribir casos sin una importación manual.

**3. Convivencia con Planok**
Hoy no hay ninguna integración. Para no duplicar el registro, hay que definir una sola fuente de verdad. Lo que nos parece más razonable, como propuesta, es esto:
- ATALAYA haría la entrada del caso, el filtro y la coordinación.
- Planok seguiría siendo el registro oficial y recibiría cada caso.

Eso depende de lo que permita la API de Planok, que no conozco. Necesitaríamos saber si la tienen contratada y qué expone.

**4. Operación y despliegues**
- **Quién despliega:** nosotros, como proveedor, cliente por cliente. Antes de cada despliegue corre una verificación automática con 372 pruebas.
- **Frecuencia:** no está definida. Iría en el acuerdo de soporte.
- **Si algo falla un viernes:** `wrangler rollback` vuelve a la versión anterior en segundos. La jefatura puede pausar todo o volver a modo observación, y restaurar una regla anterior, sin desplegar. Las reglas de negocio no requieren despliegue.
- **Si se cae el agente:** el desvío «si no contesta» devolvería la llamada a una persona. Esto es una propuesta y no está probado.
- **Ambientes separados:** no hay un ambiente de prueba y otro de producción documentados. Para ustedes sería un requisito, y lo incluiríamos en la propuesta.
- **Soporte documentado:** la jefatura maneja pausas, reglas e importaciones, nosotros la configuración, la telefonía y la recuperación, y se agrega un contacto de emergencia.

**5. Continuidad**
- **Código:** el repositorio es público, en TypeScript, sobre Cloudflare, sin otra base de datos. Hay documentación, aunque en partes está desactualizada (por ejemplo, el número de pruebas).
- **Infraestructura:** si la cuenta de Cloudflare y la de ElevenLabs están a nombre de Faro Sur, la infraestructura y los datos quedan con ustedes.
- **Mantenerlo ustedes:** es posible, pero requiere conocer Workers, Durable Objects y la configuración de ElevenLabs. No quiero minimizar ese esfuerzo para un equipo de 4.
- **Licencia y depósito del código:** no tengo claro qué licencia tiene el repositorio. Esto y un eventual depósito del código (escrow) los vemos en el contrato.

Propongo incluir todo esto como anexo técnico en el mismo documento de 15 días hábiles. Para eso me ayudaría saber dos cosas:
- ¿Tienen acceso a la API de Planok y qué módulos usan?
- ¿Su integrador de seguridad tendría que auditar el código antes del piloto?

### Grupo Faro Sur

Gracias, Felipe acá. Sobre tus dos preguntas:

**Planok:** tenemos el módulo de postventa contratado, renovado hasta marzo de 2027, pero se usa a medias. No sé qué API expone ni si la tenemos habilitada en nuestro plan. Lo reviso con el proveedor y te lo confirmo. Dejaría la integración como hipótesis hasta saberlo, porque no quiero que el diseño dependa de algo que no verifiqué.

**Integrador:** sí, tendría que revisar la arquitectura antes de cualquier piloto con datos reales, porque la seguridad está externalizada en ellos. Con un prototipo sin certificación, además, nos van a pedir evidencia: pentest o al menos una revisión del código, y cómo se gestionan secretos y accesos. Eso alarga los plazos y habría que contarlo.

Dos cosas más para el anexo técnico:
- Necesito saber cómo se bloquea el acceso de inmediato cuando alguien se va. Una lista de roles que exige redeploy no me sirve. Los enlaces firmados de 30 días sin revocación tampoco, y eso lo quiero resuelto por escrito.
- Un ambiente de pruebas separado es requisito, no deseable. Y sobre continuidad, quiero saber quién, aparte de ustedes, podría mantener esto si el equipo se disuelve. Con 4 personas no puedo asumir un stack que nadie en Concepción conoce.

### ATALAYA (oferente)

Felipe, anotado. Sobre lo nuevo:

**Baja inmediata de un usuario**
- **Cómo funciona hoy:** quién pasa Cloudflare Access se administra en Zero Trust, sin desplegar. Si se saca a una persona de Access, o se deshabilita su cuenta en Entra ID, en principio ya no debería entrar, aunque siga en la lista de roles. No lo hemos probado con un Access real, así que irá en el anexo como algo a verificar, no como un hecho.
- **Propuesta, no construido:** sacar la lista de roles de la configuración y llevarla a datos que la jefatura o TI editen sin desplegar. Así la baja se haría en un solo paso y quedaría registrada.
- **Enlaces firmados:** hoy vencen a los 30 días y no tengo constancia de que se puedan revocar antes. La propuesta es una lista de revocación que se revise en cada acceso y un vencimiento más corto, definido por ustedes. En el anexo diremos cuál es el estado real.

**Ambiente de pruebas:** entendido como requisito. Hoy no existe uno documentado. Lo incluiremos en la propuesta con su diseño: una instalación separada, con datos ficticios, por donde pase cada cambio antes de producción.

**Revisión del integrador:** ATALAYA nunca ha tenido un pentest ni una revisión externa del código. Lo diremos así y contaremos ese tiempo en el plan. Como el repositorio es público, su integrador puede empezar a revisar la arquitectura y el manejo de secretos desde ya, sin datos de Faro Sur. Eso no reemplaza el pentest, pero adelanta trabajo.

**Quién más podría mantenerlo:** no conozco hoy a nadie en Concepción que trabaje con este stack. No voy a inventar un respaldo. Lo que podemos ofrecer, como propuesta:
- documentación de operación actualizada;
- un traspaso formal a su equipo o a su integrador;
- un depósito del código en el contrato.

El stack es TypeScript sobre Cloudflare, que es tecnología estándar y no un desarrollo cerrado nuestro. Pero tienes razón: con 4 personas, eso no basta como garantía.

**Resumen del documento de 15 días hábiles:**
- **Legal (Rodrigo):** los seis puntos más los cuatro que agregó.
- **Integridad de la traza:** el diseño propuesto y su plazo.
- **Anexo técnico (Felipe):** SSO con Entra ID, baja inmediata y revocación de enlaces, API, convivencia con Planok como hipótesis, despliegues, ambiente de pruebas y continuidad.
- **Operación (Macarena):** separación por constructora y estado «causa en disputa», con responsable interino y plazo de escalamiento desde el día uno.
- **Pendiente técnico:** cómo se comporta un segundo cierre sobre la misma visita.

**Pendientes de ustedes, cuando puedan:**
- volumen mensual y porcentaje de casos sensibles;
- estructura del Excel, sin datos de propietarios;
- mezcla de Android y iPhone;
- API de Planok;
- visto bueno para acompañar visitas como observadores.

Mientras tanto, si les sirve, podemos hacer una sesión con la demo y datos ficticios para Macarena, los ejecutivos y su integrador. Así ven el flujo completo antes de decidir nada.

### Grupo Faro Sur

Gracias, el resumen calza con lo que conversamos. Acepto la sesión de demo con datos ficticios. Yo llevaría a las tres ejecutivas y a un par de inspectores, mejor uno de los más escépticos, porque su reacción nos dirá más que la de los entusiastas. Felipe verá si suma a su integrador.

Les dejo tres cosas claras para que no haya falsas expectativas:

1. **Terreno es condición.** Sin fotos capturadas desde la app, acta firmada y trabajo offline, ATALAYA no resuelve el problema de fondo. Un piloto solo con entrada del caso y solicitud a la constructora nos serviría de aprendizaje, pero no lo veo como solución. Prefiero que el documento incluya el levantamiento de terreno con una estimación por escrito.
2. **Nuestro ciclo es largo.** Piloto en un proyecto, informe de Fiscalía y comité de gerentes. Cuenten con varios meses, y con que Rodrigo tiene poder de veto en la práctica.
3. **Pehuén.** No va a entrar a una bandeja sin avisos. Antes de cualquier piloto con ellos, el correo saliente y la separación por constructora tienen que estar resueltos.

Mis pendientes son el volumen mensual y el porcentaje de sensibles, la estructura del Excel sin datos de propietarios y la visita con inspectores como observadores. Los confirmo cuando hable con Fiscalía y con el equipo. Felipe verá lo de Android/iPhone y Planok.

Quedamos a la espera del documento a 15 días hábiles. Gracias por la transparencia, que en esta reunión pesó más que la demo.
