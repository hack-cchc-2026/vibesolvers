# Reflexión privada de Renta Viva

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada tras la reunión con VibeSolvers (ATALAYA)

## Mi decisión

**Pedir más información y avanzar solo a la etapa previa sin datos personales. No hay piloto ni compromiso de compra por ahora.**

La conversación fue útil, sobre todo porque el equipo fue franco. Pero hoy ATALAYA es un prototipo de hackathon pensado para postventa de venta, no para un operador de arriendo con 3.100 tickets al mes. No cumple ninguno de mis indispensables: ni integración con Zendesk, ni offline, ni BigQuery, ni SSO probado, ni roles por edificio, ni contrato de encargado de tratamiento. Si me hubieran dicho que sí a todo, habría desconfiado más.

Tengo una ventana de decisión en el primer trimestre de 2027 y la renovación de Zendesk vence en marzo, con un alza del 22% en dólares. Por eso vale la pena gastar unas semanas de Matías y mías en la evaluación técnica. El costo de hacerlo es bajo, siempre que no haya pago por adelantado.

## Qué me convenció

- **La honestidad.** Dijeron "no" varias veces, sin que yo se lo pidiera: sin Zendesk, sin WhatsApp, sin offline, sin pentest, sin DPA, sin región fijada, sin respaldo financiero. Eso me da más confianza en lo que sí afirman que cualquier lámina.
- **La lógica de incidentes.** Agrupar reclamos en un solo incidente, detectar focos y mandar una sola solicitud justificada a la constructora con alerta a las 24 horas apunta directo a Mirador Biobío. Las 5 semanas de Pehuén y el desorden de evidencia son justo lo que necesito, y más aún porque el fondo estudia acciones legales y va a pedir evidencia ordenada por fecha.
- **Que las decisiones críticas las tomen reglas y personas.** Es coherente con lo que me pediría Legal.
- **El diseño anti-lock-in.** Instalación propia, cuentas a nombre nuestro, código público. No reemplaza a un proveedor estable, pero reduce el riesgo de repetir lo de 2024.
- **El cálculo de la garantía del art. 18.** Podría ayudar con lo que pasó en Los Tilos, donde se prescribieron 118 defectos y absorbimos unos $41 millones. Eso no lo discutimos a fondo y hay que volver sobre ello.

## Inquietudes y dudas abiertas

1. **Respaldo financiero.** No hay empresa constituida, ni financiamiento, ni compromiso de continuidad. Es una línea roja mía: proveedor sin respaldo demostrable. El código público ayuda, pero con 6 personas en Data y sin desarrolladores de producto no puedo mantener yo un sistema de agentes.
2. **El fallback de ElevenLabs.** Audio de residentes, dentro de sus departamentos, yendo a un modelo que ni ellos saben cuál es. Legal lo va a objetar de inmediato. Si no se puede apagar, esto puede matar la propuesta.
3. **Región de alojamiento.** "Nada se procesa en Chile" y "no sé si se puede fijar región" es un problema para mí. Con tantos subprocesadores (Cloudflare, ElevenLabs, Anthropic, Mistral, Twilio) la cadena de encargados de tratamiento se complica mucho.
4. **Falta de aviso de grabación y de pantallas de derechos del titular.** Es básico para la Ley 21.719.
5. **Fecha de la ley.** Ellos dicen que se postergó al 15 de octubre de 2027 por la Ley 21.855. Legal la tiene como vigente. Tengo que confirmarlo con ellos, pero igual diseñaría como si rigiera.
6. **Pentest.** No hay ninguno ni en curso. Si el piloto avanzara a datos reales, las AFP no lo van a aceptar.
7. **Mi pregunta de fondo que no se contestó:** ¿esto realmente baja el costo por ticket? Me costó sacar ese número. Mi meta del directorio es bajar 15% el costo por ticket y subir la renovación a 75%, y no salí con ninguna hipótesis de cuánto contribuiría ATALAYA. Eso lo tengo que pedir explícitamente en la propuesta.

## Necesidades que no cubre o que no quedó claro si cubre

- **WhatsApp (40% de los tickets).** No entra. El adaptador existe pero nunca se probó. Los 26 tickets de la noche de Parque Mapocho habrían quedado invisibles.
- **Agrupación por equipo, modelo o lote.** No existe. Y no tengo registro de equipos instalados, así que primero habría que construir ese catálogo nosotros. Es trabajo mío, no solo de ellos.
- **Mantención del día a día.** Dijeron que la agenda automática "calzaría" con mis 34 técnicos, pero no profundizamos. Mis técnicos ya cierran tickets desde el celular con foto en Zendesk, así que ATALAYA no me aporta nada ahí salvo que reemplace esa parte.
- **Materiales y repuestos.** El problema crónico (costo de materiales estimado, no medido; compras sin orden) no se tocó. No es lo que ATALAYA resuelve.
- **Trazabilidad de subcontratistas de mantención.** Hoy les aviso por WhatsApp y no queda nada trazado. Solo quedó implícito que podría cubrirlo.
- **Registro auditable de ingresos a departamentos.** Lo del caso Alameda Norte es una prioridad real, y ni se mencionó en la reunión. Tengo que preguntar si lo cubre.
- **Reabiertos.** El 18% de mis tickets se reabre, y en Concepción llega a 27%. El campo de causa corregida por el técnico podría ayudar, pero no lo conversamos.
- **Historial de mantención por unidad** para un eventual data room de venta. No lo mencioné, pero sería un beneficio colateral si el registro queda bien estructurado.
- **Aislamiento por edificio.** Hoy un ejecutivo ve todos los proyectos. Yo exijo roles por edificio.
- **Constructoras.** No hay aviso por correo: la constructora tiene que entrar a una bandeja web. Con Pehuén, con quien la relación está deteriorada, y con tres constructoras con formatos distintos, eso no va a funcionar sin ajustes.

## Lo confuso o poco creíble

- La llamada de coordinación con el técnico suena en una página web, no en su celular. La telefonía real está pendiente de validación.
- La aceptación automática de la demo cuando nadie tiene la página abierta. Entiendo que hay que desactivarla, pero que exista me dice que el flujo con técnicos reales nunca se probó.
- El modelo según el caso (Claude, gpt-4.1-mini, Mistral, uno desconocido de ElevenLabs) es una lista demasiado larga para auditar. Necesito un único mapa claro.
- "372 pruebas automáticas" es un dato bueno, pero no sustituye una evaluación independiente.
- Mi lectura: el producto está más cerca de un piloto de voz para atención de garantías que de lo que mi operación necesita hoy.

## Dónde podría fallar en mi operación

- **Subterráneos de Concepción y Santiago sin señal.** Es la razón por la que murió la app de 2024. El cierre y las fotos requieren conexión y el offline no existe.
- **Noche de incidente masivo.** Si todo entra por WhatsApp y ATALAYA solo ve voz, no detecta nada. Si la guardia nocturna (3 técnicos en Santiago, 1 en Concepción) tiene que operar dos sistemas, empeora.
- **Duplicación de trabajo.** Un ejecutivo pasando casos a mano a Zendesk es exactamente el canal paralelo que no acepto.
- **Técnicos antiguos.** La pantalla de cierre, donde el técnico "corrige" lo que registró el agente y esa corrección "cuenta en los indicadores", puede leerse como control. Con el sindicato formado en mayo y la negociación colectiva en marzo de 2027, esto puede escalar a conflicto rápido.
- **Calidad del diagnóstico por voz con residentes jóvenes.** Mis residentes escriben por WhatsApp o app. No sé si van a querer hablar con un agente por teléfono. No lo probamos.
- **Datos de catálogo.** Sin montantes ni equipos, el agrupamiento queda a medias. Dependo de los community managers para levantarlos, y ya están saturados.

## Qué tendría que cambiar en mi empresa

- Levantar un catálogo mínimo: montantes por edificio (empezando por uno), y equipos y lotes críticos (termos, bombas, ventanas) reconstruidos desde facturas.
- Definir con Legal, antes de nada, bases de licitud, retención y aviso de grabación.
- Alinear a Relaciones Laborales y a los dirigentes sindicales desde el principio para que el diseño no suene a vigilancia.
- Decidir qué pasa con Zendesk. Si ATALAYA absorbiera la gestión de terreno podría reducir licencias (hoy son 22), pero eso hoy es una hipótesis, no un hecho. No lo mencioné en la reunión y no lo voy a hacer todavía.

## Qué necesitaría para confiar

- Por escrito: el respaldo financiero, si se puede desactivar el fallback y la región por proveedor.
- DPA firmados con cada subprocesador, contrato de encargado de tratamiento y cláusula de salida con exportación completa.
- Pentest independiente reciente, o ISO 27001 / SOC 2 en camino, antes de cualquier dato real.
- SSO con Google probado con un Access real y roles por edificio.
- Criterios de aceptación medibles para: lectura de Zendesk con escritura a BigQuery, offline (cierre y fotos sin señal, con sincronización posterior), y agrupación por equipo y lote.
- Un caso de negocio con payback menor a 18 meses para Finanzas. Hoy no tengo ni la mitad de los números.
- Una prueba retrospectiva: cargar los datos históricos de Parque Mapocho o Mirador Biobío (anonimizados) y ver cuándo habría detectado cada patrón comparado con lo que pasó.

## Qué más esperaría que hiciera

- Aviso por correo a constructoras y subcontratistas, y escalamiento automático.
- Alertas de prescripción de garantías por defecto, con un tablero consolidado por constructora.
- Registro auditable de consentimiento e ingreso a unidades.
- Trazabilidad de materiales y subcontratistas dentro del mismo caso.
- Apertura de datos hacia BigQuery sin pasar por CSV manual.

## Quiénes deberían participar

- **Matías Riquelme**, con veto técnico, desde el día uno. Además tiene su propio prototipo de clasificador con LLM para tickets duplicados; ATALAYA tiene que demostrar que aporta algo que el suyo no, y eso hay que tratarlo con tacto.
- **Legal**, por la Ley 21.719, el fallback y los DPA.
- **Rodrigo Ossandón**, y el comité de inversiones de Cordillera AGF si el gasto anual supera UF 1.500.
- **Finanzas**, para el caso de negocio.
- **Coordinador de garantías** y los **jefes de mantención**, para validar el flujo real.
- **Representantes de los técnicos**, para que el diseño no quede etiquetado como vigilancia.
- **Gerenta de activos del fondo**, que pidió explicaciones por Mirador Biobío, por la parte de evidencia para acciones contra Pehuén.

## Qué necesitaría para empezar el próximo lunes

Honestamente, nada que sirva en producción. Lo que sí podría arrancar el lunes:

- Que Matías revise el código público y pruebe la demo con datos ficticios.
- Que yo pida a Legal una opinión sobre la fecha de vigencia de la ley y sobre si la evaluación sin datos personales gatilla el cuestionario de las AFP.
- Que un community manager levante los montantes de un solo edificio como prueba.
- Que reciba la propuesta de alcance y plazo, con los criterios de aceptación que pedí.

## Recomendaciones al equipo

1. **Resuelvan primero las líneas rojas legales.** Región, fallback, DPA, aviso de grabación. Sin eso no hay conversación posible con datos reales.
2. **Definan un solo mapa de proveedores y modelos.** Qué sale a dónde, con qué retención, y qué falla de forma controlada.
3. **Prioricen lectura de Zendesk con escritura a BigQuery y offline.** Son las dos condiciones que me permiten hablar de piloto.
4. **Construyan agrupación por equipo y lote**, o al menos un catálogo mínimo de equipos instalados. Es el caso de Parque Mapocho.
5. **Entiendan que arriendo no es venta.** Mi caso es mantención continua con garantías como una parte. Si quieren venderme, el valor está en garantías, incidentes y evidencia, no en reemplazar a Customer Care.
6. **Traigan números.** Cuánto ahorra por ticket, cuánto baja el tiempo de reacción con constructoras, cuánto bajan las prescripciones. Sin hipótesis cuantificadas no puedo armar el caso para Finanzas.
7. **Diseñen la pantalla de cierre con cuidado.** Que quede escrito que es calidad de dato, sin métricas individuales ni GPS continuo. Eso se lo pedí y lo repito acá porque es lo que más me puede estallar con el sindicato.
8. **Consigan respaldo.** Una empresa constituida, un socio o un compromiso de continuidad. Mientras tanto, mantengan la propuesta de instalación propia y exportación completa.

**Seguimiento mío:** pasar el correo a Matías, hablar con Legal sobre la fecha de la ley y el cuestionario de las AFP, y esperar la propuesta por escrito antes de fin de año. Si llega vaga o con promesas en lugar de fechas, la descarto.
