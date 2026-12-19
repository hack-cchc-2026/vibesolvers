# Inmobiliaria Quebrada Verde

## Ficha de la empresa

- **Tamaño:** mediana. Tiene 62 empleados directos, sin contar a los de la constructora. Factura cerca de UF 1,4 millones al año.
- **Años en el mercado:** 27. La fundó en 1999 don Hernán Villalobos, un ingeniero constructor serenense.
- **Proyectos:**
  - **En curso (4):** Condominio Los Algarrobos de San Joaquín (La Serena, etapa 3), Brisas de Peñuelas (Coquimbo, etapa 2), Altos de Las Compañías (La Serena, integración social DS 19) y Parque Limarí (Ovalle, su primer proyecto fuera de la conurbación).
  - **Entregados:** unos 40 proyectos y alrededor de 6.800 viviendas.
- **Unidades por año:** entre 380 y 450. El 85% son casas de dos pisos de 70 a 110 m² y el resto, departamentos de baja altura.
- **Segmento:** clase media. Las viviendas van de UF 2.800 a UF 5.500, con una porción creciente de proyectos DS 19 y compradores con subsidio DS 1.
- **Regiones:** Coquimbo (La Serena, Coquimbo y, desde 2025, Ovalle).
- **Propiedad:** familia Villalobos (70%) y dos socios históricos (30%). El gerente general es Ignacio Villalobos, hijo del fundador. Don Hernán preside el directorio y todavía va a la oficina tres días a la semana.
- **Constructora:** relacionada. Constructora Elqui Norte SpA pertenece en un 50% a la familia y en otro 50% a Rodrigo Cortés, socio de don Hernán. La inmobiliaria trabaja casi exclusivamente con ella.

## La postventa hoy

**Personas:**
- **Paola Rojas**, jefa de postventa.
- **Dos supervisores técnicos**, uno para La Serena y Ovalle y otro para Coquimbo.
- **Una administrativa**, Jessica, que ingresa todos los requerimientos al sistema.
- **Cuadrilla propia de cuatro maestros**: gasfitería, pintura, carpintería y uno polifuncional.

**Canales:**
- Teléfono fijo de oficina.
- Un celular corporativo con WhatsApp, que maneja Jessica.
- Correo postventa@.
- Un formulario web que solo envía un correo.
- Atención presencial en la sala de ventas de Avenida del Mar.

El horario es de lunes a viernes, de 8:30 a 17:30. Los fines de semana nadie responde, aunque Paola contesta WhatsApp desde su celular personal "cuando es grave".

**Sistema:** el SGQ ("Sistema Gestión Quebrada"), en uso desde 2014.
- Es una aplicación de escritorio WinForms en .NET Framework 4.0 con base de datos en Access (.accdb), alojada en una carpeta compartida de un servidor local.
- Allí está todo: clientes, unidades, fechas de entrega, escrituras, requerimientos de postventa, órdenes a subcontratistas y fotos guardadas como rutas a carpetas.
- La hizo Mauricio Ahumada, analista programador que trabajó en la empresa de 2011 a 2019.

**Proceso:**
1. Jessica ingresa el requerimiento.
2. Paola lo revisa cada mañana y lo asigna en una planilla Excel paralela con la agenda de visitas, porque el SGQ no tiene calendario.
3. El supervisor visita, diagnostica y decide si lo resuelve la cuadrilla, la constructora o un subcontratista.
4. Las órdenes a los subcontratistas (ventanas de PVC, termos, cerámica, techumbre) salen por correo o WhatsApp, con fotos adjuntas.

**Plazos reales:** el compromiso declarado es visitar en 7 días hábiles y cerrar en 30. En 2025 la visita promedió 12 días y el cierre, 47.

**Qué miden:** requerimientos abiertos por proyecto y requerimientos por mes. Paola los exporta a Excel a fin de mes y arma el informe para gerencia a mano. No miden reaperturas, satisfacción ni costo por requerimiento.

**Coordinación:** con Elqui Norte hay una reunión los jueves, en la que se discute qué paga cada uno. La constructora no tiene acceso al SGQ. Con las administraciones de los condominios (casi todas pequeñas y locales) la relación es por correo. Cuando hay reclamos de áreas comunes, los comités envían planillas propias.

**Tercerización:** solo la ejecución especializada. No tienen call center.

## Problemas que viven

1. **El Access que casi se pierde (marzo de 2026).**
   - El archivo llegó a 1,8 GB, cerca del límite de 2 GB de Access, y se corrompió un lunes.
   - Cristián, el encargado de TI, lo restauró desde el respaldo del viernes, que estaba en un disco externo.
   - Se perdieron cerca de 60 requerimientos ingresados durante el fin de semana largo y el lunes. Jessica tuvo que reconstruirlos desde WhatsApp y el correo.
   - Ignacio se enteró por un cliente que llamó molesto porque "le dijeron que no existía su reclamo".
   - Cristián compactó la base y archivó en otro archivo los proyectos anteriores a 2016, por lo que hoy consultar el historial antiguo exige abrir dos bases.

2. **Humedad en Brisas de Peñuelas, etapa 1 (invierno de 2025).**
   - Entre junio y agosto de 2025 entraron 43 reclamos por condensación y filtraciones en muros de fachada sur.
   - El SGQ los registró como casos separados y nadie vio el patrón hasta que 18 propietarios se organizaron y presentaron un reclamo colectivo en el SERNAC en septiembre.
   - Elqui Norte sostuvo que era un problema de ventilación de los usuarios. Finalmente se acordó una solución mixta: reaplicar el hidrorrepelente y poner celosías.
   - Costó unos $96 millones, que se dividieron 60/40 tras una discusión tensa entre don Hernán y Rodrigo Cortés.

3. **El celular corporativo robado (noviembre de 2025).**
   - Le robaron el celular de postventa a Jessica en la micro.
   - No tenía respaldo de WhatsApp. Se perdieron conversaciones con fotos y compromisos de visita de unos 35 casos.
   - Dos clientes reclamaron que se les había prometido el cambio de un termo y no había registro de esa promesa.

4. **Garantía mal calculada en Los Algarrobos, etapa 1 (agosto de 2026).**
   - Un propietario reclamó por una fisura en la losa del segundo piso. El SGQ marcó la garantía como vencida porque calcula todos los plazos desde la fecha de recepción municipal y no distingue los plazos de la LGUC (10 años para estructura, 5 para instalaciones y 3 para terminaciones).
   - Se le rechazó por escrito. El cliente llegó con un abogado y la empresa tuvo que retractarse y reparar.
   - Paola quedó expuesta frente a gerencia.

## Tecnología, seguridad y cumplimiento

- **Madurez:** baja a media.
- **Equipo de TI:** una sola persona, Cristián Araya (38 años, técnico en informática del INACAP La Serena), que lleva 9 años en la empresa.
- **Infraestructura:**
  - Un servidor Windows Server 2012 R2, sin soporte desde 2023, en un clóset de la oficina.
  - Respaldo semanal a disco externo, más una copia en un OneDrive que no está bien configurado.
- **Software contratado:**
  - Softland ERP para contabilidad y remuneraciones (contrato anual vigente hasta junio de 2027).
  - Microsoft 365 Business Standard para correo.
  - Un CRM comercial liviano para ventas que no conversa con el SGQ.
- **Política de datos:** no hay una política escrita.
  - El SGQ guarda RUT, teléfonos, correos, datos de crédito hipotecario y copias de escrituras.
  - Cualquier usuario del dominio puede abrir la carpeta de la base.
- **Ley de datos personales:** la Ley 21.719 entró en vigencia el 1 de diciembre de 2026. El contador auditor externo se lo advirtió al directorio en octubre y eso preocupa.
- **Nube:** no tienen nada crítico en la nube. Don Hernán desconfía de que "los datos estén en Estados Unidos".
- **Auditoría:** solo la financiera anual. Los bancos que financian los proyectos piden informes de avance, pero no exigen nada de TI.

## Cultura y toma de decisiones

- **Cultura:** empresa familiar y leal, con poca rotación. El orgullo por "lo hecho aquí" es fuerte. El SGQ es casi un símbolo: "aguantó 12 años, nos costó una fracción de lo que cobran los de Santiago".
- **Quién decide:**
  - Ignacio aprueba los gastos de hasta UF 500.
  - Por sobre ese monto decide el directorio, donde manda don Hernán.
  - Rodrigo Cortés influye por el lado de la constructora y no quiere que nadie le audite los tiempos de respuesta.
- **Experiencias pasadas:**
  - **Fracaso:** en 2018 intentaron implementar un software de gestión de proyectos de construcción y lo abandonaron a los 6 meses porque "nadie lo llenaba".
  - **Éxito:** el cambio de software contable a Softland en 2020, que hizo un consultor externo con migración incluida, aunque se demoró el doble de lo planeado.
- **Resistencia al cambio:** alta en la plana mayor. La jefatura de postventa, en cambio, quiere cambios.

## Quién asiste a la reunión

**Ignacio Villalobos, gerente general (44 años)**
- **Trayectoria:** ingeniero comercial de la Universidad Católica del Norte, con un MBA ejecutivo. Antes trabajó 6 años en un banco en Santiago.
- **Personalidad y estilo:** cordial, pragmático y cuidadoso con los costos. Habla de UF y de riesgos.
- **Qué le importa:** quiere modernizar la empresa sin pelearse con su padre.
- **Qué le preocupa:** que la migración salga mal y quede como "el hijo que rompió lo que funcionaba".

**Cristián Araya, encargado de TI**
- **Estilo:** técnico, desconfiado y de pocas palabras. Hace preguntas precisas: formato de importación, mapeo de campos, qué pasa con los adjuntos, dónde quedan los datos, cómo se exporta si se van.
- **Qué le importa:** es quien conoce el SGQ por dentro y quiere conservar el control.
- **Qué le preocupa:** volverse prescindible.

**Paola Rojas, jefa de postventa (36 años)**
- **Trayectoria:** constructora civil. Llegó en 2021 desde una inmobiliaria de Antofagasta.
- **Estilo:** directa y entusiasta, a veces impaciente. Cuenta casos concretos y pregunta por WhatsApp, la app de técnicos en terreno y los reportes.
- **Qué le importa:** dejar de vivir pegada al celular y tener datos para defenderse frente a la constructora.

## Lo que la empresa busca y lo que no tolera

**Prioridades:**
- Migrar todo el historial desde 2011 sin pérdidas, incluidas las fotos.
- Tener los plazos de garantía de la LGUC bien calculados por tipo de falla.
- Contar con un registro centralizado de WhatsApp.
- Dar acceso controlado a Elqui Norte.
- Generar reportes automáticos.

**Restricciones:**
- Implementación en un máximo de 4 meses.
- Presupuesto anual de entre UF 400 y 700.
- Sin desarrollos a medida caros.

**Requisitos indispensables:**
- Migración asistida y validada por el proveedor, con un periodo de convivencia con el SGQ en modo consulta.
- Exportación completa de los datos en cualquier momento.
- Cumplimiento demostrable de la Ley 21.719.
- Soporte en horario chileno.

**Líneas rojas:**
- Que el proveedor diga "eso lo migran ustedes".
- Contratos de 3 años sin salida.
- Que la empresa no sepa dónde quedan los datos.
- Soporte solo por ticket desde otro país.
- Burlarse del SGQ: Cristián y don Hernán se lo tomarían como algo personal.

## Información privada

- **Cristián no tiene el código fuente actualizado.** Le falta el del módulo de órdenes a subcontratistas, que Mauricio modificó en 2019 antes de irse. Mauricio sigue haciendo arreglos por boleta de honorarios: le cobra unos $350.000 por intervención y factura cerca de $3 millones al año. Nadie lo ha formalizado y Cristián no quiere que se sepa que depende de él.
- **El módulo de garantías calcula mal desde siempre.** Paola sospecha que el caso de Los Algarrobos no es el único y que podría haber otras garantías rechazadas por error.
- **Ignacio ya pidió una cotización.** En septiembre pidió a escondidas una cotización a un proveedor de ERP inmobiliario de Santiago. Le pareció cara (UF 1.100 al año) y rígida, pero la usa para comparar.
- **Los números reales son peores que los declarados.** La reapertura de casos ronda el 30%, aunque nadie la mide formalmente.
- **El conflicto con la constructora es real.** Rodrigo Cortés se opone a que la constructora quede trazada en un sistema con plazos visibles, porque Elqui Norte suele tardar más de 20 días en responder. Esto puede bloquear la decisión en el directorio.
- **Agenda oculta de Paola:** si este año no hay cambio, tiene una oferta de una inmobiliaria de La Serena con presencia nacional y está considerando irse.
- **Riesgo de seguridad:** el servidor tiene la misma contraseña de administrador desde 2017. Cristián lo sabe.
