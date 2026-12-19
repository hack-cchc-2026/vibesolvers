# Reflexión privada de Andes Corporativo

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada: reunión con VibeSolvers (ATALAYA)

## Decisión
**No avanzo con ATALAYA como solución. Sí hago el ejercicio de mapeo, acotado y sin compromiso.**

Es un prototipo de hackatón, pensado para vivienda, sin empresa constituida, sin certificaciones, sin integración con Planon y sin clientes. Para un edificio clase A con multas de UF 5 a 30 por día no es una opción hoy. Pero el mapeo del caso Los Militares me sirve aunque ellos desaparezcan: me obliga a definir qué evidencia, qué hitos y qué respuestas debería tener una derivación a la constructora. Ese documento puedo usarlo como especificación para cualquier herramienta, incluido un proveedor que integre con Planon. Cuesta poco y no expone ni datos ni modelos.

## Qué me convenció
- **La franqueza.** Reconocieron desde el inicio que es un prototipo. Cuando aclaré que somos oficinas, dijeron "no voy a forzarlo" en vez de reciclar una demo residencial, que es lo que más me irrita. No prometieron certificaciones, escrow ni inmutabilidad que no tienen.
- **Entendieron mi problema real.** Mi dolor no es atender al cliente ni diagnosticar. Es la cadena rota entre la derivación por correo y la respuesta de la constructora. La idea de una solicitud con evidencia marcada como declarada, comprobada o inferida, con respuesta tipificada (acepta, pide antecedentes o declina con motivo), apunta justo ahí.
- **La traza de solo agregado**, con corrección como evento nuevo y registro de quién y cuándo, es el concepto correcto. Y ser honestos en que hoy no es evidencia de alteración me dio más confianza que si lo hubieran vendido como inmutable.
- **La alerta interna a las 24 horas** si la constructora no responde es útil. Hoy esa espera es un agujero negro.

## Inquietudes y dudas abiertas
- **Inmutabilidad.** "Solo agregado" impuesto por la aplicación no resiste una auditoría ni un juicio. Para el caso de Alcántara y la boleta de garantía de UF 9.500 con Pehuén necesito evidencia con hash encadenado, o al menos copia externa periódica y firmada. Ellos lo plantearon solo como propuesta futura.
- **Origen de la hora.** Siguen sin confirmar si los timestamps son del servidor y cómo se fecha una foto. Tampoco saben si se distingue hora del evento de hora de recepción. Con una sala de máquinas sin señal y un chat web sin modo offline, el sistema no sirve para esa situación.
- **Respaldo de ElevenLabs.** Si Claude no responde en 8 segundos, cae a un modelo por defecto que no saben cuál es. Eso viola mi regla de subprocesadores informados. Mientras no lo cierren, no se lo presento a Daniela como candidato.
- **Ley 21.719.** Mencionaron que la 21.855 la postergó al 15-10-2027. No lo tengo verificado. Lo voy a confirmar con Daniela y con legal antes de apoyarme en ese plazo, pero igual exigimos DPA por contrato.
- **Regiones de alojamiento** de cada subprocesador: pendiente.
- **Continuidad.** Código público y TypeScript estándar mitigan algo, pero alguien tendría que mantenerlo. No tengo a nadie para eso, y TI son cuatro personas. Es el problema de 2023 otra vez: la startup se fue y se llevó los datos.
- **No dijeron cómo se organiza el equipo** después del evento. Quedó como pendiente por escrito.

## Lo que no cubre o no quedó claro
- **Integración bidireccional con Planon y los activos BIM.** No existe. Solo CSV a mano. Es mi requisito central, y es lo que evita otro caso como el del chiller de Alcántara, con OT preventivas registradas contra otro activo.
- **SLA por cliente y escalamiento 24/7** según la matriz contractual. No lo hacen, ni lo pretenden hoy.
- **Contenido de oficinas:** climatización central, ascensores, fachadas, BMS. Las 11 partidas son de vivienda y están fijas en el código.
- **Separación por constructora** (Pehuén y Bravo Montt) y **envío de correos**: no existen.
- **Asignación garantía versus operación y mantención (AFS).** Es el corazón de mi conflicto. Ellos modelan constructora y subcontratista, no tienen el concepto de administradora relacionada.
- **Informes por cliente listos para auditoría** y reportabilidad ESG para el fondo canadiense: no se habló.
- **Los casos que nunca entran:** el ejecutivo comercial y la conserjería. Un sistema nuevo no resuelve eso por sí solo.
- **Mesa nocturna.** No dijeron nada sobre qué pasa de noche cuando Contacta solo registra y deriva. Es el caso del ascensor del hotel en Parque Vitacura.

## Lo confuso o poco creíble
- El agente de voz no aporta valor para mis clientes. Un facility manager de un banco no llama a un chat de voz en el navegador.
- "Decide con reglas, no con IA" suena bien, pero el sistema usa modelos conversacionales y de revisión de fotos. Haría falta separar con claridad qué decide cada capa y que quede en la traza.
- La coordinación "con una persona de su equipo" aprobando todo es razonable, pero mi equipo ya está al límite. No quiero sumar una bandeja más.

## Dónde podría fallar en mi operación
- **Urgencias nocturnas** (chiller, ascensores de hotel): sin telefonía en producción ni escalamiento a técnicos de turno, no sirve.
- **Sala de máquinas sin señal:** evidencia sin hora confiable.
- **Duplicación de registros** con Planon, que es lo que pasó en 2023. Dos fuentes de verdad es lo peor que me puede pasar.
- **Disputas con Pehuén:** si la traza se puede alterar, la contraparte la impugna.
- **Reacción de AFS:** si lo perciben como herramienta "de la inmobiliaria", no lo usan, y un registro único sin AFS no sirve.
- **Datos confidenciales:** planos y modelos de edificios con data centers de clientes no pueden pasar por servicios externos fuera de Chile.

## Qué tendría que cambiar en mi empresa
- Definir **un dueño único del caso** desde el primer contacto, incluso cuando llega al ejecutivo comercial.
- Obligar a registrar **todo en el sistema antes de resolver**, no después.
- Ordenar la clasificación garantía versus operación. Hoy es una disputa sin árbitro, y una herramienta trazable lo va a dejar en evidencia, incluido AFS. Eso no me molesta, pero hay que manejarlo con cuidado con el gerente de AFS y con el directorio.
- Meter a Daniela desde el principio, porque tiene veto.
- Cláusulas en los contratos con constructoras que exijan responder dentro de un plazo y en un formato. Hoy no tenemos SLA con ellas.

## Qué necesitaría para confiar
- ISO 27001 o SOC 2 Tipo II, o un proveedor mayor que las tenga.
- DPA firmado, lista de subprocesadores con regiones y notificación de brechas en 72 horas.
- Evidencia de alteración (hash o copia externa firmada) y timestamps de servidor, con hora de evento separada de hora de recepción.
- SSO con Azure AD probado contra un tenant real.
- Escrow y portabilidad completa, y una entidad legal que los firme.
- Respaldo financiero demostrable y referencias de clientes corporativos.
- Un piloto con criterios de éxito medibles. No acepto otro tipo.

## Qué más esperaría
- Integración con Planon vía API y vínculo con el activo del modelo, **sin reemplazar Planon**, que es línea roja.
- Operación offline con sincronización.
- Matriz de SLA por contrato y escalamiento automático 24/7.
- Informes por cliente y por constructora para auditoría y ESG.
- Detección de reincidencia por activo y por subcontratista.

**Quiénes deberían participar:** Daniela (seguridad), la coordinadora de casos y SLA, el ingeniero de postventa de fachadas, el analista BIM/CAFM (solo para confirmar qué datos del activo se registran en Planon) y legal para el DPA y la 21.719. Con una decisión real, también Tomás Echaurren y el comité de directorio, porque pasaría de UF 3.000. El gerente de AFS tendría que estar desde temprano, aunque cueste.

## Si tuviera que empezar el lunes
No podría. Necesitaría integración con Planon, constructoras separadas, partidas de oficinas, SLA por contrato, DPA firmados, SSO probado, telefonía y una entidad legal con la que contratar. Lo único que sí puedo hacer el lunes es el mapeo en un documento con datos anonimizados.

## Recomendaciones al equipo
1. **Definan el segmento.** O vivienda de verdad, con la CChC y las inmobiliarias residenciales, o un desarrollo explícito para oficinas. No traten de servir a ambos con lo mismo.
2. **Cierren primero lo que bloquea cualquier evaluación de TI:** el respaldo de ElevenLabs, las regiones de cada subprocesador, el origen de los timestamps y la hora de evento versus recepción.
3. **Hagan la traza resistente a auditoría** (hash encadenado, copia externa firmada) antes de hablar de nada más. Es lo más valioso de lo que tienen.
4. **No entreguen sin integración.** Si quieren entrar a corporativo, el primer hito es sincronizar con un CAFM como Planon. Otra capa aislada se descarta.
5. **Constituyan una entidad** que pueda firmar DPA, escrow y derecho a auditoría. Sin eso, ningún corporativo avanza.
6. **Armen una demo con datos de oficinas** (chiller, fachada, ascensores) y no con departamentos.
7. **Pónganse un criterio de éxito medible** para cualquier piloto, por ejemplo tiempo de armado de un informe de trazabilidad de tres semanas a un día.
8. **Mantengan esa forma de comunicar.** Decir qué no tienen les da más credibilidad que cualquier demo.

## Próximos pasos
- Esperar el documento de preguntas y respuestas para Daniela y el borrador del mapeo.
- Preparar con mi equipo la cronología anonimizada de Los Militares.
- Confirmar con Daniela y legal el estado de la Ley 21.719 y la 21.855.
- No prometer nada más. Aunque ATALAYA no siga, el mapeo me sirve como especificación para el hallazgo de auditoría y para la discusión con Pehuén.
