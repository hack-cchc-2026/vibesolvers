# Reflexión privada de Grupo Integra Ciudad

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada: reunión con ATALAYA (VibeSolvers)

## Mi decisión

**Sigo en conversación, pero no es una compra ni un piloto todavía.** Acepté una reunión en enero con Ignacio y pedí un documento por escrito. Lo hago porque valoro la honestidad del equipo y porque el diagnóstico de mis dolores es correcto. Pero hoy no tienen nada que yo pueda usar. Es un prototipo de hackatón con datos ficticios, y casi todo lo que me importa figura como "propuesta" o "desarrollo acotado".

No pierdo nada con seguir mirando. Tampoco voy a apostar mi prestigio interno por algo que no existe.

## Qué me convenció

- **No maquillaron nada.** Dijeron desde el inicio que era un prototipo, que no hay integración con Planok, que los reportes SERVIU no existen, que la foto no es obligatoria y que las áreas comunes no están cubiertas. Eso me da más confianza que una demo bonita. Con otros proveedores me he enterado de estas cosas a mitad del contrato.
- **Entendieron el problema real.** La pantalla de cierre con causa real, quién cerró y cuándo, y la reapertura del caso si no quedó resuelto, apuntan a mi problema con Termovent. Con los "reparado" sin respaldo me costó $18 millones y tres semanas de discusión.
- **La lógica "la IA conversa, las reglas deciden, una persona aprueba"** me parece sensata para un tema con el SERVIU y la LGUC. No quiero un bot que prometa garantías.
- **Aceptaron que cualquier desarrollo lo harían ellos**, sin cargar a TI.
- **El cobro por inmobiliaria y no por usuario** va en la dirección correcta. Los subcontratistas entran con enlaces firmados que no ocupan cupos de Cloudflare Access.
- **Ofrecieron una columna de subsidio y un reporte por partida y fecha** como algo acotado. Es lo que más me duele, y me sirve que el reporte parta de una marca de subsidio sin RUT.

## Inquietudes y dudas abiertas

1. **Planok.** Sin conexión, mi gente ingresa todo dos veces, y eso es una línea roja. Ni yo ni ellos sabemos si Planok tiene API o carga masiva. Eso depende de Ignacio y de Planok.
2. **Un reporte SERVIU parcial es peligroso.** Solo cubriría lo que pase por ATALAYA. Lo histórico y lo que entre por el formulario web quedan fuera. Un reporte incompleto que se vea como oficial es peor que la planilla, porque tiene apariencia de verdad. Además, el panel hoy **mezcla historial ficticio con casos reales**. Eso tiene que quedar resuelto antes de cualquier uso.
3. **Áreas comunes.** Hoy no se resuelven. El registro exige unidad, y el administrador no tiene canal propio con fotos. Altos del Maipo es justo ese caso. Es mi dolor más caro, con el comité con abogado, y la solución es solo una propuesta.
4. **WhatsApp.** Es una de mis cuatro prioridades y casi no obtuve respuesta. Solo supe que esa entrada por mensajería nunca se probó con una cuenta real, y que los mensajes que no calzan quedan como tarea para un ejecutivo. El caso de Lampa (54 conversaciones perdidas por una licencia) sigue sin respuesta: quién atiende, quién tiene acceso, cómo se traspasa. Tampoco sé si funciona con mi WhatsApp Business actual, que está sin API y en teléfonos físicos.
5. **El agente de voz está pensado para el residente.** Mis dolores están en subcontratistas, SERVIU, administradores y WhatsApp. Me pregunto si me ofrecen lo que ellos construyeron o lo que yo necesito. Además, hoy no hay telefonía real conectada, así que "atiende por voz" es hasta ahora solo una demo.
6. **Datos fuera de Chile** (Cloudflare, ElevenLabs, Anthropic) bajo la Ley 21.719. Mi política de terceros todavía está en borrador y el fondo ya me observó los datos en teléfonos y planillas. No puedo agregar un riesgo nuevo. Hoy no hay SLA ni contrato definidos, y sin cláusula de tratamiento de datos no avanzo.
7. **Separación entre constructoras y roles.** Todas las cuentas "constructora" ven todas las solicitudes, y los ejecutivos ven todos los proyectos. El acceso por rol no está probado con Cloudflare Access real. Rodrigo Ortúzar y sus jefes de obra no deberían ver todo. Los subcontratistas, menos.
8. **Una voz que explica "lo básico" con el manual** podría contradecir lo que decimos legalmente. No entendí bien dónde termina la explicación y dónde empieza un compromiso mío.
9. **Madurez del equipo.** Son un equipo de hackatón. ¿Quién me soporta un viernes a las seis? ¿Hay continuidad después de la hackatón?

## Necesidades que no cubre o que no quedó claro

- Reportes SERVIU completos, con histórico y con las ventas libres separadas.
- Áreas comunes sin unidad y con el administrador como solicitante.
- Centralizar WhatsApp.
- Foto obligatoria al cerrar, que hoy no existe.
- Medir reincidencia y desempeño por subcontratista. Se lo mencioné solo de pasada y no lo desarrollaron. Hoy no medimos nada de eso.
- Una vista que me deje calcular "contingencias de postventa por unidad entregada". El fondo lo pide para el primer semestre de 2027 y hoy no puedo calcularlo. Esto no se lo dije al equipo, pero es lo que más pesa en mi cabeza. Mi estimación es de unos 3,4 requerimientos por vivienda y un 31 % de reincidencia en filtraciones.
- Atención fuera de horario y emergencias de agua o gas. Hoy se las derivo al conserje y no tocamos el tema.

## Lo confuso o poco creíble

- Que un modelo de visión marque una foto como "validada, dudosa o no corresponde". Me gusta como antecedente, pero no sé cuán confiable es con fotos reales de obra, mal iluminadas, tomadas por un subcontratista apurado. Quiero ver tasas de error con casos nuestros.
- "Desarrollo acotado" sin plazos ni costos. Son cinco desarrollos que condicionan el piloto: Planok, foto obligatoria, subsidio, áreas comunes y separación entre constructoras. Eso no es acotado.
- No sé qué pasa con los datos de un piloto si no seguimos.

## Dónde podría fallar en mi operación

- **Viernes a las seis, el administrador manda fotos sueltas por WhatsApp.** Hoy no hay canal para eso y quedaría como tarea de un ejecutivo, igual que ahora.
- **Casas pareadas con "Lote 12" o letra y número.** El sistema solo acepta números de 2 a 5 dígitos.
- **Termovent cierra por correo como hoy.** Si el subcontratista no entra al enlace, no cambia nada. Los 30 días de vencimiento de los enlaces tampoco calzan con una reparación que se alarga.
- **Doble ingreso a Planok** en pleno ciclo de entregas. Mis ejecutivas ya pasan el 40 % del WhatsApp a mano.
- **Rodrigo y sus jefes de obra** lo viven como "más pega". Si lo boicotean, se acabó.
- **El reporte SERVIU parcial** que sale como oficial y vuelve a objetarse.
- **Una ejecutiva de licencia** y nadie con acceso, que es lo que ya me pasó en Lampa.

## Qué tendría que cambiar en mi empresa

- Que Ignacio apruebe técnicamente (API, alojamiento, accesos, Ley 21.719) y que la política de terceros salga del borrador.
- Que Tomás Saavedra, el gerente general, apruebe si pasa de 300 UF, y que finanzas entienda por qué hace falta.
- Nombrar un responsable que cargue la marca de subsidio y los catálogos. Con mi analista yéndose en enero, nadie sabe armar el informe del SERVIU. Esa dependencia es un riesgo mayor que la herramienta, y no se la dije al equipo.
- Que Rodrigo Ortúzar acepte que su gente use evidencia. Es un conflicto abierto. Una herramienta que deje trazabilidad me sirve como respaldo interno, pero si la presento mal me explota.
- Definir cómo se integra con Planok y qué hago en la negociación de marzo. Llevo desde 2024 pidiendo un campo de subsidio y una vista de áreas comunes, y me responden "está en el roadmap". Una buena alternativa me da palanca, y no descarto reemplazar el módulo si la propuesta fuera muy superior, aunque no lo voy a decir de entrada. Hoy ATALAYA no está cerca de eso.

## Lo que necesito para confiar

- Un documento claro de qué existe hoy y qué es desarrollo, con plazos y costos por desarrollo.
- Contrato con SLA y cláusula de tratamiento de datos (Ley 21.719), con detalle de qué datos viajan a qué proveedor y en qué país.
- Plan por escrito de la integración con Planok y qué pasa si Planok no ofrece API.
- Separación entre datos reales y ficticios, y entre constructoras.
- Resultados de pruebas con una cuenta real de WhatsApp.
- Un piloto con criterios de éxito medibles, un proyecto simple y fuera de febrero y marzo. Las dos condiciones que puse siguen firmes: sin carga para mis inspectores y sin app para el residente.
- Una salida clara: exportar mis datos y terminar sin costo si no funciona. Con la app de 2022 pagamos un año de algo que nadie usó.

## Qué esperaría que hiciera además

- Reincidencia por unidad, por partida y por subcontratista, para discutir con evidencia.
- Alertas de plazo por etapa (5 días de visita, hoy 7).
- Un indicador de contingencias por unidad entregada para el fondo.
- Un canal de WhatsApp compartido, con traspaso entre ejecutivas.
- Trazabilidad entre constructora y subcontratista, que hoy ocurre por correo y teléfono.

## Quiénes deberían participar

- **Ignacio Rebolledo**, con veto técnico.
- **Una jefa zonal** (RM o Valparaíso) y un inspector, para ver cómo se vería en terreno.
- **La analista de reportes**, antes de que se vaya, para documentar el informe SERVIU.
- **Finanzas**, por el cruce con la nómina y las retenciones de garantía del SERVIU.
- **Tomás Saavedra**, cuando haya algo concreto.
- **Planok**, para saber qué ofrecen.
- Más adelante, **Rodrigo Ortúzar**, cuando tenga algo que mostrarle que no parezca una acusación.

## Qué necesitaría para empezar el próximo lunes

Hoy no podría. Para partir necesitaría, como mínimo, que existiera la conexión con Planok o una carga masiva segura, la marca de subsidio, la foto obligatoria, el canal para el administrador, el contrato con SLA y la separación de constructoras. Con eso recién podría empezar en un proyecto simple y fuera de entregas. Lo que sí puedo hacer el lunes es juntarme con Ignacio y ordenar mis propias planillas: la nómina de subsidio por unidad y el listado de áreas comunes.

## Recomendaciones al equipo

1. **Prioricen y no prometan todo.** Partan por una sola cosa que se pueda probar: el cierre con foto obligatoria y trazabilidad de subcontratistas. Es lo más cerca de estar listo y lo que más me sirve para discutir con Termovent.
2. **Resuelvan Planok antes que cualquier otra cosa.** Sin eso me piden doble ingreso, y es mi línea roja. Lleguen a la reunión con Ignacio con una opción A (API), una B (carga masiva) y una C (archivo programado), y con el costo de cada una.
3. **Expliquen el tratamiento de datos antes de que lo pregunte TI.** Qué viaja a Cloudflare, ElevenLabs y Anthropic, con qué contrato, si se guardan o no y dónde. Sumen el borrador de la cláusula.
4. **Dejen de hablarme de voz y háblenme de WhatsApp y del administrador.** Es lo que me importa. Si no pueden hacerlo, díganlo.
5. **Limpien el panel de datos ficticios** y no me muestren números que no existen.
6. **Prueben con unidades "Lote 12" y "B-3"** y con casos de áreas comunes reales (Altos del Maipo me sirve de ejemplo).
7. **Entréguenme lo escrito antes de enero**, con el detalle de lo que existe, lo que es desarrollo y lo que no saben. Tengo que mostrárselo a Ignacio y a Tomás, y no quiero defender algo que no entiendo.
8. **Piensen en un piloto con alcance y salida claros**, con plazo, costo y criterios de éxito, para que no quede como "otra app más, como la de 2022".
