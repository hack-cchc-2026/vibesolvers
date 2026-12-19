# Reunión con Grupo Habitacional Raulí

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/raul-habitacional.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:45:20.419Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas, gracias por el tiempo. Les escribe el equipo VibeSolvers. Desarrollamos ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz y le explica lo básico con el manual de la vivienda. Además, registra el caso y arma una solicitud justificada para la constructora.

Lo construimos en la Hack CChC 2026. Hoy es un prototipo que funciona de punta a punta con datos ficticios. No tiene todavía clientes ni pilotos en operación.

Antes de mostrarles nada, me gustaría entender cómo trabajan ustedes en Grupo Habitacional Raulí:

- ¿Con quién estoy hablando y qué rol tienes en la postventa?
- ¿Cómo les llegan hoy los reclamos (teléfono, correo, WhatsApp, un portal) y quién los recibe?
- Más o menos, ¿cuántos proyectos tienen en garantía y cuántos reclamos manejan al mes?
- ¿Dónde sienten que se les traba más el proceso: en atender, en diagnosticar, en coordinar con la constructora y los subcontratistas, o en el seguimiento?

Con eso les cuento qué partes de ATALAYA les podrían servir y cuáles no.

### Grupo Habitacional Raulí

Héctor Sandoval, subgerente de Calidad y Postventa de Raulí. Llevo 23 años en la empresa, la mayoría en terreno, así que cuéntenme sin rodeos.

Los reclamos llegan por todos lados: un fono fijo en Talca que en invierno colapsa, un correo genérico, el WhatsApp personal de los supervisores, visitas a la sala de ventas y también por dirigentes de comités, el SERVIU o la municipalidad. Dos administrativas en Talca los pasan a un Excel por región.

Tenemos unas 19.000 viviendas dentro de garantía, en 14 proyectos en ejecución y más de 60 conjuntos entregados. Entran unas 7.000 solicitudes al año, y de mayo a agosto se concentra más de la mitad.

Donde más se nos traba es en el seguimiento y en coordinar con los subcontratistas. Sin registro no sé qué se hizo ni cuándo.

Antes de que muestren nada: dicen que atiende "por voz" y que es un prototipo con datos ficticios, sin clientes. ¿Esto lo va a usar un técnico en terreno en un block de Lampa sin señal? ¿Y quién lo ha probado con una constructora de vivienda social, no con una inmobiliaria de Las Condes?

### ATALAYA (oferente)

Gracias, Héctor. Le respondo sin rodeos las dos preguntas.

**¿Lo usa un técnico en un block de Lampa sin señal?** Hoy no. La voz es para el propietario que llama, no para el técnico. La parte del técnico (confirmar la hora, ver la orden y cerrar la visita corrigiendo lo que dijo el agente) son páginas web que necesitan conexión. No hay modo sin señal. La orden de trabajo sí se puede imprimir o descargar antes de salir, pero el cierre exige conectarse después. Además, la llamada al técnico para coordinar la hora hoy suena en una página web, no en su celular. Esa parte está simulada. Si el trabajo sin señal es requisito para ustedes, tendría que ser un desarrollo nuevo, y se lo planteo así: como algo que no existe.

**¿Quién lo ha probado con vivienda social?** Nadie. No se ha probado con ninguna constructora real, ni de vivienda social ni de Las Condes. Además, los datos de la demo son de edificios en altura, y hay un límite concreto que les toca: el sistema solo acepta unidades con número de 2 a 5 dígitos. Si sus conjuntos usan «Block C depto 32» o «Casa 3B», eso hoy no pasa la validación y habría que adaptarlo.

Donde sí creo que les puede servir es en lo que usted dijo que más le duele: el seguimiento. Cada caso queda con una línea de tiempo donde se ve quién hizo qué, cuándo y con qué regla. La constructora acepta o declina en su bandeja, y quien va a terreno confirma o corrige el diagnóstico al cerrar la visita. En cuanto al fono de Talca, un desvío «si no contesta» haría que el agente tome solo las llamadas que hoy se pierden en invierno. Eso está documentado como propuesta y no está probado con telefonía real.

Para ver si tiene sentido, necesito entender tres cosas:
- ¿Raulí construye sus propios proyectos o trabaja con constructoras externas? ¿Los subcontratistas responden a ustedes directamente?
- ¿Cómo identifican hoy las viviendas en ese Excel (block, casa, letra)?
- De las 7.000 solicitudes, ¿qué parte cree usted que se resuelve explicando algo, sin visita, y qué parte termina en terreno?

### Grupo Habitacional Raulí

Construimos con constructora propia. Subcontratamos las especialidades: gasfitería, eléctrica, ventanas, techumbre y pintura. Los subcontratistas responden a nosotros en teoría, en la práctica por teléfono y cuando quieren.

En el Excel va la dirección tal como la dio el propietario: "Block C depto 32", "Casa 3B", "Pasaje Los Aromos 145". Es un desorden. Si su sistema no acepta eso, no sirve para el 60 % de lo que entregamos, que son casas pareadas y blocks DS 49.

Sobre cuánto se resuelve sin visita, no tengo el dato, y eso es parte del problema. A ojo, la condensación y el moho en invierno son muchos casos, y buena parte es ventilación y uso. Pero ojo: si el agente le dice a un vecino "es mal uso" y el problema era de diseño, me meto en una pelea con el comité y con el SERVIU. ¿Quién responde por esa explicación?

Otra cosa: mis propietarios usan WhatsApp, no llaman a un agente de voz. ¿Eso lo atiende o solo es voz?

### ATALAYA (oferente)

Héctor, voy por partes.

**Direcciones.** Si el 60 % son casas pareadas y blocks, hoy el sistema no les sirve tal como está. El archivo de unidades tiene columnas de proyecto, torre y unidad, y la unidad debe ser un número de 2 a 5 dígitos. «Block C depto 32» quizás cabría como torre C, unidad 32, pero eso tengo que confirmarlo y se lo dejo como pendiente. «Casa 3B», un depto de un solo dígito o «Pasaje Los Aromos 145» no pasan. Adaptarlo es un desarrollo que no está hecho, y no le doy plazo en esta reunión.

**¿Quién responde por la explicación de mal uso?** La inmobiliaria, siempre. Dentro de Raulí, el dueño del sistema sería su jefatura de postventa. El diseño se cuida de lo que usted plantea así:

- El agente no concluye «mal uso» ni pregunta en tono acusatorio. Solo cuenta lo que la propia persona reconoce, por ejemplo «no ventilo».
- La cobertura siempre se comunica como «preliminar, pendiente de revisión». Nunca dice «no lo cubre» ni culpa a nadie.
- La presencia de hongos es una de las señales que, según las reglas, justifican una visita. Si la persona reconoce mal uso pero la falla sigue después de la orientación, el caso va a revisión humana.
- Quien va a terreno confirma o corrige la causa (construcción, mal uso o mantención), y lo corregido es lo que vale en todo el sistema.

Igual le advierto el riesgo: el agente sí da el consejo de ventilar y el modelo habla con frases libres. Por eso el plan parte en observación, con su equipo revisando cada caso. Para vivienda social en invierno, podríamos además ajustar la regla para que ningún caso de humedad se marque como mal uso sin revisión de una persona. Eso es una propuesta.

**WhatsApp.** Aquí estamos débiles y prefiero que lo sepa ahora:

- Hay un chat web con aspecto de WhatsApp, pero no es WhatsApp. Pide fotos y una IA revisa si muestran el daño, como apoyo para una persona.
- Existe la conexión técnica para que los WhatsApp que lleguen entren al caso, pero nunca se ha probado con una cuenta real y requiere verificar la empresa en Meta, lo que toma días o semanas.
- Las respuestas de su equipo hoy no salen por WhatsApp.

Lo más maduro es la voz, que serviría para el fono de Talca en invierno.

Una pregunta para ver si hay un piloto posible: ¿tienen algún conjunto entregado de departamentos en block con numeración simple, idealmente con harta humedad en invierno, donde podamos partir mientras se resuelve el tema de las casas?

### Grupo Habitacional Raulí

Se agradece que lo diga así, pero llevo tres respuestas y van tres cosas que "no existen": sin señal, WhatsApp y direcciones de casas. De lo que me dijo, lo único maduro es la voz, y mis vecinos no llaman, escriben.

Piloto: en Puente Alto tenemos Parque Cordillera, DS 19, 4 torres y 448 deptos, con numeración corrida tipo 101 o 1204. Ahí el límite de 2 a 5 dígitos no molestaría. Ojo que los reclamos de áreas comunes los manda una administradora por correo, y eso tendría que resolverlo.

Para mí hay dos cosas que definen si seguimos: ¿detecta que la misma vivienda reclamó tres veces por lo mismo, aunque cada vez lo registren como caso nuevo? ¿Y dónde quedan guardados los datos de los propietarios (fotos dentro de las casas, RUT), quién tiene acceso y puedo exportarlo todo si les doy las gracias?

### ATALAYA (oferente)

Héctor, tiene razón en el balance: la voz es lo más maduro, y si sus vecinos escriben, eso pesa. Lo retomo al final. Parque Cordillera sí calza con el límite de numeración. Voy a sus dos preguntas.

**¿Detecta que la misma vivienda reclamó tres veces?** Sí, con matices:
- La lógica marca una unidad cuando tiene 2 casos en 90 días, aunque cada uno haya entrado como caso nuevo. El umbral es configurable.
- No sé si exige que sean por el mismo problema o cuenta cualquier reclamo de esa unidad. Se lo confirmo después de la reunión.
- También detecta focos: 4 o más casos del mismo tipo en 45 días en pisos seguidos. Si comparten vertical, apunta al shaft. En un DS 19 con humedad en invierno eso le serviría.
- Funciona porque el agente valida torre y unidad contra su catálogo. Así «1204» es siempre la misma vivienda, no texto libre como en el Excel.
- Solo cuenta lo que entra por ATALAYA. Su historial en Excel no se carga y no conozco una pantalla para que las administrativas ingresen a mano los casos de otros canales. Lo dejo como pendiente.
- Está probado con datos ficticios, no con casos reales. Además, hoy el panel mezcla un historial ficticio de demo, y hay que sacarlo antes del piloto.

**¿Dónde quedan los datos?**
- **RUT:** no se pide. El reclamo guarda nombre, teléfono, proyecto, unidad y el problema.
- **Casos, chat y fotos:** en Cloudflare, idealmente en una cuenta a nombre de Raulí. Cada inmobiliaria tiene su propia instalación, separada de otras.
- **Audio y transcripción:** en ElevenLabs. ATALAYA guarda solo un resumen corto.
- **Revisión de fotos:** las fotos se envían a Anthropic solo para revisarlas.
- **Fuera de Chile:** todos estos proveedores procesan fuera del país. Antes de operar hacen falta contratos de encargo con cada uno, una política de conservación y el aviso de grabación al inicio de la llamada, que hoy no está.

**¿Quién tiene acceso?** Su gente entra con su cuenta corporativa y un rol. Esto está probado en laboratorio, no con su sistema de acceso real. Un límite: no hay separación por proyecto, así que un ejecutivo ve todos los proyectos.

**¿Puede exportarlo todo?** Su jefatura descarga un respaldo completo en JSON, y queda registrado quién lo pidió. Si las cuentas están a nombre de Raulí y nos da las gracias, los datos se quedan con ustedes. Lo que no existe es una pantalla para los derechos del titular (por ejemplo, borrar los datos de un propietario): hoy eso se hace con soporte.

**Áreas comunes:** el sistema no lee correos. La administradora tendría su propio acceso para ver incidentes y confirmar antecedentes, pero no hay forma de que su correo entre solo. Habría que acordar cómo resolverlo en el piloto.

Propuesta concreta: Parque Cordillera, partiendo en modo observación. El agente atiende y registra, pero nada sale sin que su equipo lo revise. Medimos cuántos casos de humedad se resuelven explicando y cuántas repeticiones aparecen. ¿Sabe más o menos qué parte de los reclamos de ese conjunto llega hoy por teléfono y qué parte por WhatsApp a los supervisores? Con eso vemos si la voz sola alcanza para que el piloto valga la pena.

### Grupo Habitacional Raulí

Del porcentaje por teléfono o WhatsApp en Parque Cordillera no tengo el dato, y es el problema de fondo. Los residentes escriben a los supervisores o al dirigente, y lo de áreas comunes llega por correo de la administradora. Con el Excel solo podría darle un cálculo a ojo, y creo que sería más WhatsApp que fono. Si el piloto es solo voz, no sé si vale la pena.

Lo que sí me sirve de ese conjunto es la línea de tiempo: me falta justamente el registro de una reparación que hicimos ahí y hoy no puedo probarla. Eso pesa más para mí que la voz.

Me preocupa que los datos queden en proveedores fuera de Chile. Eso lo tiene que ver nuestra gerente legal, y yo no le llevo nada sin los contratos de encargo y la política de conservación escritos. Además, quien decide en terreno es el gerente de Construcción, y a él no le digo "prototipo sin señal" y que se convenza.

Si ordenan esto en un papel, con lo que existe, lo que no existe y lo que cambiaría para casas y WhatsApp, lo reviso con mi gente. Tengo hasta marzo para algo así y no después, porque en invierno no toco nada.

### ATALAYA (oferente)

Héctor, de acuerdo: se lo ordenamos en un documento. Se lo agradezco, porque es lo que corresponde antes de pedirle que lo lleve a su gente.

Tengo que corregir algo antes, porque toca lo que más le interesa. La línea de tiempo registra lo que entra por ATALAYA desde que empieza a operar. **No recupera la reparación que ya hicieron en Parque Cordillera.** Si ese registro no existe hoy, el sistema no lo va a reconstruir. Lo que sí haría es que la próxima vez quede todo: quién lo pidió, a quién se derivó, qué aceptó o declinó la constructora, quién fue y qué corrigió al cerrar.

El documento incluiría:
- **Lo que existe y está probado** con datos ficticios: el registro y la línea de tiempo, las reglas de garantía, la bandeja de la constructora, el cierre con corrección y la detección de repeticiones y focos.
- **Lo que está simulado o pendiente:** la telefonía real, la llamada al técnico, WhatsApp vía Twilio y el acceso con sus cuentas.
- **Lo que no existe:** el trabajo sin señal, las direcciones de casas y pasajes, las respuestas por WhatsApp, la lectura del correo de la administradora y la separación por proyecto. Para cada punto pondremos qué cambiaría como propuesta, sin plazo comprometido.
- **Lo que hay que corregir antes de usarlo con propietarios reales,** por ejemplo el aviso de grabación y sacar los datos de la demo.
- **Para su gerente legal:** qué datos se guardan, en qué proveedor y en qué país, y qué contratos de encargo hacen falta con ElevenLabs, Anthropic, Cloudflare y Twilio. Esos contratos se firman con cada proveedor, así que le entregaríamos la lista y los términos que hay que conseguir, no contratos ya firmados. También iría un borrador de política de conservación para que ella lo revise.
- **Una página para el gerente de Construcción:** qué cambiaría para sus supervisores y subcontratistas en el piloto, y qué no.

Sobre marzo le adelanto algo con honestidad: el piloto propuesto dura de 4 a 6 semanas, pero antes hay ajustes al código cuyo plazo todavía no está estimado. Si además quieren WhatsApp, la verificación en Meta toma días o semanas y conviene iniciarla temprano. En el documento le diremos qué cabe antes de mayo y qué no. No le voy a prometer que todo esté listo.

Dos preguntas para armarlo bien:
1. ¿Se lo mando a usted o también directamente a la gerente legal?
2. ¿Prefiere que el piloto se plantee con la línea de tiempo como objetivo principal y la voz como canal secundario? Así reflejaríamos lo que de verdad le importa.

### Grupo Habitacional Raulí

Mándemelo a mí primero. Yo se lo paso a Paula Henríquez, la gerente legal, cuando lo haya leído. Si le llega directo de ustedes sin que yo lo conozca, me pone en una mala posición.

Sí, planteen el piloto con la línea de tiempo como objetivo y la voz como canal secundario. Pero pongan clara la condición: sin WhatsApp, o sin una alternativa creíble para el residente que escribe, yo no puedo defender que el piloto represente a mis vecinos.

Quiero que el documento traiga dos respuestas que quedaron pendientes: si la reincidencia exige el mismo problema o cuenta cualquier reclamo de la unidad, y si "Block C depto 32" pasa la validación.

Estamos a 19 de diciembre y mi plazo es marzo, así que sean realistas con lo que alcanza. Prefiero un "esto no llega" a una promesa que se caiga en terreno. Con las tablets de 2019 ya tuvimos suficiente.

Mándenlo cuando lo tengan y lo reviso con mi gente. Gracias por decirlo sin maquillaje.
