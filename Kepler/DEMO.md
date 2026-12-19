# Guion de demo · Holgura

Cinco minutos. Antes de empezar: `npm start`, abrir http://localhost:3000 y pulsar **Reiniciar**.

## La frase

> Cuando se atrasa un material, el problema no es el material: es que nadie sabe si los subcontratistas pueden en las nuevas fechas. Holgura lo averigua, calcula el costo de cada salida y deja la decisión lista para el administrador de obra.

## Escenas

| Min | Qué se muestra | Qué se dice |
|---|---|---|
| 0:00 | Vista **Obra**: Gantt y materiales críticos con su holgura | "Esta es una obra en terminaciones. El agente no hace nada hasta que algo cambia." |
| 0:30 | Pulsar el ejemplo de ventanas y **Entregar al agente** | "Llega el correo del proveedor, tal como llega hoy. Las ventanas se atrasan diez días hábiles." |
| 0:45 | El agente trabaja; a la derecha, las consultas con su canal | "Calcula la cascada: 13 actividades, 6 subcontratistas. Y les pregunta a todos a la vez si pueden." |
| 1:30 | La propuesta | "Correr las fechas parecía costar 5 días. Con la agenda real de los subcontratistas son 23, y $18,4 millones de multa. El proveedor ofrece un despacho exprés por $1,2 millones que deja el hito en plazo." |
| 2:15 | Tabla de alternativas y Gantt | "Estas son las tres salidas, con su costo. El agente recomienda; no decide." |
| 2:45 | Editar un mensaje, mostrar **Bitácora**, pulsar **Aprobar y comunicar** | "Hasta aquí no ha salido ningún mensaje con fechas. El administrador edita, aprueba, y recién entonces se publica el programa v2 y se avisa a cada uno." |
| 3:15 | Vista **Control** → activar «Tabiques Maipo no contesta por ningún canal» → volver a **Obra**, **Reiniciar** y repetir el correo | "¿Y si alguien no contesta? Prueba WhatsApp, después correo, después lo llama. Si no hay caso, no se detiene ni inventa: lo marca como riesgo, con el teléfono." |
| 4:00 | Vista **Control**: indicadores, traza y banco de escenarios | "Cada paso deja traza: qué entró, qué salió, cuánto tardó, cuánto costó. Y la decisión se compara con una referencia calculada. Antes de llegar a una obra, el agente pasó 200 escenarios aleatorios con fallas." |
| 4:30 | **Cargar mi obra** | "Para usarlo mañana: el XML de MS Project, las órdenes de compra exportadas de iConstruye y una planilla de contactos." |
| 4:50 | Ejemplo de cocinas (opcional) | "Y cuando el atraso no afecta, lo dice y no molesta a nadie." |

## Las cinco preguntas, en una línea cada una

1. **Dueño:** el administrador de obra.
2. **Cuándo actúa:** cuando llega el correo de un proveedor avisando un atraso.
3. **Solo / con aprobación:** consulta y simula solo; comunicar, aceptar costos y cambiar el programa requiere aprobación.
4. **Cómo se corrige:** editar, elegir otra alternativa, rechazar, reanalizar o pausar; todo con traza y bitácora.
5. **Qué necesita:** programa de MS Project o Excel, órdenes de compra de iConstruye o el ERP, contactos y la casilla de compras.

## Preguntas probables del jurado

**¿Por qué no lo hace todo el modelo de lenguaje?**
Porque una fecha mal calculada cuesta una multa. El motor calcula, un verificador independiente revisa y el modelo decide qué preguntar y qué recomendar. Si la API se cae, un guion determinista hace el mismo trabajo con las mismas herramientas.

**¿Cómo saben que decide bien?**
Cada decisión se compara con el escenario de menor costo total que calcula el motor, y cada plan con las reglas del programa. Además está la señal del administrador: si aprueba tal cual, edita o rechaza. Y el banco de escenarios lo compara con alguien que conoce toda la agenda.

**¿Los subcontratistas van a contestarle a un agente?**
Es una pregunta abierta y hay que probarla en un piloto. Por eso el diseño no depende de que contesten: escala de canal, y si nadie responde lo deja como riesgo para que el administrador llame. iConstruye ya ofrece comunicación por WhatsApp con proveedores, lo que indica que el canal se usa.

**¿Qué falta para un piloto?**
Una cuenta de WhatsApp Business con plantillas aprobadas y el consentimiento de los contactos, probar las llamadas con acento chileno, y relacionar cada orden de compra con sus actividades. Los adaptadores de Twilio y correo están escritos, pero no se han probado con cuentas reales.

**¿Cuánto cuesta por caso?**
En la demo, centavos de dólar en mensajes. Con Claude se suma el costo del modelo, que la vista Control muestra por caso; aún no lo medimos porque no corrimos el modo LLM.

**¿Qué pasa con una obra de 2.000 actividades?**
El motor es lineal en actividades y cada simulación tarda milisegundos. Lo que no escala solo es la relación entre órdenes de compra y actividades, que es trabajo de puesta en marcha.

## Datos de contexto

Vienen de una búsqueda hecha durante la hackathon. Conviene abrir cada fuente antes de citarla.

- Según el Índice de Transformación Digital de la CChC (2021), el 35% de las empresas usa software de estudio y planificación, y más de la mitad declara no tener datos robustos para decidir. [Fuente](https://www.diarioestrategia.cl/texto-diario/mostrar/4184917/25-empresas-usan-software-controlar-desarrollo-obras)
- Según Diario Financiero, citando a la DGOP, el 96% de los contratos del MOP se modifica, con aumentos de plazo de 30% en promedio. [Fuente](https://www.df.cl/empresas/construccion/mop-alista-cambio-legal-para-nuevo-mecanismo-de-resolucion-a-conflictos)

No encontramos una cifra chilena del porcentaje de atrasos de obra causados por materiales.
