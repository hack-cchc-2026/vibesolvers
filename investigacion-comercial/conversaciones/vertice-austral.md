# Reunión con Inmobiliaria Vértice Austral

- Comprador: Sonnet (claude-sonnet-5-5), con el perfil `perfiles/vertice-austral.md`.
- Oferente: Opus (claude-opus-5-5), con el dossier `oferente/dossier.md`.
- Estado: terminada (la inmobiliaria cerró la reunión) · 12 mensajes · inicio 2026-12-19T18:45:20.422Z

Cada mensaje lo escribió un proceso aislado nuevo, sin herramientas, que solo veía su propio contexto y esta conversación.

### ATALAYA (oferente)

Hola, buenas tardes, y gracias por el tiempo. Soy parte de VibeSolvers, el equipo que desarrolló ATALAYA, un sistema de agentes para la postventa inmobiliaria. Atiende al propietario por voz, resuelve lo básico con el manual de uso de la vivienda y registra el caso. La garantía del art. 18 de la LGUC, la urgencia y quién va a terreno las decide con reglas, no con IA, y todo lo que compromete a la empresa pasa por una persona de su equipo.

Desde ya les cuento algo importante: ATALAYA es un prototipo que construimos en la Hack CChC 2026. Funciona de punta a punta con datos ficticios, pero todavía no lo usa ninguna inmobiliaria en operación. Por eso, si tiene sentido para ustedes, lo que les propondríamos es un piloto acotado.

Antes de contarles más, me gustaría entender cómo trabajan hoy. ¿Con quién tengo el gusto y qué rol tienes en Vértice Austral? ¿Cómo les llegan hoy los reclamos de postventa (teléfono, correo, WhatsApp, algún sistema) y qué parte del proceso les está costando más?

### Inmobiliaria Vértice Austral

Hola, buenas tardes. Soy Carla Vidal, jefa de postventa de Vértice Austral, y estoy en Puerto Montt. Con nosotros se conecta Patricio Leal, gerente de administración y finanzas, desde Punta Arenas.

Hoy los reclamos entran por varios lados: el correo postventa@, que es el oficial, un teléfono fijo de lunes a viernes, algo por Instagram y la sala de ventas. En Punta Arenas además circula el WhatsApp personal de Rodrigo, nuestro técnico, que nadie autorizó pero que los vecinos usan igual. Todo se registra a mano como ticket en HubSpot, y el detalle técnico va en un Excel aparte.

Lo que más nos cuesta es la coordinación: la clasificación a ojo, que HubSpot y el Excel se desfasan, y los traspasos a la constructora y a los proveedores, donde pierdo la trazabilidad. Ya tuvimos una visita duplicada mientras un caso de gas esperaba 6 días sin asignar.

Una duda antes de seguir: dijiste que atienden por voz. ¿Eso es por teléfono? ¿Y qué pasa con quien reclama a las 11 de la noche o con mala señal?

### ATALAYA (oferente)

Mucho gusto, Carla y Patricio.

**¿Es por teléfono?** Hoy no. El agente de voz funciona y está probado, pero el propietario le habla desde el navegador, en una página con un widget de voz. Todavía no hay un número telefónico conectado. Para llegar al teléfono tenemos documentados tres caminos, y ninguno está probado aún:

- desviar su fijo actual al agente, primero solo "si no contesta";
- un número chileno de Twilio conectado a ElevenLabs;
- una troncal SIP con un operador.

Lo que recomendaríamos es el desvío "si no contesta". Su equipo sigue atendiendo como siempre y el agente toma las llamadas que hoy se pierden.

**¿Y a las 11 de la noche?** El agente no tiene horario: atendería igual. Registra el caso solo con los datos que la persona confirma en voz alta y deja todo listo para que su equipo lo vea a primera hora.

**¿Y con mala señal?** No tenemos pruebas en esas condiciones, así que no les voy a prometer nada. Lo que sí está construido:

- Si la llamada se corta antes de registrar, queda una tarea para recontactar a ese número.
- Si se corta con una emergencia abierta, la tarea queda como urgente.
- Hay un chat web de estilo WhatsApp donde el propietario puede escribir y mandar fotos. Ojo: no es WhatsApp real, porque esa integración está desarrollada pero apagada y nunca se probó con una cuenta real.

**Sobre el caso de gas de 6 días:** en ATALAYA el gas nunca queda en una cola. Se marca como emergencia aunque la garantía esté vencida y no lo frenan los topes del sistema. Con datos reales, hoy siempre escala de inmediato a una persona de su equipo. Las alertas automáticas a la guardia con el protocolo del edificio solo funcionan en la demo.

**Sobre HubSpot y el Excel:** no hay integración con HubSpot, solo importación de planillas CSV. Lo que sí resolvería es que la clasificación, los traspasos a la constructora y cada paso del caso queden en un solo lugar, con trazabilidad completa.

Para dimensionar un piloto me ayudaría saber:

- ¿Cuántos reclamos reciben al mes, más o menos?
- ¿Cuántos proyectos tienen en garantía y con cuántas constructoras trabajan?
- ¿Sus unidades se numeran solo con números (tipo "1204") o tienen casas con letras? Hoy el sistema solo acepta unidades numéricas.

### Inmobiliaria Vértice Austral

Gracias por la franqueza con el estado del prototipo, se agradece. Te respondo:

- **Volumen:** son unos 350 casas entregadas al año y alrededor de 2.400 viviendas bajo garantía vigente. Reclamos al mes no tengo una cifra exacta, porque hoy solo contamos tickets abiertos y cerrados desde HubSpot. Eso ya te dice algo de nuestra madurez.
- **Proyectos:** 5 en curso, 3 en Puerto Montt/Alerce y 2 en Punta Arenas, más 23 entregados. Trabajamos con Constructora Magallánica Sur, que es relacionada, y con una externa, Edifica Llanquihue, en un proyecto.
- **Unidades:** son casas pareadas y aisladas, así que no sé si se numeran solo con números. Hay que revisarlo, pero si hay letras (tipo 12-A) sería un problema para ustedes.

Ahora varias dudas que me importan:

1. Mencionaste que todo lo que compromete a la empresa pasa por una persona nuestra. ¿Esa persona dónde lo ve y cómo? Si me suma otra bandeja que revisar, me quita carga por un lado y me la pone por otro.
2. Rodrigo trabaja en terreno con guantes y mala señal. ¿Hay algo para él, una app móvil que funcione offline, o todo es web?
3. Los subcontratistas como Termogas o el proveedor de ventanas, ¿pueden entrar al sistema sin una licencia completa?
4. Si un propietario reclama condensación, ¿cómo se vería ese caso de punta a punta en ATALAYA? Ahí tenemos un problema serio y no quiero una explicación genérica.

### ATALAYA (oferente)

Gracias, Carla. Voy pregunta por pregunta.

**1. ¿Dónde ve su equipo lo que debe aprobar?**
Todo es web. Lo principal está en `/agenda`, donde está la lista «Por contactar» con los casos nuevos y quienes pidieron una persona. Además:
- `/constructora`: el seguimiento de las solicitudes;
- `/incidentes`: los avisos preventivos por aprobar;
- `/chat`: la conversación con propietarios, técnicos y constructora.

El registro, la clasificación de garantía y la urgencia salen solos, con la regla que los decidió. A su equipo le quedan los avisos a terceros, quienes pidieron una persona, la cola manual y los cierres.

Les seré directo: sí es una pantalla más y no se conecta con HubSpot. Al comienzo, en modo observación, la carga sube, porque su equipo revisa cada caso. La propuesta para que les quite carga es que ATALAYA reemplace el Excel técnico. El reporte exportable (sin nombres ni teléfonos) podría servir para alimentar HubSpot a mano. Una sincronización automática sería un desarrollo aparte que hoy no existe.

**2. ¿Hay algo para Rodrigo en terreno?**
No hay app móvil ni modo offline. Él usaría desde el celular:
- `/tecnico`, para confirmar horas;
- `/cierre`, para cerrar la visita;
- su chat, para mandar fotos.

La orden de trabajo se puede imprimir o descargar antes de salir, y la hora le llega como invitación de calendario. Sin señal, el cierre tendría que hacerlo después.

Hay algo más que deben saber. Hoy la «llamada» al técnico suena en esa página web, no en su celular. Además, si nadie tiene la página abierta, el sistema acepta la visita solo. Eso es una simulación de la demo y hay que desactivarla antes de cualquier piloto. Una versión móvil con modo offline sería una propuesta, no algo hecho.

**3. ¿Pueden entrar los subcontratistas sin licencia?**
Sí. Quien no tiene cuenta recibe un enlace firmado que vence a los 30 días y abre solo su orden o su conversación. Para el personal con cuenta, el inicio de sesión es gratis hasta 50 usuarios.

Un punto que les afecta directamente: hoy no hay separación entre constructoras. Si Magallánica Sur y Edifica Llanquihue tienen cuenta, cada una vería las solicitudes de la otra. Está pendiente de desarrollo.

**4. Un caso de condensación, de punta a punta**
Supongamos que la propietaria cuenta que los vidrios amanecen mojados y que aparece una mancha en una esquina del dormitorio.
- **Diagnóstico:** el agente hace dos o tres preguntas de la ficha de condensación del manual. Ojo: es una base genérica, basada en el manual CChC 2022, no el manual de sus proyectos.
- **Si basta con orientar:** explica ventilación y calefacción citando la fuente. El caso queda registrado como resuelto en la llamada, sin visita.
- **Si ella misma dice que no ventila:** el agente nunca lo pregunta como acusación. Las reglas lo dejan fuera de garantía y el agente le da un consejo, por ejemplo «ventilar 10 a 15 minutos al día». Siempre lo comunica como evaluación preliminar.
- **Si hay hongos, la falla crece o persiste después de orientar:** pasa a visita. Si le corresponde a su equipo propio, se agenda directo. Si le corresponde a un subcontratista, se crea una solicitud justificada a la constructora. Si reconoció mal uso pero la falla sigue, va a revisión humana con una pregunta concreta.
- **Fotos:** por el chat se le pide una foto una vez. Claude la revisa y una regla marca si es compatible con el relato. Es solo un insumo para su equipo: nunca aprueba ni rechaza un reclamo.
- **Cierre:** quien visitó confirma o corrige la causa real: falla de construcción, mal uso o falta de mantención. Eso queda auditado y es lo que cuenta en el panel y en las retenciones.

Una limitación honesta: la detección de focos está pensada para edificios (pisos y verticales). Con casas pareadas no está probada.

Para no quedarme en lo genérico: ¿cuál es exactamente el problema serio con la condensación? ¿Las discusiones sobre si es mal uso o falla constructiva, el volumen de visitas que terminan en «ventile más», o algo de algún proyecto en particular?

### Inmobiliaria Vértice Austral

El problema es el de Mirador Tenglo, en Puerto Montt: 38 reclamos de condensación y hongos en dormitorios. La constructora dice que es mal uso, los propietarios dicen que es aislación, y un peritaje termográfico independiente encontró puentes térmicos en 9 casas. Hay dos reclamos en SERNAC y una demanda en el juzgado de policía local. Lo peor es que no tengo registro de qué se le explicó a cada propietario en la entrega, y los casos de condensación quedan abiertos indefinidamente. Reincidencia no la medimos, pero sé que vuelven.

Con eso, me preocupan dos cosas de tu flujo:

1. **Quién cierra la causa real.** Si la visita la hace alguien de la constructora, la "causa" quedaría marcada según quien tiene el conflicto de interés. ¿Se puede ver quién la confirmó, y si hubo cambios entre lo que dijo el propietario, lo que concluyó el técnico y lo que quedó cerrado?
2. **La entrega.** ¿ATALAYA puede registrar qué se explicó y qué fotos se tomaron al entregar la casa? Eso nos habría servido en Tenglo.

Y una pregunta incómoda: sin offline para Rodrigo, hoy no me sirve para Punta Arenas en invierno. ¿Eso lo ven como algo que podrían construir antes de abril, o es solo una idea?

### ATALAYA (oferente)

Voy a las tres, Carla.

**1. Quién cierra la causa real**
Sí se ve, aunque con matices.
- **Lo que existe:** cada cierre queda auditado con quién lo hizo, cuándo y «valor del agente → valor corregido». El caso es una línea de tiempo que no se edita: una corrección es un evento nuevo. Cada evento dice quién actuó (cliente, IA, regla, técnico, subcontratista, supervisor).
- **Los hechos quedan etiquetados:** lo que dijo la propietaria queda como **declarado**, lo que sacó el agente o una regla como **inferido** y lo verificado como **comprobado**.
- **Lo que podrías reconstruir:** lo que contó la propietaria, lo que clasificó el agente y lo que cerró el técnico, y quién lo hizo.
- **Lo que no existe:** una vista que compare esas tres versiones lado a lado. Hoy se lee en la traza.
- **El vacío para Tenglo:** el cierre lo hace quien fue a la visita, sin una segunda validación de su equipo. Si va alguien de la constructora y marca «mal uso», eso es lo que cuenta en el panel y en las retenciones. El sistema deja a la vista quién lo dijo, pero no lo impide.
- **Lo que podemos hacer:**
  - En la operación, que en casos de condensación cierre su equipo propio o se cargue el resultado del peritaje.
  - En el producto, un cierre en dos pasos, propuesto por quien visita y validado por postventa. Es un desarrollo que hoy no existe.

Tampoco te voy a decir que esta traza tenga valor probatorio en el juzgado: eso no lo sabemos y lo tendría que evaluar su abogado.

**Lo que sí ayuda con los casos abiertos indefinidamente:**
- Si la visita no resolvió, el reclamo se reabre.
- Un reclamo no se cierra porque la llamada termine.
- El panel tiene indicadores de pendientes vencidos y de recurrencias.
- El sistema detecta unidades con 2 casos en 90 días, así que la reincidencia que hoy no miden se mediría desde el primer día.

**2. La entrega**
No. ATALAYA no registra la entrega: qué se explicó ni qué fotos se tomaron. Empieza cuando el propietario reclama. Un registro de entrega sería un desarrollo nuevo, que les puedo dejar anotado como propuesta. Lo que sí queda desde que se usa es qué se le explicó a cada propietario en cada llamada, con la ficha del manual que se citó. Hacia atrás no recupera nada de Tenglo.

**3. Offline antes de abril**
Hoy es solo una idea: no está construido ni planificado, y no te voy a comprometer una fecha. Si les sirve, propongo que el piloto parta en Puerto Montt, donde la conectividad pesa menos. Punta Arenas entraría después, cuando tengamos una respuesta concreta para terreno.

Antes de hablar de un piloto, tres cosas:
- En Tenglo, ¿quién hace hoy las visitas: su equipo o la constructora?
- ¿Cómo se identifican las casas en el registro? Por ejemplo, «Pasaje 3, casa 12» o solo un número.
- ¿Les parece prudente pilotear justo en un proyecto con un litigio abierto, o preferirían otro proyecto de Puerto Montt?

### Inmobiliaria Vértice Austral

Gracias por la claridad, Carla y yo lo valoramos.

- **Visitas en Tenglo:** en Puerto Montt somos pocos. Lo de terminaciones y aislación lo ve hoy el jefe de postventa de obra de la constructora, y nosotros acompañamos cuando podemos. Por eso me preocupa quién cierra la causa. Para condensación, la condición mínima sería que cierre nuestro equipo.
- **Identificación de casas:** son casas, así que sería algo como "Pasaje X, casa 12". Tengo que revisar si hay letras (12-A) en algún proyecto. Si las hay, necesito saber si ustedes lo resuelven pronto o si tendríamos que escoger un proyecto sin ellas.
- **Piloto en Tenglo:** prefiero no partir ahí, con SERNAC y una demanda abiertos. Lo hablaría antes con el abogado, porque no quiero generar registros nuevos sin saber cómo se usan. Preferiría un proyecto de Puerto Montt o Alerce sin litigio, y dejar Tenglo para una segunda etapa.

Dos dudas más:

1. En Villa Los Coigües fallaron 14 calderas del mismo lote en una semana. ¿El sistema detecta que varios casos comparten un lote o una partida, o eso también está pensado solo para edificios?
2. Si cancelamos, ¿qué pasa con los datos? ¿Los puedo exportar completos y en qué formato? Y, para que Patricio no me lo pregunte después, ¿qué compromiso de permanencia tendría un piloto?

### ATALAYA (oferente)

Buenas, Patricio. Me parece bien partir fuera de Tenglo y consultarlo antes con el abogado. Voy por partes.

**Cierre de condensación por su equipo**
Lo tomo como condición del piloto. Operativamente, el cierre lo hace quien fue a la visita, así que si va su equipo, cierra su equipo. Lo que tengo que confirmarles después de la reunión es cómo configurar las reglas de asignación para que la condensación vaya siempre a su equipo y no a la constructora. Lo dejo como pendiente.

**Unidades con letras**
Hoy «12-A» no pasa: el importador solo acepta números de 2 a 5 dígitos. Adaptarlo es un desarrollo pendiente y no les comprometo fecha. Tampoco sé si el campo «torre» acepta un nombre de pasaje. Lo práctico sería escoger para el piloto un proyecto de Puerto Montt o Alerce con casas solo numéricas.

**Las 14 calderas de Los Coigües**
Detecta una parte, no todo:
- **Por partida, sí.** Las calderas caen en «Gas, agua caliente y calefacción». El panel muestra fallas por partida, por subcontratista y concentración entre proyectos. Con 5 fallas confirmadas en 2 o más proyectos, alerta revisar la retención antes de liquidarla.
- **Por lote de fabricación, no.** No existe un campo de lote o modelo del equipo, así que no puede saber que comparten lote.
- **La alerta de «foco»** (4 casos en 45 días) está pensada para pisos y verticales de edificio. Con casas no está probada.

Agregar el lote o el modelo del equipo sería una propuesta de desarrollo.

**Datos si cancelan**
- La jefatura descarga un respaldo completo en JSON desde `/api/respaldo`.
- La traza de cada caso se exporta en JSON.
- Hay un reporte CSV para Excel, sin nombres ni teléfonos.
- Las cuentas de Cloudflare y ElevenLabs pueden quedar a nombre de Vértice Austral. Así los datos y las grabaciones quedan en su cuenta, no en la nuestra.
- No hay pantalla para borrar datos: la eliminación se haría con soporte.

**Permanencia**
Hoy no hay un compromiso de permanencia definido. Lo único publicado es un piloto de 4 a 6 semanas en un proyecto, primero en observación y luego en piloto. Después vendría una suscripción mensual, sin montos definidos. Las condiciones de salida irían en la propuesta formal, y no les voy a adelantar algo que no está decidido. Para referencia de costos, operar cuesta unos US$203 al mes para unas 300 llamadas de 4 minutos, en sus propias cuentas.

Para armar esa propuesta necesitaría:
- un proyecto candidato sin litigio y sin letras en las unidades;
- una estimación, aunque sea gruesa, de reclamos al mes en ese proyecto;
- quién de su equipo haría las visitas y los cierres allí.

¿Les parece que les envíe un borrador de propuesta de piloto con estos puntos y los pendientes que quedaron?

### Inmobiliaria Vértice Austral

Sí, envíame el borrador. Lo reviso con Patricio y con Matías Oyarzún, porque las decisiones grandes se ven en el almuerzo de los lunes, y cualquier gasto sobre 300 UF al año necesita visto bueno del directorio. Para que no se caiga en el comité, pondría en la propuesta:

- Salida mensual, sin permanencia de más de un año y sin cobro de implementación alto por adelantado. Nuestra referencia es de 15 a 25 UF al mes. Patricio se acuerda de la app de 2019 en cada comité.
- Una fecha de término del piloto y criterios claros de éxito.
- Un compromiso por escrito de desactivar la simulación del técnico antes de empezar.

Tengo una duda de fondo: la ley de datos personales entra en vigencia en diciembre y hoy no tenemos política. El sistema guardaría RUT, teléfonos, grabaciones de voz y fotos del interior de las casas. ¿Dónde quedan esos datos, quién tiene acceso y qué respaldo tienen ustedes en Chile si algo falla? Un equipo de dos personas que salió de un hackatón me genera la pregunta.

Yo reviso esta semana cuál proyecto de Puerto Montt o Alerce tiene numeración solo con números y te lo confirmo.

### ATALAYA (oferente)

Gracias, Carla. Incluiré en el borrador sus tres puntos: salida mensual, fecha de término con criterios de éxito y el compromiso escrito de desactivar la simulación del técnico antes de partir. También agregaré otro requisito previo: el aviso de grabación al inicio de la llamada. Tomo nota de su referencia de 15 a 25 UF, pero hoy el servicio no tiene precio definido y no voy a adelantar una cifra. Para el directorio, ojo: el costo de operación, unos US$203 al mes para 300 llamadas, va aparte de cualquier suscripción y conviene sumarlo al calcular el umbral de 300 UF.

Sobre los criterios de éxito, propondría usar los indicadores que ya están construidos: tiempo de primera respuesta, porcentaje resuelto en la llamada, acierto del agente según los cierres, pendientes vencidos, reincidencia y la nota del 1 al 7. Como hoy no miden reclamos, necesitaríamos una línea base aunque sea gruesa, sacada de HubSpot para ese proyecto.

**Sobre la ley:** según lo que tengo, la Ley 21.719 no entra en diciembre. La Ley 21.855 la postergó al 15 de octubre de 2027, y hoy rige la 19.628. Igual les recomendaría operar desde el piloto como pide la nueva ley.

**Dónde quedan los datos:**
- **RUT:** ATALAYA no lo pide. El reclamo guarda nombre, teléfono, proyecto, unidad y el problema.
- **Casos, chat y fotos:** quedan en Cloudflare.
- **Audio y transcripción:** quedan en ElevenLabs, con la retención que se configure en la cuenta. ATALAYA guarda solo un resumen corto.
- **Revisión de fotos:** las fotos se envían a Anthropic para revisarlas.
- **Fuera de Chile:** todo se procesa fuera del país. Por eso se necesitan contratos de encargo (DPA) con cada proveedor.

**Quién tiene acceso:** el acceso es por rol, con las cuentas de su equipo. Una limitación: hoy un ejecutivo ve todos los proyectos, porque no hay separación por proyecto.

**Antes de usar datos reales:** necesitan una política de acceso y conservación aprobada por ustedes, el aviso de grabación, los DPA y un procedimiento ante brechas. Esa política la tiene que definir Vértice Austral con su asesor legal. Nosotros podemos ajustar el sistema a ella, pero no reemplazarla.

**El respaldo en Chile:** no les puedo mostrar una estructura de soporte en Chile, certificaciones ni clientes que nos respalden, porque no los tenemos. Lo que reduce su dependencia de nosotros es esto:
- las cuentas pueden quedar a nombre de Vértice Austral;
- pueden descargar un respaldo completo en JSON cuando quieran;
- Cloudflare guarda 30 días para recuperar datos, aunque hoy esa recuperación se hace a mano con soporte;
- el modo observación no envía nada sin que su equipo lo revise;
- pueden pausar todo en cualquier momento.

Si el riesgo de proveedor les pesa, la propuesta puede incluir que todo quede en sus cuentas desde el día uno.

Quedo atento al proyecto con numeración solo numérica, a la estimación de reclamos y al nombre de quien haría las visitas allí. Con eso les envío el borrador, con los pendientes de la reunión listados.

### Inmobiliaria Vértice Austral

Gracias por corregirme lo de la ley. Yo tenía diciembre de 2026 en la cabeza. Lo confirmo con nuestro asesor legal, pero igual prefiero partir ordenados, porque hoy tenemos RUT y fotos de interiores dando vueltas en WhatsApp personales y eso es peor que cualquier opción que me describes.

Lo que me deja tranquila es que las cuentas queden a nombre de Vértice Austral, el respaldo en JSON y poder pausar todo. Eso ponlo en el borrador como condición desde el día uno. También que quede escrito qué retención de audios configuramos, quién entra a ver las grabaciones y que las fotos a Anthropic se activan solo después de tener los DPA. Que no tengan respaldo en Chile lo anoto como riesgo y se lo voy a decir tal cual a Patricio. Lo que lo mitiga es que sea un piloto corto, de salida mensual y con los datos en nuestras cuentas.

Una consulta más por el tema Los Coigües: si no hay campo de lote, ¿podríamos registrar el lote o el modelo de la caldera como texto en el caso y filtrarlo después? Para el piloto me serviría aunque sea así de rústico.

Esta semana te confirmo el proyecto con numeración solo numérica, una estimación gruesa de reclamos desde HubSpot y quién haría las visitas. Quedo atenta al borrador. Gracias a los dos por la franqueza.
