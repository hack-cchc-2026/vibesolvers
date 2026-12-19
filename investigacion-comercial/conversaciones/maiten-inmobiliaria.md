# Reunión con Inmobiliaria Maitén

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/maiten-inmobiliaria.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 12 mensajes · inicio 2026-12-19T18:48:39.677Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

¡Hola! Muchas gracias por el espacio. Somos VibeSolvers, el equipo que desarrolló ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz y registra el caso. La garantía y la urgencia las deciden reglas, no la IA, y el sistema arma la solicitud justificada para la constructora. Todo lo que compromete a la empresa pasa por una persona de su equipo.

Desde ya les cuento algo para ser transparentes: ATALAYA es un prototipo que construimos esta semana en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no lo usa ninguna inmobiliaria en operación. Por eso, si tiene sentido para ustedes, lo que buscamos es partir con un piloto acotado.

Antes de contarles más, me gustaría entender cómo trabajan. ¿Con quién tengo el gusto y qué rol tienes en Maitén? ¿Cómo les llegan hoy los reclamos de postventa (teléfono, correo, WhatsApp, algún portal)? ¿Cómo coordinan después con la constructora y los subcontratistas? ¿Dónde sienten hoy que más se les traba el proceso?

### Inmobiliaria Maitén

Hola, soy Carolina Vergara, jefa de Postventa en Inmobiliaria Maitén. Somos una inmobiliaria de unos 450 deptos al año, clase media y media-alta, en Santiago y Rancagua.

Los reclamos llegan por todos lados: más de la mitad por correo y formulario web, y un cuarto por WhatsApp a los celulares de los coordinadores, que no es oficial pero es lo que hay. El resto, teléfono en horario de oficina, administraciones de edificio y, desde hace un par de años, cartas de abogados. Todo termina en un Excel de 31 columnas.

Después el inspector visita, clasifica, y yo reenvío por correo a la constructora, que lo pasa al subcontratista, que a menudo responde "mal uso". Ahí se me traba: no hay trazabilidad ni evidencia fechada, y terminamos pagando reparaciones que deberían cobrarse a otros.

Antes de seguir: dicen que es un prototipo con datos ficticios. ¿Qué tienen hoy funcionando de verdad y qué es maqueta? Y mi gran duda: si la constructora no entra a su plataforma, ¿qué pasa?

### ATALAYA (oferente)

Gracias, Carolina, muy clara la foto. Voy directo a tus dos preguntas.

**Qué funciona hoy de verdad (probado con datos ficticios, con 372 pruebas automáticas):**
- El agente de voz que atiende, diagnostica, consulta el manual y registra el caso solo con datos que la persona confirmó.
- Las reglas del art. 18 (partida, vigencia, quién va a terreno, urgencia), el filtro antes de la constructora y la bandeja donde ella acepta, pide antecedentes o declina con motivo.
- La agenda, el cierre de visita con auditoría y la traza de cada caso con fecha, actor y regla.
- Un chat web con revisión de fotos.

**Qué es simulación o falta:**
- El propietario habla desde el navegador, no por teléfono.
- La llamada al técnico suena en una página web, no en su celular.
- No hay correo saliente ni SMS o WhatsApp reales: el adaptador existe, pero nunca se probó con una cuenta real.
- No hay integración con ERP: los datos se cargan por planillas CSV.
- Algo importante para ustedes: ATALAYA hoy **no recibe reclamos por correo ni por formulario web**, que es más de la mitad de lo que les llega. Eso sería un desarrollo a conversar, no algo hecho.

**Si la constructora no entra:** hoy el aviso de nueva solicitud no le llega a nadie, porque no hay envío de correo. La constructora tiene que entrar a mirar su bandeja. Si no responde en 24 horas, se genera una alerta interna a un ejecutivo, el reclamo sigue abierto y nunca se agenda al subcontratista sin su aceptación.

Para un piloto veo dos caminos. Uno es darle acceso con un código que le llega al correo, sin necesidad de cuenta corporativa. El otro, que sería una propuesta de desarrollo, es construir el aviso por correo. Un límite que no quiero esconder: hoy todas las cuentas de constructora ven todas las solicitudes, sin separar por empresa.

Sobre el «mal uso», ahí sí creo que aportamos. El mal uso solo cuenta si la propia persona lo reconoce, y cada hecho queda marcado como declarado, comprobado o inferido. Además, el técnico que visita confirma o corrige la causa, y esa corrección queda auditada con fecha. Así hay evidencia fechada para discutir con el subcontratista, aunque la carga de contratos para calcular retenciones aún no está construida.

Dos preguntas: ¿con cuántas constructoras trabajan hoy? ¿Y crees que la de un edificio piloto aceptaría revisar una bandeja web, aunque sea al principio?

### Inmobiliaria Maitén

Tenemos tres constructoras activas: Llanquihue, Edifica Sur y Andalué. Esta última está en reorganización judicial y ya no contesta ni correos, así que ahí una bandeja web no cambia nada. Edifica Sur ya dijo que no usará "plataformas de la inmobiliaria". Con Llanquihue podría haber conversación, pero no te lo aseguro.

Y me preocupa lo que dijiste: que todas las constructoras vean todas las solicitudes sin separar por empresa. Eso es un no rotundo para mí. Ninguna va a ver los casos de otra, y yo tampoco quiero exponer información de proyectos ajenos.

Mi condición mínima es que la constructora reciba un correo con un link y pueda responder sin crear cuenta. Si eso no existe, no me sirve para pelear con ellas.

Otra cosa: lo que más necesito es un expediente por caso, con fecha, foto y notificación formal con acuse de recibo, que sirva para cobrar boletas de garantía. ¿Eso lo generan hoy, exportable en PDF o similar? ¿Y dónde quedan alojados los datos?

### ATALAYA (oferente)

Entiendo, Carolina, y prefiero decírtelo claro: **hoy ATALAYA no cumple tus dos condiciones mínimas.**

**Separación por constructora:** no está construida. Para un piloto con datos reales tendríamos que desarrollarla antes, y me parece correcto que sea un requisito.

**Correo con link para responder sin cuenta:** tampoco existe. Lo que sí hay son enlaces firmados que vencen a los 30 días y abren solo lo de esa persona, pero hoy se usan para la orden del técnico y el chat del propietario. Tu condición se lograría combinando tres cosas: esos enlaces, la bandeja de la constructora filtrada por empresa y el envío de correo. Sería un desarrollo, no algo hecho.

**Expediente por caso:** hoy existen las piezas, pero no el documento:
- **Traza del caso:** una línea de tiempo que solo agrega eventos, nunca los edita. Cada evento indica fecha, quién actuó y con qué regla. Se exporta en JSON.
- **Solicitud a la constructora:** incluye los antecedentes marcados como declarado, comprobado o inferido.
- **Fotos del chat:** quedan con su revisión.
- **Cierre del técnico:** si corrige la causa, queda registrado el valor del agente y el valor corregido.
- **Orden de trabajo:** es imprimible.

Lo que no existe:
- un PDF consolidado del expediente;
- la notificación formal con acuse de recibo. Ni siquiera hay confirmación de entrega de mensajes.

Si ese expediente serviría para cobrar una boleta de garantía es una pregunta para su abogado, no para mí. Nunca lo hemos probado en una disputa.

**Dónde quedan los datos:**
- Casos, agenda, traza y chat quedan en Cloudflare, en una instalación propia de Maitén que puede estar a nombre de ustedes.
- El audio y la transcripción de las llamadas quedan en ElevenLabs.
- Las fotos pasan por Anthropic para revisarlas.
- Todo se procesa fuera de Chile. Por eso hacen falta contratos de encargo de datos con cada proveedor. Hoy rige la Ley 19.628, y la 21.719 se postergó al 15 de octubre de 2027.

Mi propuesta honesta: si les interesa, definimos un piloto con Llanquihue, si acepta. Antes de partir habría que construir, como requisitos:
1. la separación por constructora;
2. el correo con link para responder sin cuenta;
3. el expediente exportable con acuse.

No te puedo dar plazos hoy. Los dejaríamos escritos en la propuesta, junto con los ajustes que ya sabemos que faltan antes de operar con propietarios reales, como el aviso de grabación.

Para dimensionar ese expediente, ¿me compartes qué exige hoy su abogado o la constructora para hacer efectiva una boleta? ¿Fecha cierta, firma, algún formato de carta? Y una pregunta más: ¿cuántos casos al mes terminan hoy en disputa por «mal uso»?

### Inmobiliaria Maitén

Mi abogada pide, por cada caso: fecha de recepción del reclamo, fecha de visita, notificación formal a la constructora y su respuesta. Con eso armamos el expediente de Mirador Florida, donde hay 212 observaciones y una boleta de garantía por cobrar. El Excel nos costó tres semanas de un coordinador. Formato de carta o firma no te lo sé decir, eso se lo consulto a ella. Lo que sí tengo claro es que fecha cierta y evidencia previa a la disputa son lo que más pesa.

Lo del "mal uso" no te lo puedo cuantificar, porque no medimos reincidencia ni causa final. Solo contamos casos abiertos y cerrados por mes, y a mano. Eso también es parte del problema.

Tengo tres dudas:
1. El piloto lo veo difícil con Llanquihue sola, y no tengo cómo asegurártelo. ¿Se puede usar solo del lado interno, para registrar visitas con fecha y foto y armar el expediente, aunque la constructora lo reciba por correo?
2. Con datos reales fuera de Chile necesito saber qué contratos de tratamiento firmarían, porque nuestro fondo lo va a exigir.
3. ¿Cómo cobran? Tuvimos una mala experiencia con un software que cobraba por usuario y obligaba a las constructoras a pagar licencia.

### ATALAYA (oferente)

Carolina, vamos por partes.

**1. ¿Solo del lado interno? Sí, y creo que es un mejor punto de partida que depender de Llanquihue.** El modo observación está hecho para eso: el sistema registra todo, pero no le envía nada a nadie. Esto es lo que ya cubre lo que pide tu abogada:
- **Fecha de recepción:** queda en la traza cuando se registra el caso.
- **Fecha de visita:** queda en la agenda y en la orden de trabajo.
- **Fotos:** el técnico las sube por su chat.
- **Cierre:** el inspector confirma o corrige la causa (falla de construcción, mal uso o falta de mantención), queda auditado con fecha y, si no se resolvió, el caso se reabre.

Eso además responde a lo que no están midiendo hoy. El panel cuenta la causa final por partida y por subcontratista, y detecta las unidades que repiten reclamo.

Lo que falta, para que lo sepas antes de decidir:
- **Notificación y respuesta de la constructora:** si se las mandan desde su correo, hoy no hay cómo registrarlas en el caso como evidencia. Habría que desarrollar ese registro. Las alternativas a mano mezclarían quién hizo qué en la traza, y eso le restaría valor justamente como prueba.
- **Correo y formulario web:** como te dije, hoy no entran. No tengo claro si un ejecutivo puede cargar un caso a mano; lo verifico y te respondo.
- **Panel:** hoy mezcla un historial ficticio de la demo, y habría que sacarlo antes de usarlo con casos reales.
- **Fecha cierta:** que la marca de tiempo del sistema sirva como «fecha cierta» es pregunta para tu abogada.
- **Mirador Florida:** no les prometo cargar las 212 observaciones históricas. Hoy los CSV cargan proyectos, unidades y equipo, no casos antiguos.

**2. Contratos de tratamiento.** Los que corresponden son con Cloudflare (casos y traza), ElevenLabs (audio y transcripción) y Anthropic (modelo y fotos). Con Twilio, solo si usan SMS o WhatsApp, y en un piloto interno no haría falta. Las cuentas pueden quedar a nombre de Maitén, así que los firmarían directamente con cada proveedor. No conozco los términos específicos de cada uno; queda como pendiente reunirlos para tu fondo. El contrato entre Maitén y nosotros como encargados todavía no está redactado. Hay dos cosas que el fondo debería saber: la retención del audio en ElevenLabs se configura en la cuenta, y antes de usar datos reales falta agregar el aviso de grabación.

**3. Cómo cobramos.** El precio no está definido, y no lo voy a improvisar aquí. Lo que sí está definido es el modelo: un piloto de 4 a 6 semanas y después una **suscripción mensual por inmobiliaria, no por usuario**. La constructora y los subcontratistas no pagan licencia: entran con enlaces firmados o con acceso gratuito hasta 50 usuarios. La infraestructura queda en sus cuentas o se traspasa a costo. Como referencia, para unas 300 llamadas al mes con mensajería ronda los US$200 mensuales. Un piloto interno sin SMS costaría menos.

Para armar la propuesta necesito dos cosas: ¿qué edificio te serviría para el piloto? ¿Y sus unidades se numeran solo con números («1204») o con letras? Hoy el sistema exige números.

### Inmobiliaria Maitén

Gracias por la franqueza, Carolina valora eso. El modo interno me sirve como punto de partida, pero con las brechas que mencionas hoy no me alcanza para el caso que más me duele: sin registrar la notificación y la respuesta de la constructora, el expediente queda cojo. Eso para mi abogada es la mitad de la prueba.

Sobre su pregunta: el edificio sería Mirador Florida, porque es donde tengo la boleta corriendo y 212 observaciones abiertas. Entiendo que no cargarían el histórico, así que lo vería para los casos nuevos y para re-visitas con fecha y foto de lo que sigue abierto. Las unidades las numeramos con números, sin letras, así que ahí no hay problema.

Antes de armar la propuesta necesito tres cosas por escrito:
1. Que un ejecutivo pueda cargar a mano un caso que llegó por correo o WhatsApp. Sin eso mi 80% de reclamos no entra.
2. Cómo se registra la notificación a la constructora y su respuesta, aunque sea subiendo el correo como adjunto con fecha.
3. Plazo de salida: poder exportar todos los datos y terminar el piloto sin amarre.

Y una advertencia: el piloto no puede pasar de tres meses para estar operativo, y yo no tengo TI ni tiempo para implementarlo. ¿Quién lo configura y capacita a mi equipo? Mi gente ya teme que esto sea para fiscalizarlos.

### ATALAYA (oferente)

Carolina, te respondo las tres cosas y luego quién hace qué. Todo esto lo dejaríamos por escrito en la propuesta.

**1. Carga manual de un caso por un ejecutivo.** No puedo confirmarte que exista una pantalla para eso. Lo que conozco del sistema registra los casos por la llamada de voz, y la entrada de WhatsApp real está pendiente de validación. Prefiero tratarlo como un **requisito a construir** antes del piloto: un formulario donde el ejecutivo cargue el caso con la fecha en que realmente llegó el correo o el WhatsApp, y quede registrado en la traza con su nombre. No te recomiendo improvisarlo usando el agente de voz en nombre del propietario, porque mezclaría los actores en la traza y le restaría valor como prueba.

**2. Notificación y respuesta de la constructora.** Hoy no existe. La propuesta sería que el ejecutivo adjunte al caso el correo enviado y la respuesta recibida, cada uno como un evento nuevo con fecha, autor y archivo. La traza solo agrega eventos, nunca edita los anteriores, y eso ayuda. Si eso basta como fecha cierta lo tiene que decir tu abogada. Te sugiero preguntarle también si necesita que el adjunto sea el correo original, con sus encabezados.

**3. Salida sin amarre.** Esto sí existe hoy. La jefatura puede descargar un respaldo completo en JSON cuando quiera, la traza de cada caso también se exporta en JSON y hay un reporte en CSV para Excel. Si las cuentas de Cloudflare y ElevenLabs quedan a nombre de Maitén, los datos nunca dejan de ser suyos. Lo que falta es redactar la cláusula de término y entrega de datos en nuestro contrato, y la incluiríamos.

**Sobre los tres meses:** no te voy a prometer ese plazo hoy. Lo que sí veo es que un piloto interno reduce bastante el trabajo:
- La separación por constructora no es necesaria al principio, porque la constructora no entra.
- La voz podría quedar para una segunda etapa, ya que tu 80 % llega por escrito. Así no dependemos de la telefonía, que no está probada.

El alcance quedaría así: carga manual, registro de notificaciones, visitas con fecha y foto, cierre auditado y un panel sin el historial ficticio de la demo. Te entregaríamos un plazo para eso, y si no cabe en tres meses, te lo diríamos antes de firmar.

**Quién lo implementa:** nosotros. Creamos la instalación, cargamos los datos y lo configuramos. A tu equipo le pediríamos cuatro planillas que probablemente ya existen en tu Excel: proyectos, equipo, subcontratos y las unidades de Mirador Florida. La capacitación también la haríamos nosotros. Hoy no está definido el formato, así que lo propondríamos según cómo trabaja tu equipo.

**Sobre el temor a la fiscalización:** quiero ser honesto. El sistema registra quién hizo cada cosa, porque eso es justamente lo que da valor al expediente. Lo que mide el panel es el acierto del agente, las fallas por partida y por subcontratista y la causa final, no la productividad de cada coordinador. Cómo se use es decisión tuya. Te propongo que alguien de tu equipo participe en el diseño del piloto desde el inicio.

Como siguiente paso, ¿te parece que te enviemos la lista de pendientes y el alcance del piloto interno, mientras tú le consultas a tu abogada el formato que necesita para la notificación?

### Inmobiliaria Maitén

Sí, mándame la lista de pendientes y el alcance, pero con plazos por cada ítem, aunque sean estimados. Sin eso no puedo llevarlo a Felipe (el CFO) ni al fiscal. Yo hablo con mi abogada por el formato de la notificación y si basta con el correo adjunto con fecha.

Antes de cerrar, dos dudas técnicas:
1. Mi inspector saca las fotos con su celular personal. ¿La foto queda con fecha, hora y ubicación de la visita, o solo con la hora en que se sube? Para mí eso pesa mucho como prueba.
2. Cuando el técnico corrige la causa que clasificó el agente, ¿esa corrección queda visible para mí como jefa? Quiero poder revisar con qué criterio se cierran los casos dudosos.

Y en la propuesta quiero ver claro el término del contrato y la entrega de datos, porque Felipe va a preguntar por eso primero.

### ATALAYA (oferente)

Carolina, vamos con tus dos dudas y luego con la propuesta.

**1. Fecha, hora y ubicación de las fotos.** No sé si el sistema conserva la fecha, la hora y la ubicación que guarda el celular en la foto. Tampoco sé si registra solo el momento en que se sube. Lo verifico y te respondo por escrito. Lo que sí sé es que hoy cada foto pasa por una revisión automática. Esa revisión indica si la foto muestra el daño descrito y si parece sacada de internet o editada. Ese resultado queda como un hecho inferido para revisión humana, no como prueba. Si los datos del celular no se conservan, lo incluiríamos como requisito del piloto. Un punto para tu abogada: esos datos se pueden alterar en un celular personal. Por eso conviene preguntarle si basta con la hora del celular o si pesa más la hora en que la foto entra al sistema, que la registra el servidor.

**2. Las correcciones del técnico.** Sí, las ves. Cada cierre queda auditado con quién lo hizo, cuándo y el cambio, por ejemplo «agente: falla de construcción → técnico: mal uso». Lo ves en la traza de cada caso, y el panel muestra el acierto del agente a partir de esos cierres. Lo que hoy no captura el cierre es el porqué: no hay un campo de justificación ni una foto obligatoria al corregir. Para los casos dudosos te propondría agregar ambas cosas cuando el técnico cambia la causa a mal uso o falta de mantención. Así podrías revisar el criterio y no solo el resultado.

**Sobre los plazos:** hoy no los tengo y no te voy a dar números que no puedo respaldar. La propuesta llevará un plazo estimado por cada ítem, y si el total no cabe en tres meses, te lo diremos ahí. Los ítems serían estos:
- carga manual de casos por un ejecutivo;
- registro de la notificación y la respuesta de la constructora, con adjunto;
- fecha, hora y ubicación de las fotos, si hoy no se conservan;
- justificación al corregir la causa;
- panel sin el historial ficticio;
- carga de los datos de Mirador Florida;
- capacitación de tu equipo.

**Término y entrega de datos:** irá en una sección propia, al principio, para que Felipe la encuentre de inmediato. Lo que ya existe y la respalda:
- respaldo completo en JSON, que la jefatura descarga cuando quiera;
- traza de cada caso en JSON;
- reporte en CSV para Excel;
- cuentas de Cloudflare y ElevenLabs que pueden quedar a nombre de Maitén.

La cláusula en sí, con el plazo de entrega y lo que pasa con los datos al terminar, todavía hay que redactarla. No la tengo escrita hoy.

Entonces quedamos así: nosotros enviamos el alcance y los pendientes con un plazo por ítem, incluida mi respuesta sobre los datos de las fotos, y tú consultas con tu abogada el formato de la notificación. ¿A qué correo te lo enviamos? ¿Prefieres que Felipe o el fiscal estén en copia desde el inicio?

### Inmobiliaria Maitén

Mándalo a mi correo de Maitén. Te lo paso por privado después de esta reunión, porque no quiero dejar direcciones sueltas en el chat. Copia a Felipe sí, pero al fiscal envíaselo después de que yo lo revise. Prefiero llegar con el abogado ya alineada.

Dos cosas más para la propuesta:
1. Que quede escrito que el propietario nunca ve la traza interna ni las disputas de responsabilidad con la constructora. Es una línea roja para nosotros.
2. Que la propuesta indique qué parte del plazo depende de ustedes y qué parte de nosotros (planillas, abogada, capacitación). Felipe va a preguntarlo.

Valoro que no hayan prometido lo que no existe. Hoy el prototipo no cubre mi caso más doloroso, y eso lo sabemos las dos partes. Si los plazos por ítem caben en tres meses y la cláusula de salida está clara, lo llevo a Felipe. Si no, mejor decirlo de entrada.

Quedo atenta a la propuesta y a la respuesta sobre los metadatos de las fotos. Gracias.
