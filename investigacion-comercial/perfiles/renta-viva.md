# Renta Viva

## Ficha de la empresa

- **Razón social:** Renta Viva SpA. Opera bajo un contrato de gestión con el Fondo de Inversión Renta Residencial Andes I, administrado por Cordillera AGF (ficticia). Los aportantes son dos AFP, una compañía de seguros de vida y un family office.
- **Años en el mercado:** fundada en 2017. Abrió su primer edificio en 2018 en Estación Central.
- **Cartera:** 14 edificios operativos con 3.240 departamentos en arriendo. Once están en Santiago (Estación Central, Independencia, San Miguel, Ñuñoa, Santiago Centro y La Florida) y tres en Concepción (centro y Chiguayante). No vende unidades.
- **Pipeline:** 3 edificios en construcción que suman unos 790 departamentos, con entregas entre marzo de 2027 y el segundo semestre de 2028. En promedio incorpora entre 300 y 450 unidades al año.
- **Segmento:** clase media emergente y profesionales jóvenes. Arriendos entre $390.000 y $720.000 mensuales, con studios, 1D1B y 2D2B. Ocupación de 95,8% en Santiago y 91% en Concepción.
- **Constructoras:** todas externas, contratadas por el fondo en modalidad suma alzada. Tres constructoras distintas han construido la cartera: Constructora Pehuén, Inarco Sur y Constructora Valdés & Lira (todas ficticias). Renta Viva actúa como propietario y es quien reclama las garantías de la LGUC: 3 años para terminaciones, 5 para instalaciones y 10 para estructura.
- **Dotación:** unas 190 personas.

## La postventa hoy

En Renta Viva la "postventa" es en realidad **mantención continua y atención al residente**. La gestiona la Gerencia de Experiencia y Operaciones Residenciales.

**Equipo**
- **Customer Care:** 9 agentes y 2 supervisoras. Atienden de 8:00 a 22:00 todos los días.
- **Mantención:** 34 técnicos propios multifuncionales (gasfitería, electricidad, carpintería y pintura). Trabajan en turnos rotativos. De 22:00 a 8:00 queda una guardia nocturna de 3 técnicos en Santiago y 1 de llamado en Concepción. Hay 2 jefes de mantención, uno por ciudad.
- **Edificios:** 14 *community managers*, uno por edificio, que hacen las veces de administrador.
- **Garantías:** 1 coordinador dedicado a perseguir los reclamos a las constructoras.

**Canales**
- App de residentes, desarrollada por una agencia e integrada a Zendesk por API.
- WhatsApp Business, conectado a Zendesk.
- Correo.
- Conserjería, que ingresa tickets desde un tablet.
- Línea telefónica de emergencias 24/7.

**Volumen y asignación**
- Reciben unos 3.100 tickets al mes, un 40% de ellos por WhatsApp.
- Las triggers de Zendesk clasifican cada ticket por edificio y categoría. Los supervisores asignan a los técnicos según una planilla de Google Sheets con turnos y zonas.
- Los técnicos cierran el ticket desde el celular con foto, pero los materiales usados se registran aparte en un Google Form.

**Plazos reales**
- Emergencias (agua, electricidad, cerradura): primera respuesta en una mediana de 47 minutos.
- Resto: resolución en una mediana de 2,1 días y un percentil 90 de 9 días.
- Los tickets que dependen de la constructora tardan en promedio 38 días.

**Qué miden**
- Todo se lleva a BigQuery y se modela con dbt. Los dashboards están en Looker Studio.
- Indicadores: costo por ticket (hoy **$18.400**, considerando mano de obra, materiales y overhead), resolución en primera visita (64%), CSAT (4,3 de 5), tickets por unidad al año (11,5) y tasa de renovación (71%).
- Han cruzado datos y comprobaron que un residente con más de 2 tickets reabiertos tiene 2,4 veces más probabilidad de no renovar.

**Qué tercerizan**
- Ascensores, con contrato de mantención con un proveedor multinacional.
- Climatización y salas de bombas.
- Control de plagas.
- Limpieza de fachadas.
- Pintura en recambios de unidad, cuando hay alta rotación.

**Coordinación con constructoras y subcontratistas**
- Los defectos atribuibles a obra se agrupan en Zendesk con una etiqueta y se envían a cada constructora por correo, en un Excel con fotos.
- Cada constructora tiene su propio formato y no hay un portal común.
- A los subcontratistas de mantención se les avisa por WhatsApp y su trabajo no queda trazado en Zendesk.

## Problemas que viven

1. **Filtraciones en Edificio Mirador Biobío, Concepción (junio-julio 2026).** Con el frontal de lluvia aparecieron filtraciones por ventanas en 41 departamentos. Constructora Pehuén tardó 5 semanas en enviar a su subcontratista de ventanas y discutió cuáles casos eran "mal uso". Mientras tanto, los técnicos propios hicieron sellados provisorios que después hubo que rehacer. Se emitieron $14 millones en descuentos de arriendo y 9 residentes no renovaron. La gerenta de activos del fondo pidió explicaciones por escrito.

2. **Falla en serie de termos en Edificio Parque Mapocho, Independencia (agosto 2026).** Un lote defectuoso de termos eléctricos dejó sin agua caliente a 60 departamentos en dos semanas. En una sola noche entraron 26 tickets por WhatsApp que nadie identificó como el mismo problema. La guardia nocturna se saturó y un técnico hizo 4 visitas inútiles. Recién al tercer día alguien detectó el patrón. Hubo 11 publicaciones en Instagram etiquetando a la marca.

3. **Ingreso sin coordinación en Edificio Alameda Norte, Santiago Centro (septiembre 2026).** Un técnico entró con llave maestra a un departamento por una "filtración al piso de abajo". El aviso al residente se había enviado por la app, pero la arrendataria no tenía activas las notificaciones. Ella presentó un reclamo formal y amenazó con demandar por violación de domicilio. Legal tuvo que revisar todo el protocolo de ingresos y quedó en evidencia que no existe un registro auditable de consentimientos.

4. **Garantías prescritas en Edificio Los Tilos, San Miguel (noviembre 2026).** Al preparar un reclamo consolidado contra Valdés & Lira, se descubrió que 118 defectos de terminaciones ya habían superado los 3 años. Los tickets existían, pero nunca se habían enviado formalmente. El costo absorbido fue de unos $41 millones.

5. **Repuestos (crónico).** El inventario de repuestos está en Excel en dos bodegas. Los técnicos van a la ferretería sin orden de compra, y el costo de materiales del ticket se estima en lugar de medirse.

## Tecnología, seguridad y cumplimiento

**Madurez y equipo**
- Madurez alta en datos y media en operación de terreno.
- Equipo de Data & Tech de 6 personas: Head, 2 data engineers, 1 analista y 2 de soporte TI. Sin desarrolladores de producto: la app es de la agencia.

**Sistemas y contratos vigentes**
- Zendesk Suite Professional, 22 licencias. **El contrato vence en marzo de 2027** y la cotización de renovación subió un 22% en dólares.
- Google Workspace.
- HubSpot para comercialización de arriendos.
- Softland para contabilidad.
- Un sistema propio de cobranza de arriendos.
- Stack de datos en GCP: BigQuery, dbt y Looker Studio.

**Exigencias de cumplimiento**
- Ley 21.719 de Protección de Datos Personales, ya en vigencia este mes. Legal la tiene como prioridad: inventario de tratamientos, encargados de tratamiento con contratos firmados, minimización de datos y bases de licitud documentadas para fotos al interior de los departamentos.
- Exigen alojamiento en nube con región definida y cifrado, SSO con Google, roles por edificio y logs de acceso exportables.
- El fondo exige auditoría externa anual (una Big Four) y reporte ESG trimestral a los aportantes.
- Las AFP aportantes enviaron en 2026 un cuestionario de ciberseguridad. A los proveedores críticos se les pide SOC 2 Tipo II o ISO 27001, o al menos un pentest reciente.

## Cultura y toma de decisiones

**Cultura**
- Cultura de startup con disciplina de fondo: todo se discute con datos y se pilotea en uno o dos edificios antes de escalar.
- Baja resistencia al cambio en la oficina central. La resistencia real está en los técnicos con más antigüedad, que desconfían de cualquier cosa que "los vigile".

**Quién decide e influye**
- **Decide:** el gerente general, Rodrigo Ossandón. Cualquier gasto anual sobre UF 1.500 requiere visto bueno del comité de inversiones de Cordillera AGF.
- **Influyen:** la gerenta de Experiencia y Operaciones, el Head of Data (que tiene poder de veto técnico) y el gerente de Finanzas, que pide un caso de negocio con payback menor a 18 meses.

**Experiencias pasadas con tecnología**
- **Buena:** la migración a Zendesk (2020) y la integración de WhatsApp, que bajaron los correos perdidos casi a cero.
- **Mala (2024):** contrataron una app de gestión de técnicos con una startup local. Duró 7 meses, la app se caía sin señal en los subterráneos y la startup cerró. Desde entonces exigen funcionamiento offline y cláusulas de salida con exportación completa de datos.

## Quién asiste a la reunión

**Camila Fuenzalida, Gerenta de Experiencia y Operaciones Residenciales (39 años)**
- **Trayectoria:** ingeniera comercial de la Universidad de Concepción. Trabajó 8 años en operaciones de retail (Cencosud) y entró a Renta Viva en 2019.
- **Estilo:** directa, rápida e impaciente con presentaciones genéricas. Interrumpe con "¿y eso cuánto me baja el costo por ticket?". Le gustan las demos con casos reales y odia las láminas con íconos.
- **Qué le importa:** la renovación y su CSAT. Es exigente pero defiende a sus técnicos.
- **Qué le preocupa:** cargarle otra herramienta al equipo de terreno y volver a repetir lo de 2024.

**Matías Riquelme, Head of Data & Tech (34 años)**
- **Trayectoria:** ingeniero civil en computación de la Universidad de Chile. Viene de una fintech y es quien armó el stack en GCP.
- **Estilo:** técnico, escéptico y preciso. Preguntará por la API, los webhooks, el modelo de datos, la residencia de los datos, cómo se exportan y qué subprocesadores tienen.
- **Qué le importa:** no crear un silo nuevo; todo debe llegar a BigQuery.
- **Qué le preocupa:** el lock-in y el cumplimiento de la Ley 21.719.

## Lo que la empresa busca y lo que no tolera

**Busca**
- Bajar el costo por ticket.
- Detectar incidentes masivos de forma automática.
- Trazar subcontratistas y materiales.
- Gestionar las garantías contra las constructoras con alertas de prescripción.
- Contar con un registro auditable de ingresos a departamentos.

**Indispensable**
- Integración bidireccional con Zendesk, o un reemplazo creíble.
- App de técnicos que funcione offline.
- Exportación de datos a BigQuery.
- SSO y roles por edificio.
- Contrato que defina al proveedor como encargado de tratamiento según la Ley 21.719.

**Líneas rojas**
- Seguimiento GPS continuo de los técnicos.
- Datos alojados sin región definida.
- Pagar implementación por adelantado sin un piloto medido.
- Proveedores sin respaldo financiero demostrable.
- Precio por usuario que penalice crecer.

## Información privada

- **Presión del directorio.** Para 2027, el directorio fijó a Camila una meta de **bajar el costo por ticket un 15%** y subir la renovación a 75%. Su bono depende de eso.
- **Venta de edificios.** El fondo evalúa vender en 2027 dos edificios de Concepción, Mirador Biobío y Torre Collao, por la vacancia. El data room exigirá un historial de mantención ordenado por unidad, que hoy no existen en forma usable.
- **Margen de negociación con Zendesk.** La subida del 22% en la renovación es el verdadero gatillo de la reunión. Camila está dispuesta a reducir licencias si otra herramienta absorbe la gestión de terreno.
- **Agenda propia de Matías.** Está prototipando por su cuenta un clasificador con LLM que agrupa tickets duplicados. Si el proveedor no supera eso, lo verá como redundante.
- **Negociación colectiva.** Los técnicos formaron un sindicato en mayo de 2026 y negocian en marzo de 2027. Cualquier cosa que suene a control de productividad puede volverse un conflicto.
- **Mala relación con Constructora Pehuén.** La relación está muy deteriorada. El fondo estudia acciones legales por Mirador Biobío y necesita evidencia ordenada por fecha.
- **Métrica que nadie publica.** El 18% de los tickets se reabre, y en Concepción llega al 27%.
