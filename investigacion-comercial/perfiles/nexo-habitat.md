# Nexo Hábitat

## Ficha de la empresa

- **Fundación:** 2018, por dos excompañeros de Ingeniería Civil Industrial de la Universidad de Chile. Uno venía de una inmobiliaria tradicional y el otro de una fintech.
- **Tamaño:** 31 personas. Cuatro son desarrolladores, más un CTO cofundador y una diseñadora UX/UI.
- **Proyectos entregados:** tres edificios. Nexo Irarrázaval (Ñuñoa, 2021, 96 unidades), Nexo Ramón Cruz (Ñuñoa, 2023, 142 unidades) y Nexo Gran Avenida (San Miguel, 2025, 214 unidades).
- **En curso:** Nexo Departamental (San Miguel, entrega estimada en junio de 2027, 188 unidades) y Nexo Grecia (Ñuñoa, en obra gruesa, 120 unidades).
- **Unidades por año:** entre 150 y 210 en régimen.
- **Segmento:** departamentos de 1D1B y 2D2B, de 2.800 a 5.200 UF, para profesionales de 26 a 38 años. Cerca del 40 % compra para arrendar. Atienden solo la Región Metropolitana.
- **Propiedad:** los fundadores tienen el 58 %. Un family office ligado a la industria del retail tiene el 30 % y un fondo de venture capital local que entró en 2023, el 12 %. El directorio tiene cinco miembros.
- **Constructora:** externa, contratada por licitación en cada proyecto. Constructora Andalué hizo Irarrázaval y Ramón Cruz. Gran Avenida la hizo Constructora Pehuén Ltda., que cambió de controlador a mitad de obra. Para Departamental volvieron a Andalué.

## La postventa hoy

**Personas**
- **Catalina Reyes**, Jefa de Experiencia Cliente. Ve postventa, escrituración y comunidad.
- **Matías Soto**, coordinador de postventa. Es técnico en construcción y hace todas las visitas a terreno.
- Un practicante de Ingeniería Comercial que hace triage durante media jornada.

**Canales**
- El canal oficial es la app "Nexo" (iOS y Android, hecha en Flutter, con backend en Node.js y PostgreSQL sobre AWS). El cliente abre la solicitud por recinto, sube hasta 6 fotos y elige categoría.
- No hay teléfono ni correo de postventa. El correo general responde con un mensaje automático que deriva a la app.
- En la práctica, unos 25 clientes tienen el WhatsApp personal de Matías, y los inversionistas con 3 o más unidades le escriben directo a Catalina.

**Herramientas**
- El módulo de postventa es propio y se gestiona desde un backoffice web.
- La agenda de visitas funciona con Cal.com integrado.
- Las notificaciones salen por push y por correo con SendGrid.
- El CRM comercial es HubSpot. El ERP es Softland, que usan administración y finanzas, y no está integrado con la app.

**Asignación**
- Matías revisa la cola cada mañana y deriva a la constructora por correo, con un PDF que genera el backoffice.
- La constructora no usa la app. Andalué responde por correo y Pehuén lo hacía por WhatsApp a través de su jefe de postventa.

**Plazos**
- La promesa en la app es primera respuesta en 48 horas hábiles y visita en 7 días hábiles.
- En 2026 la primera respuesta promedio fue de 31 horas, pero el cierre promedio llegó a 38 días corridos, con colas de más de 120 días en Gran Avenida.

**Métricas**
- Tickets abiertos, tiempo a primera respuesta, rating de cierre (1 a 5) y NPS trimestral. No miden reaperturas ni costo por ticket.

**Tercerización**
- Gasfitería y electricidad menor, solo cuando la constructora no responde, con dos maestros de confianza a los que se les paga por boleta.
- La garantía legal según el artículo 18 de la LGUC (3, 5 y 10 años) queda formalmente en manos de la constructora, pero ante el cliente responde Nexo.

**Administraciones**
- Irarrázaval y Ramón Cruz tienen a Administraciones Cordillera, que usa Edipro. Gran Avenida tiene una administradora independiente que trabaja con planillas. Ninguna se conecta con la app, así que los problemas de espacios comunes llegan por los comités.

## Problemas que viven

1. **Gran Avenida, marzo a junio de 2026.** En los primeros 90 días después de la entrega entraron 1.140 tickets, casi el triple de lo proyectado. Hubo filtraciones en las ventanas de las fachadas norte y oriente y fallas en los termos eléctricos de una partida defectuosa. Pehuén, ya con su nuevo dueño, dejó de responder correos durante tres semanas. Nexo terminó pagando de su bolsillo **$41 millones** en reparaciones que todavía intenta recuperar con cargo a la retención.

2. **El bug de las fotos, mayo de 2026.** Una migración del bucket S3 cambió las URLs firmadas, y durante 11 días los tickets se crearon sin imágenes. Matías visitó departamentos "a ciegas". Una clienta que había reportado una mancha de humedad descubrió en la visita que tenía hongos. Su reclamo terminó en el **SERNAC** y se cerró con una compensación de 25 UF. El postmortem identificó que no había pruebas de integración en ese flujo.

3. **Comité de Ramón Cruz, agosto de 2026.** El comité acusó a Nexo de "esconderse detrás de una app" por una bomba de impulsión que falló dos veces. El ticket existía, pero estaba catalogado como espacio común y nadie lo vio, porque la administradora no tiene acceso al backoffice. El presidente del comité publicó un hilo en LinkedIn con 300 reacciones, justo cuando Nexo estaba lanzando Nexo Grecia.

4. **Inversionista de 6 unidades, octubre de 2026.** Un cliente con seis departamentos arrendados pidió que sus arrendatarios pudieran reportar fallas. La app solo admite al propietario, así que los arrendatarios terminaron llamando al corredor y este le escribió a Catalina. Se hizo un "parche": dar de alta a los arrendatarios como usuarios secundarios directamente en la base de datos. Eso hoy es un riesgo de privacidad.

## Tecnología, seguridad y cumplimiento

**Madurez y equipo**
- Su madurez es alta para la industria, pero frágil. La infraestructura se maneja con Terraform, el CI/CD con GitHub Actions y la observabilidad con Sentry y Grafana.
- No hay QA dedicado. El equipo de 4 devs también mantiene la web comercial, el cotizador y las integraciones con HubSpot.

**Contratos vigentes**
- AWS, con créditos de startup que se acaban en marzo de 2027.
- HubSpot Sales Pro, con renovación en abril.
- SendGrid, Cal.com y Softland.

**Datos y cumplimiento**
- Tienen una política de privacidad publicada, pero no un registro de actividades de tratamiento.
- La **Ley 21.719 de protección de datos personales**, que entró en vigencia este mes, fue tema del último directorio. El family office pidió un diagnóstico de brechas antes del primer trimestre de 2027.
- Fotos de interiores, RUT y datos de arrendatarios conviven sin clasificación.

**Exigencias de los inversionistas**
- Nunca han tenido una auditoría de seguridad externa. El fondo de VC exige un pentest anual a partir de 2027.
- El directorio pide un roadmap con costo total de propiedad (TCO) para las decisiones de construir o comprar sobre 1.000 UF.

## Cultura y toma de decisiones

**Cultura**
- Es estilo startup: Slack, OKRs trimestrales y un orgullo explícito de "no ser una inmobiliaria más".
- Hay desdén por el software inmobiliario tradicional, al que consideran "hecho para la constructora, no para el cliente".
- La resistencia al cambio no es a la tecnología, sino a **depender de otros**.

**Quién decide**
- Deciden los dos cofundadores: Tomás Ibáñez (CTO) y Andrés Vergara (CEO).
- Sobre 1.000 UF anuales, la decisión pasa por el directorio. Ahí el representante del family office actúa como freno financiero.

**Quién influye**
- Catalina, por los dolores operativos.
- El VC, que empuja a "enfocarse en el core".

**Experiencias pasadas**
- **Buena:** construir la app en 2021 les dio prensa, diferenciación y un NPS inicial de 62.
- **Mala:** en 2022 contrataron un software de postventa de mercado para Ramón Cruz y lo abandonaron a los cinco meses. No tenía API documentada, las exportaciones venían en Excel con formatos cambiantes y el soporte se demoraba semanas. Eso reforzó el dogma interno de "construir antes que comprar".

## Quién asiste a la reunión

**Tomás Ibáñez, 36 años, cofundador y CTO**
- **Trayectoria:** ingeniero civil en computación. Fue backend lead en una fintech chilena y vivió dos años en Berlín.
- **Personalidad:** técnico, rápido y algo arrogante, aunque honesto.
- **Estilo:** interrumpe para pedir la documentación de la API, pregunta por webhooks, rate limits, SSO, export completo de datos y dónde está alojada la información. Se aburre con demos de pantallas.
- **Qué le importa:** no perder el control del stack y que su equipo no termine "integrando cosas feas".
- **Qué le preocupa:** que comprar algo se lea como un fracaso de su equipo.

**Catalina Reyes, 33 años, Jefa de Experiencia Cliente**
- **Trayectoria:** ingeniera comercial. Viene de customer success en una empresa SaaS.
- **Estilo:** pragmática, cálida, cansada. Habla de casos concretos y de los tiempos de cierre.
- **Qué le importa:** que la constructora y las administraciones trabajen en el mismo sistema.
- **Qué le preocupa:** que se vuelva a evaluar una solución durante seis meses y no cambie nada.

## Lo que la empresa busca y lo que no tolera

**Busca**
- Un componente que resuelva el **flujo con terceros**: un portal para constructora, subcontratistas y administraciones con SLA y trazabilidad, sin reemplazar su app.
- Una API REST o GraphQL completa, webhooks, SDK o embebido con su propia marca.
- Soporte para arrendatarios con permisos delegados.

**Requisitos indispensables**
- Export total de los datos en formato abierto y sin costo.
- Datos alojados en AWS u otro proveedor equivalente con región definida, contrato de encargo de tratamiento acorde a la Ley 21.719 y SSO con Google Workspace.
- Precio por unidad o por edificio, no por usuario.

**Líneas rojas**
- Que el cliente final vea otra marca o tenga que descargar otra app.
- Contratos de 3 años con permanencia.
- "Integración disponible próximamente".
- Implementaciones que exijan más de 2 semanas de trabajo de su equipo.

## Información privada

- **El equipo está quebrado.** El dev senior que construyó el módulo de postventa renunció y se va el 31 de enero. Nadie más conoce bien ese código. Tomás no lo dirá a menos que le pregunten por mantención o por el bus factor.
- **Viene una Serie A.** Nexo levanta capital en el segundo semestre de 2027. El VC le dijo en privado a Andrés que el NPS actual de 21 (en 2023 era 48) es "un problema de narrativa". Por eso Andrés quiere una solución andando antes de junio, cuando se entregue Departamental.
- **La agenda oculta de Tomás.** Quiere usar la reunión para conocer arquitecturas y modelos de datos y quizás replicarlos internamente. Si no lo convencen la API y la apertura, pedirá una "prueba técnica" larga sin intención real de comprar.
- **El juicio con Pehuén.** Catalina sabe que Nexo prepara una demanda contra Pehuén por los $41 millones y que la evidencia está desordenada entre correos, WhatsApp y el backoffice. La trazabilidad con fecha y foto de cada derivación le importa más de lo que deja ver.
- **La relación con Andalué.** El gerente de postventa de Andalué ya avisó que no va a usar "una plataforma distinta por cada inmobiliaria". Si la solución no es liviana para la constructora, no funcionará.
- **Un incumplimiento que se cerró en silencio.** El parche de los arrendatarios en la base de datos no está documentado. Hay alrededor de 40 personas con acceso a fotos de interiores sin consentimiento explícito. Catalina lo sabe, y le preocupa por la nueva ley.
