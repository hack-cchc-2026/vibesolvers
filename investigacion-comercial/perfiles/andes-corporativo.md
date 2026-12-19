# Andes Corporativo

## Ficha de la empresa

- **Tamaño:** 85 empleados directos. Facturación anual en torno a UF 2,1 millones entre venta y arriendo.
- **Trayectoria:** 19 años en el mercado. Partió en 2007 con dos edificios de oficinas en El Golf.
- **Proyectos:** 14 edificios entregados (11 de oficinas y 3 mixtos con oficinas, retail en primer piso y un hotel). Hoy tiene 3 en curso: *Torre Nueva Apoquindo* (entrega en marzo de 2027), *Parque Vitacura Mixto* (2028) y *Hub Huechuraba Norte* (en obra gruesa).
- **Volumen:** entre 35.000 y 55.000 m² útiles al año. Se traduce en 60 a 120 "unidades" (plantas o medias plantas) vendidas o arrendadas a empresas, más locales comerciales.
- **Segmento:** oficinas clase A y A+, con certificación LEED Gold o Platinum. Sus clientes son multinacionales, bancos medianos, estudios de abogados, una AFP y empresas de tecnología.
- **Regiones:** Región Metropolitana (Las Condes, Vitacura, Providencia y Huechuraba). Evalúa un proyecto en Concepción.
- **Grupo económico:** pertenece al grupo familiar Echaurren-Valdivieso, que tiene inversiones en energía y agroindustria. Desde 2021, un fondo de inversión inmobiliario canadiense tiene el 35% y dos asientos en el directorio.
- **Constructora:** externa. Trabaja casi siempre con dos constructoras grandes que licita por proyecto, *Constructora Pehuén Ingeniería* y *Bravo Montt Construcciones*.
- **Administración de edificios:** *Andes Facility Services* (AFS) es una administradora relacionada, del mismo grupo. Administra 12 de los 14 edificios.

## La postventa hoy

**Personas:**
- **Rodrigo Saavedra**, Gerente de Operaciones y Postventa.
- **Dos ingenieros de postventa**, uno mecánico y uno eléctrico.
- **Una coordinadora de casos y SLA**.
- **Un analista BIM/CAFM** que trabaja medio tiempo para postventa y medio para desarrollo.
- **Personal de AFS en terreno:** jefes técnicos de edificio, con turnos 24/7 en los edificios grandes.

**Cómo llegan los requerimientos:**
- Los clientes corporativos reportan por el portal del CAFM (Planon), por correo al *facility manager* de AFS o directamente a su ejecutivo comercial de Andes. Esto último pasa demasiado.
- Las urgencias, como caída de ascensores, filtraciones o fallas de chillers, entran por teléfono a la conserjería y AFS las escala por WhatsApp.
- Un tercio de los casos se registra en Planon después de resuelto, o nunca.

**Herramientas:**
- **Planon** como CAFM, integrado con los modelos Revit vía Autodesk Construction Cloud. Cada orden de trabajo queda georreferenciada al activo del modelo.
- **SAP Business One** como ERP.
- **Salesforce Sales Cloud** para la relación comercial. No está integrado con Planon.
- **BMS Siemens Desigo CC** en los edificios nuevos y Honeywell en los antiguos.
- **Power BI** para los informes mensuales.

**Asignación:**
1. La coordinadora clasifica cada caso en una de dos categorías:
   - **Garantía:** responsabilidad de la constructora y los subcontratistas según el art. 18 de la LGUC, con plazos de 3, 5 y 10 años.
   - **Operación y mantención:** responsabilidad de AFS.
2. Los casos de garantía se derivan por correo formal a la constructora. Ella deriva al subcontratista de climatización, ascensores (Schindler, Otis), fachadas o eléctrico.

**Plazos:**
- Los contratos de arriendo y compraventa incluyen anexos de SLA:
  - Primera respuesta: 2 horas para críticos y 24 horas para normales.
  - Solución: 72 horas para críticos y 15 días hábiles para normales.
  - Multas de UF 5 a UF 30 por día de atraso, según el contrato.
- **Cumplimiento real:** el 71% de los críticos se resuelve dentro de plazo, aunque el informe oficial dice 86%. En garantías de fachada, la mediana es de 47 días.

**Qué miden:** casos abiertos, tiempo de primera respuesta, MTTR por especialidad, multas pagadas y reincidencia por activo. Los datos salen de tres fuentes y se consolidan a mano en Excel antes de cargarlos a Power BI.

**Qué tercerizan:** las mantenciones de ascensores y climatización (contratos con fabricantes), los estudios de fachada (una consultora de ingeniería) y la mesa de ayuda nocturna. Esta última la atiende un call center externo, *Contacta Servicios*, que solo registra y deriva.

## Problemas que viven

1. **Chiller en Torre Alcántara Norte (agosto de 2026).**
   - Falló un chiller en plena ola de calor invernal anómala. El estudio de abogados de los pisos 14 a 17 tuvo salas a 29 °C durante cuatro días.
   - La constructora Pehuén sostuvo que era mala mantención de AFS. AFS sostuvo que era un defecto de instalación del subcontratista.
   - Nadie encontró en Planon el historial de mantención del equipo, porque las OT preventivas estaban registradas contra otro activo del modelo BIM.
   - Andes pagó UF 240 en multas y arrendó equipos portátiles por $8,5 millones. El socio administrador del estudio llamó directamente al gerente general.

2. **Filtraciones de fachada en Edificio Los Militares 4200 (desde marzo de 2026).**
   - Hubo ingreso de agua por juntas del muro cortina en tres pisos, en cada lluvia.
   - Lleva 9 meses y 4 visitas de inspección. El subcontratista de fachadas está en reorganización empresarial.
   - El cliente, filial chilena de una farmacéutica alemana, exigió un informe técnico con trazabilidad completa. Armarlo tomó 3 semanas, porque había fotos en WhatsApp, correos y planillas.
   - El cliente amenaza con no renovar el arriendo en 2027 (unas UF 18.000 anuales).

3. **Ascensores en Parque Vitacura Mixto, etapa 1 (octubre de 2026).**
   - Los ascensores del hotel quedaron fuera de servicio en un fin de semana largo.
   - Contacta Servicios registró el reclamo, pero el protocolo nocturno no tenía el número del técnico de turno de Otis. Respondieron el lunes.
   - El operador hotelero envió una carta notarial.

4. **Auditoría del fondo canadiense (septiembre de 2026).**
   - Los auditores pidieron muestrear 40 casos críticos con su evidencia de cumplimiento de SLA. Solo 23 tenían timestamps verificables.
   - Esto quedó como hallazgo en el informe al comité de inversiones.

## Tecnología, seguridad y cumplimiento

**Madurez y equipo:**
- La madurez es alta en lo técnico (BIM y CAFM) y media-baja en integración.
- El equipo de TI tiene 4 personas: una jefa de TI, un administrador de infraestructura, un desarrollador de integraciones y el analista BIM compartido.
- La ciberseguridad está externalizada en un SOC.

**Contratos vigentes:**

| Sistema | Proveedor | Vigencia | Observación |
|---|---|---|---|
| Planon | Integrador local | Hasta junio de 2028 | Cláusula de salida costosa |
| Salesforce | — | Renovación anual | — |
| Contacta Servicios | Call center externo | Vence en abril de 2027 | Mesa de ayuda nocturna |

**Datos y nube:**
- Política *cloud-first*, con datos alojados en AWS o Azure, preferentemente en región Sudamérica.
- Desde la entrada en vigencia de la Ley 21.719 (diciembre de 2026) exigen DPA firmado, registro de tratamientos y notificación de brechas en 72 horas.
- Los contratos con clientes bancarios y la AFP incluyen anexos de seguridad: ISO 27001 o SOC 2 Tipo II del proveedor, prohibición de subprocesadores no informados y derecho a auditoría.
- Los planos y modelos BIM de edificios con data centers de clientes se consideran información confidencial.

**Exigencias del directorio:**
- El fondo canadiense exige reportabilidad ESG trimestral, incluyendo energía e incidentes.
- Pide trazabilidad auditable de los SLA y un plan de mitigación del hallazgo de auditoría antes de junio de 2027.

## Cultura y toma de decisiones

**Cultura:** ingenieril, formal y orientada al contrato. Prefieren la evidencia a las promesas. La familia controladora es conservadora; el fondo empuja estándares institucionales.

**Resistencia al cambio:** está concentrada en AFS. Su gerente defiende sus procesos y desconfía de cualquier herramienta "de la inmobiliaria".

**Quién decide:**
- **Decisor final:** el gerente general, Tomás Echaurren.
- **Proyectos sobre UF 3.000:** requieren aprobación del comité de directorio.
- **Influyentes:** la jefa de TI, con poder de veto por seguridad, y el gerente de AFS.
- **Recomendación técnica:** Rodrigo.

**Experiencias pasadas:**
- **Buena:** la integración BIM–Planon (2019–2021). Fue lenta, pero funcionó y es su orgullo.
- **Mala:** en 2023 una startup les vendió una app de reclamos para ocupantes. No se integró con Planon, duplicó registros y quebró a los 14 meses, llevándose los datos. Desde entonces exigen respaldo financiero y cláusulas de *escrow* y portabilidad.

## Quién asiste a la reunión

**Rodrigo Saavedra Lagos, Gerente de Operaciones y Postventa.**
- **Perfil:** 48 años, ingeniero civil mecánico de la Universidad de Santiago y MBA de la UAI.
- **Trayectoria:** 10 años en climatización en una empresa de HVAC y 6 en Andes.
- **Estilo:** técnico, directo y algo seco. Hace preguntas de detalle: "¿cómo se integra con Planon, vía API REST o por archivos?", "¿qué pasa con el timestamp si el técnico no tiene señal en la sala de máquinas?".
- **Lo que no tolera:** el lenguaje de marketing y las demos con datos de departamentos residenciales.
- **Lo que le importa:** dejar de ser el que pone la cara por multas que no son culpa de su área, y tener datos que resistan una auditoría.
- **Lo que le preocupa:** quedar expuesto ante el directorio por el hallazgo de auditoría, y que una nueva herramienta agregue otra capa más en vez de unificar.

**Daniela Fuentes Ortúzar, Jefa de TI.**
- **Perfil:** 39 años.
- **Estilo:** desconfiada, metódica, con un checklist de seguridad.
- **Lo que pregunta:** dónde se alojan los datos, quiénes son los subprocesadores y qué certificaciones tienen.
- **Lo que le preocupa:** el *shadow IT* y repetir lo de 2023.

## Lo que la empresa busca y lo que no tolera

**Busca:**
- Un registro único de casos, con trazabilidad inmutable de cada evento y su timestamp.
- Integración bidireccional con Planon y los activos BIM.
- Escalamiento automático 24/7 según la matriz de SLA de cada contrato.
- Informes por cliente listos para auditoría.
- Asignación clara de responsabilidad entre garantía (constructora) y operación (AFS).

**Requisitos indispensables:**
- ISO 27001 o SOC 2.
- DPA conforme a la Ley 21.719.
- Exportación completa de datos.
- Referencias de clientes corporativos.
- SSO con Azure AD.

**Líneas rojas:**
- Reemplazar Planon.
- Alojar datos fuera de jurisdicciones aceptadas sin informarlo.
- Proveedores sin respaldo financiero.
- Exigir que los clientes corporativos descarguen una app.
- Pilotos sin criterios de éxito medibles.

## Información privada

- **La cifra de cumplimiento está inflada.** El 86% de cumplimiento de SLA críticos reportado al directorio se calcula excluyendo los casos "en disputa" con la constructora. Con todos los casos es 71%. Rodrigo lo sabe y teme que salga a la luz.
- **Hay un conflicto abierto con Pehuén.** Andes retiene UF 9.500 de una boleta de garantía por el chiller de Alcántara y evalúa una demanda. Rodrigo quiere evidencia sólida para ese juicio.
- **No quiere renovar con Contacta Servicios.** El contrato vence en abril de 2027 y ya tiene aprobado un presupuesto de UF 2.200 anuales que podría redirigir.
- **AFS es un problema de fondo.** El gerente de AFS, Felipe Valdivieso, es sobrino de la familia controladora. Muchos retrasos son de AFS, pero nadie lo dice abiertamente. Una herramienta trazable lo dejaría en evidencia, y Rodrigo en parte quiere eso, aunque no lo admitirá.
- **El integrador de Planon no le convence.** Es lento y caro; cobra UF 25 por cada cambio menor. Rodrigo estaría abierto a que otro proveedor tome la integración.
- **Necesita resultados antes de junio de 2027.** El fondo canadiense evalúa que Torre Nueva Apoquindo sea administrada por un operador internacional (JLL o CBRE) en vez de AFS. Si Rodrigo no muestra mejoras para entonces, pierde peso en la decisión.
