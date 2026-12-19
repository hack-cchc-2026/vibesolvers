# Reunión con Grupo Integra Ciudad

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/integra-ciudad.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 10 mensajes · inicio 2026-12-19T18:47:41.679Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el espacio. Soy parte de VibeSolvers, el equipo que construyó ATALAYA, un sistema de agentes para la postventa inmobiliaria. ATALAYA atiende al propietario por voz, lo orienta con el manual de la vivienda y registra el caso. La garantía del art. 18 y la urgencia las calculan reglas, no la IA, y la solicitud a la constructora y la visita del técnico se coordinan con aprobación humana en lo que compromete a la empresa.

Para ser transparente desde el inicio: es un prototipo que desarrollamos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no tiene clientes ni pilotos en operación. Por eso, más que venderles algo terminado, quiero ver si les haría sentido probarlo en un piloto acotado.

Antes de contarles más, me gustaría entender cómo trabajan ustedes. ¿Con quién tengo el gusto y qué rol tiene en Grupo Integra Ciudad? ¿Y cómo funciona hoy su postventa? Por ejemplo, por qué canal llegan los reclamos, cuántos reciben al mes aproximadamente y dónde sienten que hoy se les traba más el proceso.

### Grupo Integra Ciudad

Hola, soy Carolina Vergara, gerenta de postventa de Grupo Integra Ciudad. Con nosotros viene Ignacio Rebolledo, jefe de TI.

Hacemos integración social DS 19, unas 1.200 a 1.400 viviendas al año entre RM y Valparaíso. Los reclamos entran por formulario web, WhatsApp (un número por zona, es el 40%), teléfono, correo y los administradores de los edificios, que mandan fotos sueltas. Todo lo que no es formulario lo traspasamos a mano a Planok. Mensuales no le doy un número exacto, depende de la ola de entregas.

Donde más se traba: la visita de diagnóstico (meta 5 días, vamos en 7), el seguimiento de subcontratistas, que se cierra por correo con un "reparado" sin evidencia, y las áreas comunes, que terminan en planillas y se nos quedan botadas.

Les adelanto algo: Planok es nuestro sistema central y no lo vamos a reemplazar. Y estamos escarmentados con "otra app más". Si me dicen que el propietario atiende por voz, ¿qué canal usa exactamente? ¿Teléfono, WhatsApp, una app? Y ¿cómo se conecta con Planok?

### ATALAYA (oferente)

Gracias, Carolina e Ignacio. Les respondo de frente, porque justo en esas dos preguntas el prototipo tiene sus límites más claros.

**Canal:** el agente está pensado para teléfono, pero hoy no tiene un número conectado. En la demo, el propietario habla desde el navegador. Para llevarlo al teléfono hay caminos documentados, que no hemos probado:

- **Desvío "si no contesta"** desde un número que ya tengan. Es lo que proponemos para partir: su gente atiende como siempre y el agente toma las llamadas que hoy se pierden.
- **Número propio** con un operador.

Sobre WhatsApp, que para ustedes es el 40 %: lo que existe es un chat web con aspecto de WhatsApp, no WhatsApp real. El adaptador para recibir mensajes de WhatsApp y SMS está escrito, pero nunca se probó con una cuenta real. Responder desde ATALAYA por WhatsApp no está construido.

**Planok:** no hay integración. ATALAYA no reemplaza Planok y tampoco escribe en él. Hoy los proyectos, unidades, equipo y subcontratos se cargan por planilla CSV, y los casos se pueden exportar a un CSV sin datos personales. En un piloto, eso significa que alguien seguiría traspasando a Planok, que es justo lo que les duele. Una sincronización con Planok sería un desarrollo nuevo. No sé si Planok ofrece una API o una importación que lo permita; eso lo tendríamos que ver con Ignacio.

Dicho esto, sus tres trabas calzan con partes que sí funcionan en el prototipo:

- **"Reparado" sin evidencia:** quien fue a terreno confirma o corrige el diagnóstico en un cierre auditado. Si no quedó resuelto, el caso se reabre.
- **Diagnóstico:** el agente orienta en la llamada los casos que no requieren visita. A la constructora le llega una solicitud justificada que explica por qué hace falta ir.
- **Áreas comunes:** se detectan como ruta propia hacia la administración, con seguimiento.

Para seguir, tres preguntas:

1. ¿Cuánto del teléfono hoy queda sin contestar?
2. Ignacio, ¿qué opciones de carga o API usan hoy con Planok?
3. En sus proyectos DS 19, ¿las unidades se numeran solo con números o también tienen casas con letras, como "B-3"? El importador actual solo acepta numeración de dígitos.

### Grupo Integra Ciudad

Teléfono sin contestar no te lo puedo dar en número, no lo medimos. Sé que fuera de 9 a 18 no atiende nadie y que las emergencias van al conserje. Lo veo con las ejecutivas.

Sobre numeración, en los edificios son números, pero en las casas pareadas no estoy segura de que todas sean solo dígitos. Lo confirmo, porque si el importador falla ahí ya tenemos un problema.

Mi dolor no es la llamada que se pierde, es lo que pasa después: evidencia del subcontratista, áreas comunes y el informe al SERVIU. Si hay que traspasar a mano a Planok, estamos agregando pega. Esas partes de cierre y áreas comunes, ¿las puede usar directamente un subcontratista o un administrador, con su propio perfil y sin que mis inspectores lo ingresen? ¿Y cómo se cobra si sumo 30 subcontratistas?

Ignacio te responde lo de Planok.

### ATALAYA (oferente)

Entendido, Carolina: el problema está después de la llamada. Les respondo por partes y con lo que existe hoy.

**Subcontratistas:** sí pueden cerrar ellos mismos, sin que sus inspectores ingresen nada.
- El técnico del subcontratista recibe un enlace firmado, sin cuenta ni contraseña. Ese enlace abre solo su orden y su chat, y vence a los 30 días.
- Desde ahí ve la ficha de la visita, manda fotos y cierra. En el cierre confirma o corrige la partida, la categoría y la causa, e indica si quedó resuelto.
- Ese cierre queda auditado con quién y cuándo. Si no quedó resuelto, el caso se reabre.
- Las fotos se pueden revisar con IA para ver si muestran el daño o si parecen editadas. Es una marca para que alguien de su equipo revise, no una aprobación.

Hoy el cierre no exige una foto obligatoria. Si para ustedes la evidencia es la condición para cerrar, eso sería un ajuste a proponer, no algo hecho.

**Administradores:** aquí hay menos.
- Tienen un perfil propio que ve los incidentes del edificio, confirma antecedentes y acusa alertas.
- No tienen un canal propio para reportar fallas de áreas comunes con fotos.
- El sistema sí distingue cuando un reclamo es de un área común y lo deriva a la administración. Pero los avisos por correo hoy quedan en una cola manual.

No quiero sobrevender lo que les dije antes de las áreas comunes: el seguimiento existe, pero no es un módulo completo que reemplace sus planillas.

**Separación entre subcontratistas:** otro límite que deben conocer. Los enlaces firmados aíslan bien. Las cuentas con perfil, en cambio, no se separan por proyecto ni por constructora.

**Informe al SERVIU:** no existe. Hay un reporte en CSV sin datos personales, con fallas por partida, por subcontratista y garantía frente a mal uso, pero no con el formato del SERVIU.

**Costo con 30 subcontratistas:** el servicio de ATALAYA no tiene precio definido. La propuesta es un piloto y luego una suscripción mensual por inmobiliaria, no por usuario, y eso lo veríamos en una propuesta formal. En infraestructura, el inicio de sesión por perfil es gratis hasta 50 usuarios y después cuesta US$7 por usuario al mes. Los subcontratistas que entran por enlace firmado no ocupan esos cupos.

Para dimensionar bien, dos preguntas:
1. ¿Qué contiene hoy el informe al SERVIU y cada cuánto lo envían?
2. Hoy, cuando un subcontratista dice «reparado», ¿qué evidencia les gustaría exigirle? ¿Fotos antes y después, la firma del propietario, otra cosa?

Ignacio, quedo atento a lo de Planok. De eso depende en buena parte si un piloto les ahorra pega o les suma.

### Grupo Integra Ciudad

El informe al SERVIU no tiene frecuencia fija. Lo piden por proyecto, cuando hay rendición o se libera la retención de garantía. Piden el detalle de observaciones de las viviendas con subsidio, separado por partida, con fecha de ingreso y de cierre. En Los Aromos fueron 187 viviendas. La analista tardó 9 días cruzando dos exportaciones con la nómina de beneficiarios y salió con 14 errores de fecha. Hoy ese informe no se puede sacar limpio, porque Planok no distingue subsidiadas de ventas libres.

Como evidencia, a un subcontratista le exigiría fotos antes y después, con fecha y hora, y la confirmación del propietario de que quedó bien. Sin eso, "reparado" no cuenta como cierre. Si la foto no es obligatoria, el enlace firmado no me resuelve nada. Es lo que más me importa para cobrarle a Termovent y para defenderme de la constructora.

Me preocupa que el SERVIU y Planok queden fuera. Sin integración y sin informe SERVIU, el prototipo me ahorraría poca pega hoy. Dos preguntas:

1. ¿El caso permite marcar la unidad como subsidiada, o eso también sería un desarrollo nuevo?
2. ¿Dónde se alojan los datos y quién los trata? Ignacio va a querer ver el contrato y la cláusula de tratamiento de datos antes de cualquier piloto. Además, en marzo tenemos entregas y no puedo cargar a mis inspectores en ese periodo.

### ATALAYA (oferente)

Carolina, entiendo el punto: si la foto no es obligatoria, el enlace firmado no les resuelve nada, y sin SERVIU ni Planok hoy el ahorro sería bajo. Respondo sus dos preguntas y les propongo cómo seguir.

**1. Unidad subsidiada:** no existe. La planilla de unidades trae proyecto, torre, número y fecha de inscripción en el Conservador, sin un campo de subsidio. Marcarla sería un desarrollo nuevo. Encaja bien con la estructura actual, porque cada caso ya guarda la partida, la fecha de ingreso y el cierre auditado. Un informe por proyecto con subsidiadas, por partida y con fechas de ingreso y cierre es una propuesta razonable, pero hoy no está hecha y no le pondría plazo en esta reunión.

**Evidencia de cierre:** tampoco está construida como usted la necesita. Hoy no existen la foto obligatoria antes y después ni la confirmación del propietario como condición de cierre. Tampoco sé si hoy se conservan la fecha y la hora originales de las fotos; eso lo averiguo y les respondo. Lo que sí existe es la base: el chat del propietario con enlace firmado, el envío de fotos del técnico y el cierre auditado que reabre el caso si no quedó resuelto. Hay un módulo de retenciones que solo cuenta fallas confirmadas en el cierre, pero los contratos reales aún no se pueden cargar. Para Termovent, entonces, serviría como dirección de diseño, no como herramienta lista.

**2. Datos:**
- **Dónde:** casos, agenda y chat quedan en Cloudflare. Esa cuenta puede estar a nombre de Grupo Integra Ciudad, con acceso de soporte para nosotros. El audio y la transcripción de las llamadas quedan en ElevenLabs. Las fotos van a Anthropic solo para la revisión. Todos procesan fuera de Chile.
- **Contrato:** hoy no tenemos un contrato ni una cláusula de tratamiento de datos redactados que mostrarle a Ignacio. Antes de usar datos reales hacen falta los contratos de encargo con cada proveedor, una política de acceso y conservación, el aviso de grabación al inicio de la llamada (hoy no está) y un procedimiento ante brechas.
- **Ley:** rige la 19.628. La 21.719 se postergó al 15 de octubre de 2027, pero propondríamos operar desde ya con sus criterios.

**Marzo:** no les propondría arrancar en plena ola de entregas. Incluso en modo observación, sus ejecutivas tienen que revisar los casos.

Mi propuesta concreta: antes de hablar de piloto, armar con ustedes un alcance acotado en torno a lo que más les duele. Incluiría cierre con evidencia obligatoria y confirmación del propietario, marca de subsidiada e informe SERVIU por proyecto, más lo que Ignacio nos diga de Planok. Lo presentaríamos como desarrollo propuesto, con el trabajo de datos y contratos explícito.

Para eso me ayudaría saber dos cosas:
1. ¿Hay un proyecto ya entregado, fuera de la ola de marzo, que sirva para probar?
2. ¿Nos podrían compartir el formato que pide el SERVIU, anonimizado?

### Grupo Integra Ciudad

Para probar, el candidato es Parque Los Aromos (Quilicura, 312 departamentos): ya está entregado y es justo el caso del informe SERVIU. Altos del Maipo lo descartaría, porque tiene un reclamo vivo con abogado y no quiero meter un prototipo ahí. Puedo conseguir el formato que pidió el SERVIU, anonimizado, pero necesito aprobación interna. Te lo mando cuando la tenga.

Mi postura es que con lo que hoy existe yo no haría un piloto. Primero tendrían que estar construidos el cierre con foto obligatoria y confirmación del propietario, la marca de subsidiada y el informe por proyecto. Y la integración con Planok o, al menos, una carga que no me obligue a ingresar todo dos veces.

Les agradezco la transparencia con los datos, pero con audio y transcripciones en ElevenLabs, fotos en Anthropic y todo procesado fuera de Chile, sin contrato ni cláusula de tratamiento, Ignacio no va a poder avanzar. Esa parte tiene que ir por delante de cualquier dato real.

Mándennos por escrito un alcance que separe lo que está hecho de lo que habría que desarrollar, y el esquema de contratos y hosting para que Ignacio lo revise. ¿Qué plazo realista tienen para tener el cierre con evidencia funcionando, aunque sea con datos de prueba?

### ATALAYA (oferente)

Carolina, Ignacio, gracias por la claridad. Su postura me parece razonable: con lo que existe hoy, un piloto en Los Aromos les sumaría pega, y la parte de contratos y datos tiene que resolverse antes que cualquier dato real. Estamos de acuerdo en dejar fuera Altos del Maipo.

Sobre el plazo del cierre con evidencia, no les voy a dar una fecha en esta reunión. No tenemos una estimación hecha y prefiero no inventarla. Antes hay que definir con ustedes qué significa exactamente «cerrado». Por ejemplo, cuántas fotos antes y después, cómo se garantiza la fecha y la hora, y cómo confirma el propietario: por el chat con enlace firmado, por llamada o de otra forma. Además, todavía tengo pendiente averiguar si hoy se conservan la fecha y la hora originales de las fotos. El plazo lo incluiríamos en el documento escrito, con su justificación.

Lo que les enviaremos por escrito:

- **Alcance en tres columnas:** lo construido y probado con datos ficticios, lo que hay que desarrollar (cierre con evidencia obligatoria y confirmación del propietario, marca de subsidiada, informe por proyecto para el SERVIU y carga sin doble ingreso en Planok) y lo que depende de ustedes o de terceros.
- **Esquema de hosting y tratamiento de datos para Ignacio:** qué se guarda en Cloudflare, ElevenLabs y Anthropic, qué cuentas pueden quedar a nombre de Grupo Integra Ciudad, qué contratos de encargo se necesitan con cada proveedor y qué falta antes de usar datos reales, como el aviso de grabación, la política de conservación y el procedimiento ante brechas. Hoy no tenemos esa cláusula redactada. Lo honesto es presentarles el esquema y los pendientes, no un contrato listo.
- **Una propuesta de secuencia que no toque marzo.**

Para cerrar el documento bien, quedan dos pendientes de su lado. Ignacio, ¿qué opciones de carga o exportación tienen hoy con Planok? De eso depende cómo planteamos la parte de doble ingreso. Y el formato del SERVIU, cuando tengan la aprobación. ¿Qué fecha les acomoda para recibir el documento?

### Grupo Integra Ciudad

Gracias por la franqueza. Con ese esquema de documento puedo trabajar.

Les agrego tres cosas para que el escrito las traiga:

1. **Perfiles de acceso:** hoy las cuentas no se separan por proyecto ni por constructora. Para mí es un problema, porque la constructora y los subcontratistas no pueden ver lo del resto. Díganme cómo lo resolverían.
2. **SLA y continuidad:** qué compromiso de servicio podrían dar siendo un prototipo, y qué pasa con nuestros datos si el proyecto se detiene.
3. **Costo total:** el desarrollo propuesto y la suscripción por separado, con todo lo que no sea suscripción a la vista. No quiero sorpresas por usuarios.

Sobre la fecha, mándenlo en la primera quincena de enero. Desde febrero estoy metida en las entregas y no tengo cabeza para otra cosa. Además, desde enero me quedo sin la persona que arma el informe del SERVIU, así que ese punto me corre prisa.

Ignacio les responderá por correo lo de Planok (API, importación y quién nos la soporta). El formato del SERVIU lo envío en cuanto tenga la aprobación interna.

No les prometo piloto. Si el escrito es claro y los contratos de datos pasan por Ignacio, lo evaluamos con calma. Gracias a ambos.
