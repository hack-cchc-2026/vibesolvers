# Reflexión privada de Inmobiliaria Las Tranqueras S.A.

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada: reunión con VibeSolvers (ATALAYA)

## Mi decisión

**Pedir más información, sin avanzar a nada operativo.** Acepté la demo con datos ficticios y el documento escrito, porque cuesta poco y la honestidad del equipo lo justifica. Hoy ATALAYA no es una opción de compra para Las Tranqueras. Es un prototipo de hackathon, sin clientes ni pilotos, que incumple tres de mis requisitos indispensables (SAP, región sudamericana, ISO 27001 o SOC 2) y probablemente un cuarto (estados financieros auditados). No lo descarto del todo porque algunas ideas de fondo me sirven y porque hay un motivo táctico que explico más abajo.

## Qué me convenció

- **La honestidad.** No maquillaron nada: dijeron "no hay integración con SAP", "los SMS están apagados", "no tenemos ISO", "no sé la región", "la app sin conexión no existe". Con mi historia de 2018, un proveedor que dice la verdad vale más que uno que promete. Eso no basta para comprar, pero sí para seguir conversando.
- **La lógica de falla sistémica.** El incidente de edificio con tabla de montantes y los focos por umbrales son reglas explicables. Le puedo mostrar eso a un abogado, a Compliance o a un auditor sin decir "la IA lo decidió". Es justo lo que no vimos en Mirador Collao: 64 casos sueltos.
- **Que lo que compromete a la empresa lo apruebe una persona.** Con Ñuñoa Parque todavía fresco, me importa que el sistema no actúe solo.
- **El enfoque de separar IA y reglas.** La IA extrae la partida y las señales de riesgo, y las reglas calculan la garantía y la urgencia. Es una arquitectura sensata para un negocio con exposición legal.

## Mis inquietudes principales

1. **Datos de propietarios procesados fuera de Chile.** Voz y transcripciones con ElevenLabs, razonamiento y fotos con Anthropic, y todo sobre Cloudflare. No saben la región, las certificaciones ni los DPA. Con la Ley 21.719 vigente en diciembre de 2026 y un DPO ya nombrado, esto no es teórico. Además tenemos el incidente de Ñuñoa sin notificar y Compliance teme una fiscalización de la Agencia. Meter otro flujo de datos personales con transferencia internacional sin sustento es lo último que necesito.
2. **La fecha de la ley.** El equipo dijo que la 21.719 entra en vigor en octubre de 2027, y la corregí. Es un detalle, pero un proveedor que quiere venderle a una empresa regulada debería manejar bien el marco legal. Lo anoto como señal de que no tienen todavía la madurez regulatoria que necesitamos.
3. **SAP.** Hoy no hay nada, ni siquiera diseñado. Ni la vuelta de casos hacia SAP está pensada. Mi línea roja son las planillas como integración, y lo único que existe es CSV. Si no se resuelve, ATALAYA suma un traspaso manual a los 900 que ya hacemos con Atento.
4. **Alcance real del historial.** Solo ve lo que entra por ATALAYA. Mientras el formulario, Atento, el correo, las salas de venta y el WhatsApp sigan paralelos, la detección de fallas sistémicas queda ciega para la mayor parte de lo que pasa. Es la paradoja: la detección solo funciona si ATALAYA es el ingreso único, y eso exige un cambio de operación grande.
5. **Madurez del producto.** El panel mezcla historial de demostración, no hay aviso de grabación, el protocolo de gas no se puede cargar con datos reales, la agenda tiene bloques solo a las 9 y las 11, y Twilio nunca se probó. Todo funciona con datos ficticios.
6. **Continuidad del proveedor.** Un equipo de hackathon, sin ISO, sin clientes y sin estados auditados. No sé si existirán en 18 meses. Nuestra línea roja de proveedores sin estados financieros auditados probablemente los deja fuera hoy.

## Necesidades que no cubre, o que no quedó claro si cubre

- **Integración bidireccional con SAP S/4HANA** (y la migración a RISE en 2027).
- **SSO con Entra ID, roles y logs exportables a Sentinel.** No preguntaron ni respondieron sobre esto, y no sé si existe. Rodrigo lo va a pedir en la primera media hora.
- **App de inspectores sin conexión.** No existe. Los inspectores de CTI usan Procore, y sin integración con eso o una alternativa creíble, repetimos 2018.
- **Trazabilidad entre inmobiliaria, constructora y subcontratista.** Mencionaron la solicitud a la constructora, pero no quedó claro cómo se mide el cumplimiento de plazos ni cómo se maneja el caso Antofagasta (60 días contractuales contra 30 prometidos).
- **Portal para administradoras** con permisos acotados. No se habló. Trabajamos con unas 25, y ComunidadFeliz y Edipro son relevantes.
- **Reportería para el directorio**, incluidos costo por ticket, reincidencia y costo de garantías por partida. No se mencionó.
- **Omnicanalidad real:** WhatsApp, formulario, correo. Hablaron de voz y chat con enlace, pero no de absorber los canales actuales.
- **Segunda vivienda y casas:** el importador rechaza unidades como "B-3". Lomas de Pucón no pasaría tal como está.
- **Casos en regiones con DS 19:** vecinos sin correo y con mala conectividad. Felipe (jefe zonal sur) va a preguntar por esto y hoy no hay respuesta.
- **Volumen y escala:** no sé qué pasa con 3.200 a 3.600 unidades al año y 41 proyectos.

## Lo que me pareció confuso o poco creíble

- Que **"el agente atiende a cualquier hora"** y a la vez la agenda no ofrezca visita un sábado a las 15:00 y las alertas reales estén apagadas. Atender sin que alguien tome el caso no resuelve Pucón; solo deja constancia. Con los abogados de ese condominio, constancia sin acción es peor.
- La **tabla de conexiones por montante.** Es buena idea, pero depende de que alguien (CTI) entregue planos y alguien cargue y valide los datos. En la práctica es un proyecto de datos grande y políticamente delicado. Sin esa tabla, el diferenciador principal se apaga.
- Un **"piloto acotado"** cuando todos los requisitos se vuelven condiciones de entrada. No existe un piloto chico si el CISO, Compliance, Compras y TI tienen que aprobar antes.
- La **voz como canal principal** para propietarios mayores o vecinos DS 19. No sé si funciona bien con acentos, ruido, llamadas cortadas o personas que no quieren hablar con un agente. No vi evidencia.

## Dónde creo que podría fallar en mi operación

- **Mirador Collao 2.0:** si entra gente por ATALAYA y otra por Atento y el formulario, el sistema ve 8 casos y nosotros 64. Peor aún, daría una falsa sensación de control.
- **Cierre de tickets por CTI:** mi sospecha, apoyada en una muestra de mi analista (23 % de reaperturas), es que CTI cierra en planilla sin reparar. ATALAYA arma la solicitud y coordina, pero no veo cómo verifica el cierre real. Si el inspector "confirma o corrige" en una página web, seguimos dependiendo de su palabra.
- **Fricción con CTI:** nadie quiere ceder datos ni métricas. ATALAYA depende de que CTI entregue planos, use la orden de trabajo y confirme cierres. Sin sponsor fuerte, se repite el patrón de 2018.
- **Emergencias fuera de horario:** hoy el turno de CTI no se mide. Si ATALAYA genera alertas que nadie acusa, quedamos con evidencia escrita de que avisamos y nadie respondió. Es peor ante SERNAC o ante un directorio.
- **Fotos y voz:** personas que mandan fotos del interior de su casa o relatan situaciones personales. Es dato personal y de la vida privada, sin política de retención ni aviso de grabación.
- **Error de la IA en señales de riesgo:** si el modelo no detecta que un relato es una emergencia, la urgencia baja. Ellos dicen que hay reglas, pero no vi cómo se mide el falso negativo.

## Qué tendría que cambiar en mi empresa

- Definir **un solo ingreso** de reclamos y renegociar el rol de Atento (contrato hasta junio de 2027, 42 % de rotación, errores de tipificación). Esto me interesa porque quiero absorber parte de ese presupuesto, unos UF 4.200 al año, pero es una decisión de contratos y no se resuelve con un piloto.
- **Gobierno de datos con CTI:** acceso a planos, a Procore, al detalle de cierres. Esto requiere que el gerente general respalde y que Patricio Ferrada acepte, algo delicado por su parentesco con el controlador.
- Definir **catálogo de tipologías** (220 hoy) y mapearlo con las partidas y la garantía del art. 18 de la LGUC.
- Responsables y turnos de guardia reales para emergencias, con medición.
- Un **plan de gestión del cambio** serio, como el de Salesforce en 2022: sponsor, capacitación y metas.
- Pasar por el comité de inversiones TI (todo lo que supere UF 3.000 al año), licitación en Ariba, RFI, RFP, prueba de concepto y evaluación de seguridad.

## Dificultades de integración

- **SAP on-premise con soporte de Accenture hasta 2028 y migración a RISE en 2027.** Cualquier diseño debe contemplar ambas etapas. No sé si hay interfaces habilitadas para sistemas externos; lo tiene que responder Rodrigo.
- **Procore** (inspectores de CTI) sin integración con SAP hoy. ATALAYA añadiría un tercer sistema en terreno.
- **Atento** con su propio sistema.
- **Salesforce Sales Cloud** de ventas, sin conexión con postventa. Rodrigo prefiere extender SAP o ir por Service Cloud, así que va a ver ATALAYA como "una isla más". Tiene un argumento fuerte, y yo no tengo todavía uno mejor para rebatirlo.
- **Entra ID y Sentinel:** sin respuesta.
- **Azure o AWS en región sudamericana:** ellos están en Cloudflare, lo que exigiría una excepción formal.

## Qué información, controles y garantías necesitaría

- Por escrito: región de procesamiento, certificaciones, DPA y retención de ElevenLabs, Anthropic y Cloudflare. En especial cuánto tiempo guarda ElevenLabs el audio y si se puede desactivar o reducir la retención.
- Alternativa con datos en Sudamérica, o una arquitectura que evite enviar datos identificables al exterior (anonimización antes del modelo, por ejemplo).
- Contrato de encargo de tratamiento alineado con la Ley 21.719, evaluación de impacto y análisis de transferencia internacional revisado por nuestro DPO.
- ISO 27001 o SOC 2 Type II de VibeSolvers, o un plan creíble con fecha para obtenerlo, más pentest y el cuestionario de 180 preguntas.
- Estados financieros auditados.
- Referencias de clientes regulados (hoy no hay ninguno).
- Documentación de APIs, modelo de datos, roles y auditoría de accesos. Es lo que pedirá Rodrigo.
- Pruebas con **métricas**: precisión de clasificación, falsos negativos en emergencias, tasa de contención, tiempo de respuesta. Hasta ahora todo es "funciona con datos ficticios".
- Un plan de continuidad: qué pasa con nuestros datos y nuestra instalación si VibeSolvers desaparece.

## Qué más esperaría que hiciera

- Integración con Procore o app offline para inspectores.
- Portal de administradoras y comunicación estructurada con ellas (hoy es por correo).
- Seguimiento de SLA por constructora y subcontratista, con alertas de vencimiento. Esto responde directo al caso Antofagasta.
- Verificación de cierres (fotos con fecha, confirmación del propietario) para atacar las reaperturas, y medición de reincidencia.
- Costos por ticket y por partida.
- WhatsApp como canal principal, que es el que usan los propietarios.
- Dashboards para el comité de auditoría y el directorio (riesgo, contingencias legales).
- Registro de actividades de tratamiento que ayude al DPO.

## Quiénes más deberían participar

- **Rodrigo Valdebenito (TI):** evaluará la RFI y es quien responde sobre SAP, Azure y Entra. Participa desde la primera demo.
- **CISO:** tiene poder de veto. Entra tras la primera demo, como acordé. No lo voy a saltar.
- **Compliance y el DPO:** transferencia internacional, DPA y evaluación de impacto.
- **Compras:** el proceso Ariba.
- **Accenture:** si Rodrigo lo decide, para SAP.
- **Felipe Sanhueza (jefe zonal sur):** prueba de realidad en terreno, conectividad y vecinos DS 19.
- **Patricio Ferrada (CTI):** más adelante y con cuidado. Sin CTI no hay solución, pero antes de llegar a él debo tener el terreno preparado y el respaldo del gerente general.
- **Mi analista de datos:** para validar con datos reales (anonimizados) la hipótesis de reaperturas.

## Qué necesitaría para empezar el próximo lunes

Con honestidad: **nada de esto puede empezar el próximo lunes**, y no quiero que nadie lo prometa. Lo único que haría esa semana es:

1. Recibir el documento escrito sobre proveedores, regiones, certificaciones y retención.
2. Agendar con Rodrigo la demo con datos ficticios (edificio tipo Collao y emergencia de sábado, mostrando qué pasa a las 15:00 sin mensajería real).
3. Pedirle a Rodrigo que averigüe con Accenture si hay interfaces de integración disponibles en S/4HANA.
4. Avisar al DPO que existe esta conversación.

Para un uso real haría falta integración con SAP aprobada, datos en Sudamérica o una justificación jurídica aceptada por el DPO, certificación, mensajería activa, protocolos cargados, aval de CTI y pasar el proceso formal. Estimo 9 a 12 meses como mínimo, y es lo que me cuesta que entiendan.

## Mi lectura táctica (solo para mí)

- Quiero lanzar el RFI en marzo de 2027 y necesito dos o tres proveedores serios para que la licitación sea competitiva. El gerente de finanzas sospecha que ya tengo un favorito, y no lo tengo. ATALAYA, tal como está, probablemente no pasa los filtros, así que **no puedo contar con ellos como uno de esos dos o tres** salvo que cambien mucho. Sí les diré que pueden participar en el RFI si cumplen, para no cerrar la puerta ni generar sospechas.
- Tengo hasta abril de 2028 para mostrar una baja del 25 % en el tiempo de cierre. De 47 días a unos 35 no se logra con un prototipo. Se logra con visibilidad sobre CTI, mejores plazos con subcontratistas y detección temprana. ATALAYA aporta algo de lo último, pero mi problema más grande es con CTI y el control de cierres, y ellos no tocan eso todavía.
- Rodrigo probablemente preferirá una extensión de SAP o Service Cloud. Aunque ningún partner presentó una propuesta convincente para terreno, ATALAYA no resuelve eso hoy tampoco. Si lo defiendo sin respuestas sobre SAP, SSO y región, pierdo credibilidad con TI.
- Con el incidente de Ñuñoa sin notificar y el directorio ya molesto, cualquier decisión que implique voz de propietarios fuera de Chile y sin certificaciones me expone personalmente. Prefiero que el equipo sea descartado por criterios claros antes que arriesgarme.

## Recomendaciones al equipo de VibeSolvers

1. **Resolver primero lo no negociable**, antes de agregar funciones: región de datos (Sudamérica o anonimización antes de enviar al exterior), certificación (aunque sea un plan con fecha y un tercero que opere la infraestructura) y estados financieros. Sin eso no pasan Ariba.
2. **Diseñar la integración con SAP por escrito**, con lectura y escritura de avisos, considerando RISE. Que investiguen las interfaces típicas de S/4HANA y lleguen a la conversación con Rodrigo con una propuesta concreta, no con "habría que diseñarlo".
3. **Documentar APIs, modelo de datos, roles, SSO con Entra ID y logs hacia Sentinel.** Es lo primero que Rodrigo va a pedir.
4. **Mostrar métricas, no solo funcionalidad:** pruebas con casos sintéticos realistas, tasa de falsos negativos en emergencias, precisión de clasificación y tiempos de respuesta.
5. **Activar y probar de verdad la mensajería** y el flujo de alertas con acuse de recibo para todas las emergencias, no solo gas. Que la demo de Pucón termine con una persona que tomó el caso, con evidencia.
6. **Pensar en el terreno:** al menos una versión web instalable con modo sin conexión para órdenes de trabajo y fotos, o una integración con Procore. Hoy no tienen respuesta para Felipe.
7. **Arreglar lo básico del producto:** aviso de grabación, política de retención, importador que acepte unidades alfanuméricas y bloques de agenda en fines de semana.
8. **Conocer el marco legal local**, empezando por la fecha de la Ley 21.719, y prepararse para hablar con un DPO y con Compliance.
9. **Aclarar el modelo de verificación de cierres**, porque ahí está el valor real para mí: que un cierre no dependa solo de lo que diga el inspector.
10. **Plantear el proyecto como un cambio de operación**, no como una herramienta: quién sponsorea, cómo se trabaja con CTI y con Atento, qué se mide y cómo se capacita. Con 2018 en la memoria, eso pesa más que cualquier demo.
11. **Ser realistas con los plazos.** Con un proceso de 9 a 12 meses y requisitos de seguridad, cualquier promesa de implementación rápida es una línea roja. Les agradecí que no la hicieran, y deberían mantenerlo.

**Resumen:** buen equipo, buena honestidad y buena idea central, pero un producto muy inmaduro para una empresa como la nuestra. Sigo en contacto, sin compromisos, y esperaré el documento escrito para decidir si vale la pena seguir.
