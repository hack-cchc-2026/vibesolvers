# Reflexión privada de Grupo Faro Sur

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada tras la reunión con VibeSolvers (ATALAYA)

## Mi decisión

**Sigo en conversación, pero no avanzo a piloto.** Acepté la demo con datos ficticios y esperaré el documento de 15 días hábiles. Hoy ATALAYA no es una solución para mi problema. Es una buena idea para la puerta de entrada, con un equipo honesto, y esa honestidad es lo único que justifica seguir.

Mi problema real está en terreno: la foto que se pierde, el acta en papel, el subterráneo sin señal. Ahí ATALAYA hoy no hace nada.

## Qué me convenció

- **Dijeron "no sé" y "no existe" muchas veces.** Ni una vez me vendieron humo. Después de lo del Mirador Andalién y de Lomas de Collao, un proveedor que exagera me hace más daño que uno que no existe.
- **La separación entre declarado, comprobado e inferido** para cada dato. Es lo más cercano a lo que Fiscalía pide como "evidencia controlable".
- **Las reglas de ruteo son versionadas y legibles**, no decididas por la IA. Poder mostrar "esta regla, esta versión, esta fecha" me sirve ante un directorio o un juez.
- **Que en casos sensibles el agente solo escuche, registre y derive.** Es sensato y Rodrigo puede aprobar el guion.
- **Propusieron un estado de "causa en disputa"** con responsable interino y plazo de escalamiento. Es exactamente lo que faltó en Los Robles.
- **Aceptaron sin pelear** que no se usen datos reales ni "internos" antes de los DPA.

## Mis principales inquietudes

1. **Terreno.** No hay captura offline, ni acta firmada por el propietario, ni foto con fecha y georreferencia garantizadas. Todo es web y necesita señal. En 2021 abandonamos un CRM justo por eso. No me dieron ninguna estimación de cuánto tomaría construirlo, y lo entiendo, pero para mí eso es el 70% del problema.
2. **Integridad de la prueba.** Quien administre la cuenta de Cloudflare puede alterar la traza. Hoy no se podría probar ante un tribunal que no se tocó. Rodrigo lo declaró requisito de entrada y estoy de acuerdo. Después de Mirador Andalién no me sirve nada que no se sostenga en juicio.
3. **No hay telefonía real.** El agente funciona desde el navegador. Me venden "atención por voz", pero no hay una llamada entrando a un número nuestro. No lo pregunté con la fuerza que debí.
4. **Audio y datos en terceros fuera de Chile** (ElevenLabs, Cloudflare, Anthropic), sin DPA, sin cláusula de no entrenamiento confirmada y con retención por definir. El saludo ni siquiera avisa que se graba.
5. **Un equipo de hackathon sin certificación**, sin pentest y sin nadie en Concepción que conozca el stack. Felipe tiene razón: con 4 personas no podemos mantener esto solos, y el fondo exige ISO 27001 o SOC 2.
6. **Pehuén.** Sin correo saliente no entran, y no creo que entren aunque lo tengan. Se resisten a que su gente firme en una plataforma nuestra, y nadie quiere confrontarlos.
7. **Todas las cuentas de constructora ven todas las solicitudes.** Es inaceptable con Calle-Calle y Pehuén en la misma instalación.

## Necesidades que no cubre, o que quedó poco claro si cubre

- **Fotos y actas de terreno**, como dije arriba.
- **Un solo registro por caso.** Hoy no hay integración con el Excel, SharePoint, Planok ni Softland, solo CSV a mano. Si ATALAYA no reemplaza al Excel, mis inspectores digitan cuatro veces en vez de tres.
- **Planok.** No sabemos qué API tenemos habilitada, y Felipe lo dejó como hipótesis. Hay que mirarlo con cuidado, porque ese contrato vence en marzo de 2027.
- **Reporte de exposición en UF para Austral Capital.** No lo conversamos. El panel de fallas por subcontratista y de retenciones solo funciona con datos de demostración.
- **Los WhatsApp que los propietarios siguen mandando a los celulares personales de los inspectores.** ATALAYA no lo resuelve. Un canal formal, con registro y que los propietarios de verdad usen, sería una salida. Pero sin telefonía real eso es solo una promesa.
- **Reclamos de espacios comunes por administraciones** (seis empresas distintas, siempre tarde y mal documentados). Las reglas mandan a la administración, pero no vi cómo entra su información al sistema.
- **Disputa de causa.** Solo existe como propuesta. Hoy ATALAYA no habría evitado las 9 semanas de Los Robles.

## Lo que me pareció confuso o poco creíble

- **"Diagnostica y explica".** En los casos sensibles terminó siendo "escucha y deriva", y en los demás las frases libres las gobierna el prompt, sin garantía. Es un agente prudente, pero distinto de lo que dijeron al partir.
- **Las 372 pruebas** cubren textos guía, no lo que el modelo dice en vivo por voz. Es una reducción de riesgo, no un control.
- **Documentación desactualizada y licencia del repositorio sin clarificar.** Con un repo público, qué podemos hacer con el código pasa a ser tema de contrato.
- **La aceptación automática de la demo** que hay que desactivar antes de operar. Es el tipo de detalle que me hace pensar en cuántos otros hay.
- **La fecha de la Ley 21.719.** Dijeron que se postergó a octubre de 2027. Eso lo verifica Rodrigo, pero nuestra política ya se ordena por esa ley, así que da lo mismo: hay que cumplir el estándar.

## Dónde podría fallar en mi operación

- **Subterráneo sin señal**, donde mis inspectores ya volvieron al papel una vez.
- **Invierno**, con cientos de casos de humedad a la vez. Si la herramienta se cae o es lenta ese mes, pierdo a la gente y la confianza de Fiscalía. Un piloto que arranque mal en junio-agosto mata el proyecto.
- **Inspectores con celulares personales**, que ya mandan fotos por WhatsApp. Si ATALAYA suma pasos, usarán lo de siempre y seguiré con fotos sin metadata.
- **Dos de mis inspectores amenazaron con renunciar** si se suma más papeleo. Un cambio mal diseñado me cuesta gente.
- **Valdivia.** Calle-Calle reparaba sin avisar y sin acta. Si ATALAYA depende de que ellos entren y confirmen, tendríamos otro Parque Krahmer.
- **Pehuén** rechazando o ignorando solicitudes, y el sistema solo mandando una alerta a mi ejecutivo.
- **Que la herramienta exponga lo que no reportamos.** El panel de fallas por subcontratista mostraría que la reincidencia en filtraciones ronda el 35% por la mala calidad de impermeabilización. Eso hoy no llega al directorio. Es lo que más necesito y a la vez lo políticamente más delicado, y con Austral reconsiderando Valdivia hay que cuidar cómo sale a la luz.

## Qué tendría que cambiar en mi empresa

- **Un solo dueño del proceso y de la fuente de verdad.** Hay que decidir si manda ATALAYA, Planok o el Excel. Hoy mandan los tres a medias.
- **Celulares de la empresa para inspectores.** Sin eso no hay captura controlada de fotos.
- **Reglas con Pehuén.** Hay que resolver el conflicto de fondo, porque ninguna herramienta lo arregla. Necesito que gerencia lo empuje, porque yo sola no puedo.
- **Fiscalía y postventa trabajando juntas** desde el diseño, no al final con un informe.
- **Capacitar de verdad.** El módulo de Planok quedó a medias por falta de capacitación.
- **Integración con TI y el integrador de seguridad**, que tienen que revisar antes de cualquier dato real.

## Qué necesitaría para confiar

- Sello de tiempo y hash encadenado verificable de forma independiente, aprobado por Rodrigo.
- ISO 27001 o SOC 2 de los proveedores, y el DPA firmado con cada uno, con la cláusula escrita de no entrenamiento.
- Lista de subencargados, plazos de notificación de brechas y roles de responsable y encargado.
- Un pentest o revisión de código por un tercero.
- Un ambiente de pruebas separado y una baja inmediata de usuarios sin redeploy.
- Un contrato sin limitación de responsabilidad de un mes de servicio, y un depósito del código.
- Estimación escrita y diseño del módulo de terreno, con prueba real offline en un subterráneo nuestro.
- Un caso de referencia, aunque sea pequeño. Hoy no hay ninguna inmobiliaria operando con esto.

## Qué más esperaría que hiciera

- Captura de fotos solo desde la app, sin galería, con nombre generado por el sistema.
- Acta de reparación y de cierre firmada en terreno (firma avanzada en casos sensibles).
- Estado de causa en disputa, con perito independiente cuando Fiscalía lo gatille.
- Reporte de exposición en UF para el directorio.
- Correo saliente y escalamiento a un segundo contacto de la constructora.
- Telefonía real, con aviso de grabación.
- Integración con el Excel (o su reemplazo), con Planok y con Softland.

## Quién más debería participar

- **Rodrigo (Fiscalía)**, que decide casi todo: guion de casos sensibles, valor probatorio, contrato y cuándo se llama a un perito.
- **Felipe y su integrador de seguridad**, para SSO, revisión de código y pentest.
- **Gerencia de Operaciones y el gerente general**, porque si supera las UF 1.500 lo aprueba él.
- **Pehuén**, con un contacto con poder real. También Calle-Calle si vamos a Valdivia.
- **Los inspectores**, sobre todo uno de los escépticos. Si ellos no la adoptan, no hay proyecto.
- **El directorio**, porque esto toca riesgo legal y el fondo está mirando.
- Posiblemente un **perito externo** para definir el criterio de causa.

## Qué necesitaría para empezar el lunes

Honestamente, **nada de esto se puede empezar el lunes en operación.** Lo que sí puedo hacer esa semana:

- Reunir el volumen mensual y el porcentaje de casos sensibles.
- Revisar la estructura del Excel sin datos de propietarios.
- Hablar con Fiscalía para que autorice a los inspectores a acompañar visitas como observadores.
- Pedirle a Felipe la mezcla Android/iPhone y que consulte a Planok por su API.
- Agendar la demo con las tres ejecutivas y un inspector escéptico.

Los tiempos de nuestro proceso (piloto, informe de Fiscalía, comité) hacen que, aunque todo salga bien, un piloto de verdad llegue después del invierno de 2027. Tenemos preaprobado un presupuesto de mitigación de riesgo legal para 2027, y esto podría entrar ahí. Pero solo si el terreno y la integridad de la prueba quedan resueltos con evidencia, no con promesas.

## Recomendaciones al equipo

1. **Prioricen terreno y prueba antes que voz.** Sin captura offline, fotos controladas, acta firmada y traza con sello, la conversación bonita no nos sirve.
2. **Aclaren qué es hoy y qué es propuesta.** Fueron muy claros, pero el resumen final tiene que separar "existe" de "se construiría", con plazos.
3. **Resuelvan lo básico antes de la demo:** aviso de grabación, desactivar la aceptación automática, correo saliente, separación por constructora.
4. **Consigan certificaciones, o un socio que las tenga.** Un equipo sin ISO ni SOC 2 es un riesgo que ni Rodrigo ni el fondo van a aceptar.
5. **Busquen un aliado local** que pueda mantener el stack en Concepción, y cierren el tema de la licencia del código.
6. **No me vendan integraciones que no conocen.** Averigüen qué expone Planok antes de proponer cómo convivir.
7. **Prepárense para el tema político con Pehuén.** Les conviene tener una forma de trabajar con constructoras relacionadas que no dependa de que ellas se alineen por buena voluntad.
8. **Cuiden el tiempo de mi gente.** Si la demo o el piloto me cuestan horas de las ejecutivas y los inspectores, quiero que traigan preguntas claras y no una presentación genérica.

Cierro con esto: me gustó que dijeran la verdad. Si el documento viene igual de honesto, con diseño, plazos y estimaciones por escrito, vale la pena seguir. Si viene con adornos, lo descarto.
