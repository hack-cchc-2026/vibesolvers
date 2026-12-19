# Reflexión privada de Nexo Hábitat

Escrita por el agente comprador (Sonnet, claude-sonnet-5-5) después de la reunión, con su perfil y la conversación como único contexto. El oferente no la leyó.

# Reflexión privada post-reunión (Catalina Reyes, Nexo Hábitat)

## Mi decisión

**Pedir la propuesta y seguir conversando, sin comprometer nada todavía.** Un piloto acotado en Gran Avenida con Pehuén me interesa porque es donde más duele y donde tenemos más que perder. Pero hoy ATALAYA es un prototipo de hackatón, sin clientes ni pilotos, y las tres cosas que lo harían útil para nosotros no existen: el enlace firmado con aceptar y declinar, el endpoint para Nexo y la separación entre constructoras. Es una conversación que vale la pena, no una solución que podamos adoptar.

El calendario me aprieta. Andrés quiere algo andando antes de junio, cuando entregamos Departamental. El dev senior que conoce el módulo de postventa se va el 31 de enero, y eso me preocupa más de lo que dije en la reunión. La Serie A viene en el segundo semestre de 2027 y con un NPS de 21 necesitamos mostrar que cambiamos algo. Por eso no quiero perder otros seis meses evaluando, pero tampoco puedo apostar a un prototipo sin respaldo.

## Qué me convenció

- **La honestidad.** Dijeron de frente "no tengo la respuesta" o "no existe" en lo de las imágenes del respaldo, la región de los datos, Anthropic, el sellado de la traza y la separación entre constructoras. Eso me da más confianza que una demo bonita. Nos hemos quemado con proveedores que prometían todo.
- **Dónde apuntan.** Entendieron que el problema está después de la primera respuesta, en la coordinación con la constructora, y no insistieron en reemplazar nuestra app.
- **La idea de la traza.** Una línea de tiempo append-only, con quién actuó, qué regla y cuándo, es lo que necesito. También me sirve el desglose por etapa que hoy no tenemos.
- **La propuesta de piloto.** Un solo edificio, una sola constructora y sin voz al inicio es realista y reduce riesgos.
- **La separación entre reglas y IA.** Que la garantía, la urgencia y la asignación las decidan reglas, y que lo que compromete a la empresa lo apruebe una persona, me tranquiliza.

## Mis inquietudes y dudas abiertas

1. **Las fotos ante un tercero.** No sabemos si el respaldo incluye las imágenes o solo referencias, y la traza no es verificable. Esto me importa más de lo que mostré. Estamos preparando una demanda contra Pehuén por los $41 millones y la evidencia está dispersa entre correos, WhatsApp y el backoffice. Si ATALAYA no puede sostener fecha, foto y respuesta de cada derivación, pierde el motivo principal por el que lo miro.
2. **Pehuén.** Estuvo tres semanas sin responder correos. Un enlace por correo es lo más liviano posible, pero nada garantiza que lo abran. La alerta a las 24 horas es solo interna, así que lo que mejora es que dejamos registro de que no respondieron, no que respondan. Eso sirve para la demanda, pero no acorta los 120 días.
3. **Quién está detrás.** Es un equipo de hackatón. No pregunté, y debí hacerlo, quién lo mantiene, qué soporte hay, cuál es la licencia del código público, qué pasa si se disuelven y cómo se cobra. Después de lo que vivimos con el software de 2022 (soporte de semanas, exportaciones inestables), no puedo olvidarlo. Además estamos por quedarnos sin el dev que conoce nuestro módulo, así que no puedo sumar otra dependencia frágil.
4. **Datos y ley.** Todo se procesa fuera de Chile y no hay DPA con ningún proveedor. Tampoco hay política de brechas ni pantalla para derechos del titular. Cada vez que escuchaba esto pensaba en lo que ya tenemos sin ordenar: fotos de interiores y datos de arrendatarios sin clasificar, y los arrendatarios dados de alta directo en la base de datos. No quiero agregar otro actor al problema.
5. **La fecha de la ley.** Nosotros teníamos entendido que la 21.719 entró en vigencia este mes. Ellos dicen que la postergó una ley del 23 de noviembre hasta octubre de 2027. Tengo que confirmarlo con legal esta semana. Si tienen razón, cambia la urgencia del diagnóstico que pidió el family office. No cambia que los datos sin clasificar son un riesgo.
6. **Las reglas de garantía están en el código.** La lógica del art. 18 de la LGUC está en el código, no en configuración. Ante el cliente respondemos nosotros, y una cobertura preliminar mal dada nos compromete. Necesito saber quién revisó esas reglas, probablemente con un abogado nuestro, y cómo las ajustaríamos sin depender de ellos.

## Necesidades que no cubre o que quedaron sin aclarar

- **Arrendatarios con permisos delegados** (el caso del inversionista de 6 unidades): no se habló. Tampoco si ATALAYA sirve para eso o si lo resolvemos en Nexo.
- **Administraciones.** Dijeron que hay una ruta para espacios comunes, pero no cómo se conecta con Edipro, con las planillas de Gran Avenida ni con el caso de la bomba de impulsión de Ramón Cruz. Ahí perdimos credibilidad con un comité.
- **Subcontratistas y maestros.** Mencionaron enlaces firmados, pero no vi cómo encajan con nuestros dos maestros pagados por boleta.
- **Costos y condiciones.** No hablamos de precio por unidad o edificio, de permanencia ni de costo total de propiedad. El directorio lo va a pedir si pasa de 1.000 UF, y el family office es un freno financiero. Mi línea roja es un contrato de tres años.
- **Seguridad.** Nunca hemos tenido pentest y el VC lo exige desde 2027. No supe si ATALAYA ha tenido alguna revisión externa. Dudo que sí.
- **Marca y canal.** Si más adelante se activa la voz, ¿qué número, qué marca y qué aviso de grabación ve el cliente? No quiero que sienta que le pasamos la pelota a otro. Con el piloto sin voz no aplica, pero lo dejo anotado.
- **Aislamiento.** Un ejecutivo ve todos los edificios y todas las constructoras ven todas las solicitudes. Es un bloqueo antes de sumar a Andalué.

## Lo que me pareció confuso o poco creíble

- El estado de lo que ya funciona. "Funciona de punta a punta" con datos ficticios, aceptación simulada del técnico y un panel que mezcla historial de demo no es lo mismo que funcionar con un caso real de Pehuén.
- No hay plazos. Todo lo importante quedó para "la propuesta". Lo entiendo, pero es la parte más débil.
- La recuperación a un punto en el tiempo es manual con soporte. Es poco para algo que quiero usar como respaldo de evidencia.
- Quedó la sensación de que mucho depende de que Tomás encuentre el tiempo y las ganas de integrar. Sé que su equipo ya está estirado.

## Dónde creo que podría fallar en nuestra operación

- **Dos fuentes de verdad.** Si un ticket vive en Nexo y también en ATALAYA y los estados no se devuelven, Matías va a estar copiando a mano y se perderá la trazabilidad.
- **Matías.** Es un solo coordinador con visitas a terreno. Si el sistema le suma pasos, lo va a esquivar y seguirá el WhatsApp.
- **Gran Avenida.** Con la cola que tenemos, cargar tickets viejos puede romper la importación (las unidades deben ser numéricas de 2 a 5 dígitos), y la línea base va a ser ruidosa.
- **Pehuén.** Su nuevo dueño no tiene motivo para colaborar si ya hay un conflicto por los $41 millones. Puede ver la plataforma como una herramienta para armar un caso en su contra.
- **Andalué.** Si el enlace por correo no funciona o exige cuenta, dirán que es otra plataforma más y no la usarán.
- **Inversionistas.** Los que le escriben directo a Catalina o a Matías van a seguir saltándose cualquier sistema si no ven una mejora.

## Qué tendría que cambiar en Nexo para adoptarla

- Que Tomás emita un webhook o un endpoint de lectura desde Nexo. Dice que lo hace en días, pero con la salida del dev senior no estoy tan segura.
- Definir quién es el dueño de ATALAYA internamente, probablemente yo, con Matías como usuario principal.
- Ordenar nuestros propios datos: clasificar fotos, formalizar el acceso de arrendatarios y tener un registro de tratamiento. Eso corre por cuenta nuestra, con o sin ATALAYA.
- Acordar con Pehuén, y eventualmente con Andalué, que el enlace por correo es el canal y que sus respuestas valen como evidencia.
- Pasar por el directorio si el costo anual supera las 1.000 UF.

## Información, controles y garantías que necesitaría para confiar

- Respuesta clara sobre las imágenes en el respaldo, la región de los datos y la política de Anthropic.
- Esquema de la traza, esquema de los CSV y el repositorio, para que Tomás los revise.
- Un DPA firmado, una política de acceso y conservación, un procedimiento ante brechas y el proceso de borrado verificado al terminar el piloto.
- Un mecanismo de verificación de la traza que se pueda mostrar a un tercero.
- Fechas concretas con responsables de cada lado y un tope de dos semanas de trabajo de nuestro equipo.
- Un plan de continuidad y soporte: quién responde, en cuánto tiempo y qué pasa si el equipo se disuelve.
- Línea base antes de empezar: desglose por etapa de los tickets de Gran Avenida, volumen mensual y derivaciones a Pehuén.

## Qué más esperaría que hiciera

- Avisos a la constructora y a la administración por correo o WhatsApp, con recordatorios y escalamiento más allá de una alerta interna.
- Métricas que hoy no tenemos: reaperturas, costo por ticket y tiempo por etapa.
- Integración con Edipro y con planillas para espacios comunes.
- Separación por proyecto y por constructora, con roles finos.
- Más adelante, arrendatarios con permisos delegados.

## Quiénes más deberían participar

- **Andrés** (CEO), que quiere algo antes de junio y necesita entender los riesgos.
- **Matías**, que es quien lo va a usar todos los días y confirma las unidades numéricas.
- **Legal**, para la fecha de la ley, el DPA, el valor probatorio de la traza y la demanda contra Pehuén.
- **Administración y finanzas**, para el seguimiento de la retención de $41 millones.
- **El directorio**, si el costo total pasa de 1.000 UF.
- **De fuera:** el jefe de postventa de Andalué, un contacto en Pehuén y Administraciones Cordillera.

## Qué necesitaría para empezar el lunes

Honestamente, nada de esto se puede empezar el lunes. Lo que sí podemos hacer es lo que depende de nosotros:

1. Confirmar con legal la fecha de la 21.719 y si el registro como evidencia es suficiente para la demanda.
2. Pedirle a Matías el desglose por etapa y el volumen mensual de Gran Avenida, y confirmar si las unidades son numéricas.
3. Juntar las fotos y correos de las derivaciones a Pehuén en un solo lugar.
4. Pasarle a ATALAYA el correo de Tomás con copia a mí.
5. Hablar con Andrés sobre qué esperamos tener andando en junio y cuánto margen tiene.

Con eso, cuando llegue la propuesta, podemos decidir con datos.

## Recomendaciones al equipo de ATALAYA

- **Digan qué funciona hoy y qué es propuesta**, con dos listas separadas y fechas. La mezcla genera desconfianza.
- **Prioricen las tres condiciones de entrada:** el enlace firmado con aceptar y declinar, el endpoint para Nexo y la traza verificable con las imágenes. Sin eso no hay piloto.
- **Entreguen un plan de continuidad y soporte** por escrito, con responsable y tiempos.
- **Preparen el paquete de privacidad** (DPA, retención, brechas, región, borrado) antes de pedirnos datos reales.
- **Expliquen el modelo comercial** de forma simple: por unidad o por edificio, sin permanencia, con salida clara.
- **Cuiden la experiencia de la constructora.** Si no es liviana, Andalué no entra. Lo mismo vale para el equipo de Matías.
- **Diseñen la separación entre constructoras y por proyecto** antes de sumar un segundo edificio.
- **Muestren un caso real, aunque sea anonimizado**, y no solo datos ficticios.

Si en las próximas semanas llegan las respuestas pendientes y una propuesta con fechas, seguimos. Si no, lo dejamos ahí y lo resolvemos con lo que tenemos.

[FIN_REUNION]
