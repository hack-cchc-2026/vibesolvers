# Hallazgos de la investigación comercial simulada de ATALAYA

> **Aviso: esto es una simulación con agentes, no una validación con empresas reales.** Las 16 inmobiliarias, sus personas y sus conversaciones son ficticias: compradores escritos por Sonnet con perfiles inventados y un oferente escrito por Opus que solo conocía el dossier (`oferente/dossier.md`). Sirven para encontrar huecos, objeciones probables y preguntas que el equipo no se había hecho. No dicen si el mercado quiere ATALAYA, cuánto pagaría ni cuánto mejora la postventa. Cómo se hizo y qué límites tiene: [`metodologia.md`](metodologia.md).

## 1. Resumen ejecutivo

- **Lo que compran no es la voz.** Lo que los 16 compradores valoraron fue la solicitud justificada a la constructora, la línea de tiempo que no se edita, el cierre auditado y las reglas escritas. Según los perfiles, en al menos 6 empresas la mayoría de los casos llega por escrito (Lumen 70 % por WhatsApp, Maitén cerca del 80 % entre correo y WhatsApp, Puerto Alegre cerca del 85 % entre correo, formulario y plataformas, Nexo por su app, Renta Viva por app, WhatsApp y correo, y Raulí según su reflexión). En Rauco manda el teléfono, y en Pehuén, Tamarugal, Bahía y el resto la mezcla es pareja o no se cuantifica, aunque casi todas tienen un canal escrito relevante. Hoy **ATALAYA solo crea casos desde el agente de voz** (H-01). Ese es el primer bloqueante.
- **Bloqueantes de un piloto real (P0):** sin Access configurado todo es público y el propio navegador elige el rol (H-54); los casos sin visita («revisión», «no lo cubre», «fuera de plazo») no llegan a ninguna persona, aunque el agente promete que «queda registrado para revisión» (H-53); ingreso manual de casos (H-01); el técnico simulado y el historial ficticio activos fuera del demo (H-03); `/api/incidentes` y las órdenes que exponen datos personales a administración y técnicos (H-04); una declaración de mal uso o un «fuera de plazo» basta para negar la visita, también con hongos, estructura o filtraciones (H-05); sin paquete de datos personales (DPA, subprocesadores, regiones) que un área legal pueda aprobar (H-08); y sin una entidad legal que pueda firmar ese DPA y un contrato (H-55). **Con condición:** unidades con letras, torres y etapas (H-02) es P0 solo en proyectos de casas o con torres; telefonía real (H-06) y el aviso de grabación, la retención y el LLM de respaldo (H-07) son P0 solo en un piloto con voz.
- **Para un piloto serio (P1)** faltan, sobre todo: separación por constructora y proyecto (H-09, P0 con varias constructoras o administraciones), un canal escrito real (H-10), que la constructora reciba avisos y pueda responder sin cuenta (H-11), un cierre con identidad, visita y evidencia (H-13 a H-16), una traza que no descarte registros (H-17), el expediente por caso (H-18), una medición de qué tan bien extrae la IA la partida, el riesgo y el mal uso (H-56), detectar cuando el propio sistema falla (H-57) y saber cuántos casos aguanta el almacenamiento actual (H-46: según una medición hecha para este documento, la clave `reclamos` llegaría a su límite en torno a 1.000 a 1.600 casos, o a unos 100 si el límite es el de 128 KiB que asume el código). La ruta de bienes comunes hoy no llega a nadie (H-19) y solo el gas tiene protocolo de emergencia (H-20).
- **Varios bloqueos no son de código:** entidad legal (H-55), continuidad del proveedor, soporte, licencia y contrato (H-27), precio (H-28), plazos (H-29), diseño del piloto con línea base (H-25) y gestión del cambio (H-26).
- **Son demasiados para dos personas:** 35 de 59 hallazgos son P0 o P1. La sección 4 trae un **corte mínimo por tipo de piloto** y cada hallazgo lleva un esfuerzo estimado (S, M o L). Un piloto interno, sin voz, en departamentos con numeración simple y con una sola constructora sin acceso al sistema necesita 8 hallazgos, no 35.
- **Bien encaminado:** reglas de garantía trazables (declarado, comprobado o inferido), traza append-only, bandeja justificada de la constructora, cierre que reabre si no se resolvió, retenciones por subcontrato, modo observación, una instalación por cliente con cuentas a su nombre (que también es carga para clientes con poca TI, ver H-27) y la honestidad del oferente. Varias de estas piezas no se mostraron (H-50).
- **Advertencia: parte de lo que convenció a los compradores no existe como se les describió.** Lo valoraron en su «Qué me convenció» a partir de lo que dijo el oferente:
  - Integra: el enlace firmado para que el subcontratista cierre sin cuenta. El enlace no permite cerrar (H-15).
  - Puerto Alegre: la «ruta propia para bienes comunes». La ruta no crea tarea ni aviso (H-19).
  - Bahía: el cierre con causa real «y quién lo firmó»; Andes: la traza con «registro de quién y cuándo». Queda el rol o un nombre escrito a mano, no la persona autenticada (H-13).
  - Vértice: la «traza inmutable», que dedujo de «una línea de tiempo que no se edita» (no hay hash ni sello, H-17), y el «gas como emergencia siempre» (solo con olor o fuga, H-20).
  - Andes, Puerto Alegre, Tamarugal y Renta Viva: la alerta a las 24 horas si la constructora no responde (Nexo la comentó con reservas). Va a un correo de demo, queda en la cola manual y la tarea se cierra como «Alerta interna enviada» (H-11).
- **El oferente se equivocó o se quedó corto en puntos que importan** (sección 6): afirmó que el subcontratista cierra con su enlace, que la ruta de bienes comunes llega a la administración, que el agente valida la torre y que los hongos llevan a visita. No es así en el código.

## 2. Cómo leer este documento

- **Prioridad.** P0: bloquea cualquier piloto real con propietarios y datos reales. P1: necesario para un piloto serio que pueda concluir algo. P2: mejora relevante. P3: menor u oportunidad.
- **Frecuencia.** Número de las 16 empresas en cuyas conversaciones o reflexiones aparece el problema, contado una vez por empresa después de agrupar. No mide intensidad: un hallazgo de 1 empresa puede ser P0 si es un riesgo para personas o datos.
- **Orígenes (11 tipos):** `funcionalidad_faltante`, `funcionalidad_a_mejorar`, `limitacion_tecnica_o_integracion`, `mal_comunicado`, `documentacion_deficiente`, `necesidad_operacional_no_considerada`, `experiencia_de_uso`, `oportunidad_otros_actores`, `oportunidad_de_automatizacion`, `dificultad_de_implementacion`, `problema_usuario_o_responsable_mal_definido`.
- **Tipo de acción:** `desarrollar`, `corregir`, `explicar_mejor`, `reorientar`, `no_implementar`.
- **Esfuerzo estimado.** S: hasta 2 días de una persona; M: hasta 2 semanas; L: más de 2 semanas o depende de terceros. Es una estimación gruesa del redactor, sin medir, para ordenar el trabajo; no es un compromiso.
- **Prioridad condicional.** Cuando la prioridad depende del tipo de piloto, el índice lo dice (por ejemplo, «P0 si hay voz»).
- **Rutas.** Las rutas de código son relativas a `ATALAYA/`. Cada «Estado actual» se verificó abriendo el código el 19-12-2026, en el commit `7755805` de `main`; donde se cita una línea, es la de ese commit. Si el código cambió, buscar por el nombre de la función o la constante citada.
- **Nombres cortos de empresas:** Raulí (Grupo Habitacional Raulí), Vértice (Inmobiliaria Vértice Austral), Lumen (Lumen Desarrollos), Bahía (Bahía Tranquila Inmobiliaria), Andes (Andes Corporativo), Tamarugal (Inmobiliaria Tamarugal), Pehuén (Inmobiliaria Pehuén Sur), Integra (Grupo Integra Ciudad), Nexo (Nexo Hábitat), Las Tranqueras (Inmobiliaria Las Tranqueras S.A.), Puerto Alegre (Inmobiliaria Puerto Alegre), Maitén (Inmobiliaria Maitén), Renta Viva, Quebrada Verde (Inmobiliaria Quebrada Verde), Faro Sur (Grupo Faro Sur) y Rauco (Rauco Viviendas). Las citas usan el nombre completo.
- **Citas.** Son textuales. «conversación» es `conversaciones/<id>.md`; «reflexión» es la reflexión privada del comprador en `evaluaciones/<id>.md`, que el oferente nunca vio.
- **Matriz empresa × hallazgo.** El anexo A lista, para cada hallazgo, las empresas que cuenta su frecuencia, para que el conteo se pueda revisar.

### Glosario

- **Access (Cloudflare Access):** el portero que exige iniciar sesión (Google, Microsoft o código por correo) y asigna un rol según el correo (`ACCESO_ROLES`). Sin sus dos variables (`ACCESO_EQUIPO`, `ACCESO_AUD`) la instalación queda en «demo»: todo público (`docs/acceso.md`, `src/transporte/acceso.ts`).
- **Actor:** quién hace una acción para los permisos y la traza: `cliente`, `agente_ia`, `regla`, `ejecutivo`, `jefatura`, `tecnico`, `constructora`, `administracion`, entre otros. Con Access sale del rol del correo; sin Access, del encabezado `x-actor` que manda el navegador.
- **Enlace firmado:** URL con firma HMAC y vencimiento (30 días) que abre un recurso sin cuenta: la orden de una visita, el chat del técnico o el chat del cliente (`src/dominio/enlaces.ts`).
- **Foco:** patrón que detecta casos parecidos agrupados a partir del historial (`src/dominio/patrones.ts`): focos por piso o vertical del edificio, concentración de un rubro en un proyecto, tendencia y unidad repetida. Hoy solo se muestra en el panel, al agente y en la ficha del técnico.
- **Incidente:** caso de edificio que agrupa reclamos con riesgo (fuga de gas o filtración con agua activa en instalaciones compartidas), con protocolo de avisos (`src/dominio/incidentes.ts`, `src/transporte/incidencias.ts`).
- **Modos:** `demo` (datos ficticios, reinicio permitido), `observacion` (una persona aprueba cada salida) y `piloto` (sale solo en los edificios habilitados) (`src/dominio/gobernanza.ts`). El modo inicial es `demo`, y en `demo` se usa el catálogo de demo aunque se haya importado uno real (`src/transporte/catalogo-vivo.ts`).
- **Partida:** la parte de la vivienda a la que corresponde la falla (11 partidas fijas en `src/datos/garantias.ts`). Define el plazo de garantía (3, 5 o 10 años), quién responde y qué señales de mal uso aplican. La propone la IA con el relato.
- **Ruta del filtro:** la decisión que toma `src/dominio/filtro.ts` después de registrar: `emergencia`, `administracion`, `constructora`, `orientacion`, `pedir_datos` o `revision`.
- **Solicitud:** el pedido justificado de visita que va a la constructora (síntoma, antecedentes marcados como declarado, comprobado o inferido, pregunta para terreno), que ella acepta, responde pidiendo antecedentes o declina con motivo (`src/dominio/constructora.ts`).

## 3. Índice

| ID | Título | Origen | Acción | Prioridad | Frecuencia | Estado |
|---|---|---|---|---|---|---|
| H-54 | Sin Access, todo es público y el rol lo elige el propio navegador | limitacion_tecnica_o_integracion | corregir | P0 | 0/16 (contraste con el código) | pendiente |
| H-53 | La revisión humana no existe: los casos sin visita no llegan a nadie | funcionalidad_faltante | desarrollar | P0 | 7/16 | pendiente |
| H-01 | No se puede ingresar un caso sin el agente de voz | funcionalidad_faltante | desarrollar | P0 | 13/16 | pendiente |
| H-02 | Unidades solo numéricas y torre descartada | limitacion_tecnica_o_integracion | corregir | P0 si hay casas o torres | 8/16 | pendiente |
| H-03 | Técnico simulado e historial ficticio activos fuera del demo | limitacion_tecnica_o_integracion | corregir | P0 | 9/16 | pendiente |
| H-04 | `/api/incidentes` y la orden exponen datos personales | limitacion_tecnica_o_integracion | corregir | P0 | 2/16 | pendiente |
| H-05 | Una declaración de mal uso o un «fuera de plazo» niega la visita aunque haya riesgo | funcionalidad_a_mejorar | corregir | P0 | 3/16 | pendiente |
| H-06 | Telefonía real sin conectar ni probar | limitacion_tecnica_o_integracion | desarrollar | P0 si hay voz; si no, no aplica | 13/16 | pendiente |
| H-07 | Sin aviso de grabación, retención ni LLM de respaldo fijados | funcionalidad_faltante | corregir | P0 si hay voz | 12/16 | pendiente |
| H-08 | Falta el paquete de datos personales (DPA, subprocesadores, regiones) | documentacion_deficiente | explicar_mejor | P0 | 16/16 | pendiente |
| H-55 | No hay entidad legal que pueda firmar un DPA ni un contrato | necesidad_operacional_no_considerada | reorientar | P0 | 2/16 explícitas | pendiente |
| H-09 | Sin separación por constructora, proyecto ni edificio | funcionalidad_faltante | desarrollar | P1; P0 con varias constructoras o administraciones | 13/16 | pendiente |
| H-10 | El canal escrito real (WhatsApp) no existe y no crea casos | limitacion_tecnica_o_integracion | desarrollar | P1 | 13/16 | pendiente |
| H-11 | La constructora no recibe avisos ni puede responder sin cuenta | funcionalidad_faltante | desarrollar | P1 | 10/16 | pendiente |
| H-12 | Sin correo saliente y sin destinos reales para técnicos y contratistas | funcionalidad_faltante | desarrollar | P1 | 4/16 | pendiente |
| H-13 | El cierre no registra quién cerró de verdad ni exige visita | funcionalidad_a_mejorar | corregir | P1 | 6/16 | pendiente |
| H-14 | El cierre no exige evidencia ni confirmación del propietario | funcionalidad_faltante | desarrollar | P1 | 9/16 | pendiente |
| H-15 | El contratista externo no puede cerrar con su enlace | experiencia_de_uso | corregir | P1 | 4/16 | pendiente |
| H-16 | Fotos sin metadatos, recomprimidas y mal ligadas a la visita | funcionalidad_a_mejorar | corregir | P1 | 6/16 | pendiente |
| H-17 | Traza sin integridad verificable y registros que se descartan | funcionalidad_a_mejorar | desarrollar | P1 | 10/16 | pendiente |
| H-18 | Falta el expediente consolidado por caso, unidad y proyecto | funcionalidad_faltante | desarrollar | P1 | 6/16 | pendiente |
| H-19 | La ruta de bienes comunes no llega a nadie | funcionalidad_a_mejorar | corregir | P1 | 12/16 | pendiente |
| H-20 | Emergencias fuera de horario: solo el gas tiene protocolo | necesidad_operacional_no_considerada | desarrollar | P1; regla P0 si hay atención fuera de horario | 8/16 | pendiente |
| H-22 | No se pueden ejercer derechos del titular ni borrar datos | funcionalidad_faltante | desarrollar | P1 | 9/16 | pendiente |
| H-23 | El relato parte por la voz y el valor está después | mal_comunicado | reorientar | P1 | 9/16 | pendiente |
| H-24 | La documentación promete más de lo que existe | documentacion_deficiente | corregir | P1 | 3/16 | pendiente |
| H-25 | Diseño del piloto: línea base, criterios y valor medible | dificultad_de_implementacion | explicar_mejor | P1 | 14/16 | pendiente |
| H-26 | Carga para el equipo, adopción y temor a ser fiscalizados | necesidad_operacional_no_considerada | explicar_mejor | P1 | 16/16 | pendiente |
| H-27 | Continuidad del proveedor, soporte, licencia y contrato | necesidad_operacional_no_considerada | reorientar | P1 | 16/16 | pendiente |
| H-28 | El precio del servicio no está definido | mal_comunicado | explicar_mejor | P1 | 13/16 | pendiente |
| H-29 | Sin plazos frente a ventanas rígidas | dificultad_de_implementacion | explicar_mejor | P1 | 8/16 | pendiente |
| H-46 | Escala: las listas completas en una sola clave se llenan con un piloto mediano | limitacion_tecnica_o_integracion | corregir | P1; P0 sobre unos 1.000 casos | 4/16 | pendiente |
| H-56 | No se ha medido qué tan bien extrae la IA la partida, el riesgo y el mal uso | funcionalidad_faltante | desarrollar | P1 | 6/16 | pendiente |
| H-57 | Nadie se entera si el agente, las tools o el Worker fallan | necesidad_operacional_no_considerada | desarrollar | P1 | 4/16 | pendiente |
| H-59 | Sin exportación incremental de casos | limitacion_tecnica_o_integracion | desarrollar | P1 | parte de H-21 | pendiente |
| H-21 | Sin API de ingreso ni webhook de salida para el sistema de registro existente | limitacion_tecnica_o_integracion | desarrollar | P2 | 12/16 (10 sin Andes ni Las Tranqueras) | pendiente |
| H-30 | No se importan casos históricos y la garantía usa la fecha de hoy | funcionalidad_faltante | desarrollar | P2 | 10/16 | pendiente |
| H-31 | Faltan reportes por proyecto para directorio, SERVIU y fondo | funcionalidad_faltante | desarrollar | P2 | 12/16 | pendiente |
| H-32 | Trabajo en terreno sin conexión | limitacion_tecnica_o_integracion | desarrollar | P2 | 9/16 | pendiente |
| H-33 | Sin transferencia en vivo a una persona | experiencia_de_uso | desarrollar | P2 | 3/16 | pendiente |
| H-34 | El agente no consulta reclamos existentes: duplicados y estado | funcionalidad_a_mejorar | desarrollar | P2 | 4/16 | pendiente |
| H-35 | No recibe correos de administradoras y comités | funcionalidad_faltante | desarrollar | P2 | 6/16 | pendiente |
| H-36 | Sin tiempos por etapa ni por constructora o subcontratista | funcionalidad_a_mejorar | desarrollar | P2 | 11/16 | pendiente |
| H-37 | Retenciones con contratos ficticios: no se cargan los reales | funcionalidad_a_mejorar | desarrollar | P2 | 7/16 | pendiente |
| H-38 | Sin lista ni alerta de garantías por vencer | oportunidad_de_automatizacion | desarrollar | P2 | 4/16 | pendiente |
| H-39 | Los focos no alertan al equipo y no sirven para casas ni lotes | funcionalidad_a_mejorar | desarrollar | P2 | 5/16 | pendiente |
| H-40 | No se registra la notificación formal hecha fuera del sistema | funcionalidad_faltante | desarrollar | P2 | 2/16 | pendiente |
| H-41 | Sin estado de causa en disputa ni responsables múltiples | funcionalidad_faltante | desarrollar | P2 | 5/16 | pendiente |
| H-42 | Identidad: SSO no probado, roles en configuración, enlaces reenviables, sin registro de accesos | limitacion_tecnica_o_integracion | desarrollar | P2 | 6/16 | pendiente |
| H-43 | Sin pentest ni certificaciones | dificultad_de_implementacion | reorientar | P2 | 7/16 (5 sin Andes ni Las Tranqueras) | pendiente |
| H-44 | Todo se procesa fuera de Chile | limitacion_tecnica_o_integracion | explicar_mejor | P2 | 14/16 | pendiente |
| H-45 | Registrar todo expone a la propia empresa y a actores con poder | problema_usuario_o_responsable_mal_definido | explicar_mejor | P2 | 15/16 | pendiente |
| H-47 | El agente le cuenta al propietario la discusión con la constructora | funcionalidad_a_mejorar | corregir | P2 | 1/16 | pendiente |
| H-48 | Frases del agente en casos sensibles y manual genérico | funcionalidad_faltante | desarrollar | P2 | 6/16 | pendiente |
| H-49 | Reglas de garantía sin validación legal y con datos frágiles | mal_comunicado | explicar_mejor | P2 | 7/16 | pendiente |
| H-50 | Piezas que existen y no se mostraron | mal_comunicado | explicar_mejor | P2 | 13/16 | pendiente |
| H-58 | Picos de temporada: la cola de aprobación no prioriza por urgencia | necesidad_operacional_no_considerada | desarrollar | P2 | 5/16 | pendiente |
| H-51 | La asignación no se configura por tipo de falla | funcionalidad_a_mejorar | explicar_mejor | P3 | 2/16 | pendiente |
| H-52 | Falta material para dueños no técnicos | experiencia_de_uso | explicar_mejor | P3 | 2/16 | pendiente |

## 4. Mapa de dependencias y corte mínimo

### 4.1 Corte mínimo por tipo de piloto

Con dos personas no se pueden abordar 35 hallazgos P0 y P1 a la vez. Esta tabla dice qué es imprescindible según el piloto. Cada fila suma a la anterior. Lo que no aparece puede esperar al piloto siguiente, aunque sea P1.

| Tipo de piloto | Imprescindible antes de cargar datos reales | Esfuerzo aproximado |
|---|---|---|
| **Interno, sin voz**: solo el equipo de postventa carga casos; departamentos con numeración simple; una sola constructora que no entra al sistema; sin terceros con acceso | H-54, H-55, H-08, H-01, H-03, H-04, H-53, H-05 | 4 S, 4 M |
| **+ voz** (desvío real del número) | H-06, H-07, H-57 y la regla P0 de H-20 (no atender fuera de horario sin avisos con acuse) | +3 S, +1 M |
| **+ casas, blocks, lotes o torres** | H-02 | +1 L |
| **+ constructora o administración con acceso** | H-09, H-12, H-11 | +2 M, +1 L |
| **+ volumen sobre unos 1.000 casos** (o un invierno en una empresa grande) | H-46 | +1 M |

Para que el piloto pueda concluir algo, además: H-25 (plantilla con línea base) y H-56 (medición de la IA), que son baratos.

### 4.2 Grafo

Generado a partir del campo «Dependencias» de cada hallazgo. Las dependencias parciales (solo para una parte del hallazgo) van con línea punteada.

```mermaid
graph LR
  H54[H-54 Access obligatorio] --> H04[H-04 Datos en incidentes y orden]
  H54 --> H09[H-09 Separación]
  H54 --> H13[H-13 Identidad en el cierre]
  H54 --> H22[H-22 Derechos del titular]
  H54 --> H43[H-43 Pentest]
  H55[H-55 Entidad legal] --> H08[H-08 Paquete de datos]
  H07[H-07 Aviso y retención] --> H08
  H07 --> H24[H-24 Documentación]
  H08 --> H22
  H08 --> H44[H-44 Fuera de Chile]
  H53[H-53 Revisión humana] --> H05[H-05 Mal uso y fuera de plazo]
  H01[H-01 Ingreso manual] --> H10[H-10 WhatsApp]
  H01 --> H19[H-19 Bienes comunes]
  H01 --> H21[H-21 API y webhook]
  H01 --> H23[H-23 Relato sin voz]
  H01 --> H30[H-30 Históricos]
  H01 --> H35[H-35 Correo entrante]
  H01 -.-> H25[H-25 Diseño del piloto]
  H02[H-02 Unidades] --> H30
  H02 --> H34[H-34 Duplicados]
  H02 --> H39[H-39 Focos en casas]
  H03[H-03 Restos del demo] --> H25
  H03 --> H31[H-31 Reportes]
  H03 --> H37[H-37 Retenciones]
  H09 --> H11[H-11 Aviso a constructora]
  H09 --> H19
  H09 --> H42[H-42 Identidad y accesos]
  H09 --> H43
  H04 --> H43
  H12[H-12 Correo saliente] --> H11
  H12 --> H20[H-20 Emergencias]
  H12 --> H35
  H12 -.-> H14[H-14 Evidencia en el cierre]
  H10 --> H20
  H10 -.-> H14
  H06[H-06 Telefonía] --> H20
  H06 --> H33[H-33 Transferencia]
  H06 --> H48[H-48 Frases y manual]
  H06 --> H52[H-52 Material para dueños]
  H11 --> H36[H-36 Tiempos]
  H11 --> H40[H-40 Notificación formal]
  H13 -.-> H14
  H13 --> H15[H-15 Cierre del contratista]
  H13 -.-> H17[H-17 Integridad de la traza]
  H13 --> H18[H-18 Expediente]
  H13 --> H36
  H13 --> H37
  H13 --> H40
  H13 --> H41[H-41 Causa en disputa]
  H16[H-16 Fotos] --> H14
  H16 --> H18
  H16 --> H32[H-32 Sin conexión]
  H16 -.-> H46[H-46 Escala]
  H14 --> H18
  H14 --> H37
  H17 --> H18
  H22 --> H27[H-27 Continuidad]
  H24 --> H50[H-50 Piezas no mostradas]
  H25 --> H26[H-26 Adopción]
  H25 --> H45[H-45 Exposición]
  H36 --> H45
  H36 --> H31
  H30 -.-> H38[H-38 Garantías por vencer]
  H54 -.-> H01
  H09 -.-> H04
  H55 -.-> H27
  H12 -.-> H57[H-57 Monitoreo de caídas]
```

Sin dependencias firmes, y por eso buenos candidatos para empezar: H-54, H-55, H-53, H-01, H-02, H-03, H-06, H-07, H-12, H-16, H-28, H-29, H-47, H-49, H-51, H-56, H-57, H-58 y H-59. H-29 (hoja de ruta) no depende de que los desarrollos estén hechos: usa como insumo el esfuerzo estimado de cada uno.

### 4.3 En texto

- **H-54** (Access obligatorio) es previo a todo lo que separa datos o identifica personas: H-04, H-09, H-13, H-22 y H-43.
- **H-55** (entidad legal) y **H-07** (configuración de la voz) son previos a H-08 (paquete de datos). H-08 es previo a H-22 y H-44. H-07 también es previo a H-24.
- **H-53** (cola de revisión) es previo a H-05: mandar a revisión no sirve si la revisión no llega a nadie.
- **H-01** (ingreso manual) habilita H-10, H-19, H-21, H-23, H-30 y H-35, y el conteo por canal de H-25.
- **H-02** (identificador de unidad) es previo a H-30, H-34 y H-39.
- **H-03** (restos del demo) es previo a medir algo (H-25, H-31) y a mover plata con retenciones (H-37).
- **H-09** (separación) es previo a H-11, H-19, H-42 y H-43; **H-12** (correo saliente) es previo a H-11, H-20 y H-35.
- **H-06** (telefonía) es previo a H-20, H-33, H-48 (pruebas de audio) y H-52. **H-10** también es previo a H-20 (salida por SMS o WhatsApp).
- **H-11** es previo a H-36 (tiempos de la constructora) y H-40 (acuse real).
- **H-13** (identidad) es previo a H-15, H-18, H-36, H-37, H-40 y H-41, y a la parte de H-14 (motivo al corregir la causa) y de H-17 (hash y firma) que necesita autor. **H-16** (fotos) es previo a H-14, H-18, H-32 y a la parte de fotos de H-46. Para la confirmación del propietario, H-14 necesita H-10 o H-12.
- **H-14** y **H-17** son previos a H-18 (expediente); H-14 también a que H-37 (retenciones) mueva plata con datos confiables.
- **H-22** es previo a H-27 (salida probada con borrado); **H-24** a H-50; **H-25** a H-26 y H-45; **H-36** a H-31 y H-45.
- **H-30** solo es previo a H-38 para los casos importados; para los casos nuevos, H-38 se puede hacer ya.

## 5. Hallazgos por tema

### 5.1 Definición del problema, entrada de casos e integración

#### H-01 · No se puede ingresar un caso sin el agente de voz

- **Problema:** el único camino para crear un reclamo es la tool de voz `registrar-reclamo`. Lo que llega por WhatsApp personal, correo, carta, sala de ventas, conserjería, administración o el ejecutivo comercial no tiene cómo entrar. En varias empresas eso es la mayoría de los casos (80 % por escrito en Maitén). El panel mostraría una fracción de la realidad y el Excel seguiría vivo.
- **Origen:** funcionalidad_faltante (secundario: necesidad_operacional_no_considerada).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Maitén**, conversación: «Que un ejecutivo pueda cargar a mano un caso que llegó por correo o WhatsApp. Sin eso mi 80% de reclamos no entra.»
  - **Inmobiliaria Pehuén Sur**, conversación: «Si Marcela o yo podemos crear un caso desde cero en la pantalla, ya me ordena el WhatsApp aunque sea con esfuerzo nuestro.»
  - **Rauco Viviendas**, reflexión: «Si los vecinos siguen llamando a Gladys, a la vendedora o al concejal, el panel va a mostrar una parte de la realidad y se la voy a estar mostrando al banco.»
  - **Grupo Habitacional Raulí**, reflexión: «No hay pantalla para que las administrativas de Talca ingresen casos de otros canales, que hoy son la mayoría.»
- **Estado actual en ATALAYA:** `src/dominio/tools.ts` (`TOOLS`) solo expone `/tools/registrar-reclamo` y otras tools del agente, protegidas por `TOOLS_SECRET` en `src/index.ts`. El permiso `registrar_caso` para `ejecutivo` está declarado en `src/dominio/gobernanza.ts:40`, pero ninguna ruta lo usa. El botón «+ Nuevo reclamo» de `src/paginas/agenda.ts:239` no tiene manejador: `src/paginas/agenda-script.ts:507` lo usa solo como ancla de la animación del agente. `src/dominio/mensajeria-entrante.ts` dice que «nunca se crea un reclamo desde aquí». Las acciones de `src/transporte/operacion-rutas.ts` no registran reclamos.
- **Brecha:** no existe un ingreso interno que aplique las mismas reglas (validación, garantía, filtro, derivación) a un caso que no llegó por voz, con canal de origen, fecha real de recepción y autor.
- **Impacto:** sin esto, cualquier piloto convive con el Excel y el WhatsApp, la reincidencia y los indicadores parten mal y el «modo sin voz» que se ofreció a Nexo y Lumen no puede funcionar.
- **Mejora recomendada:** formulario en `/agenda` (y acción `POST /api/agenda` con `exigirPermiso(actor, "registrar_caso")`) que reutilice la lógica de `registrarReclamo` y `aplicarFiltro`. Campos extra: canal de origen, fecha y hora real de recepción declarada (distinta de la de registro), autor autenticado y adjunto opcional. La traza debe registrar que el actor fue un ejecutivo, no el agente. No usar el agente de voz para que el equipo registre casos: verifica que quien habla sea residente.
- **Componentes relacionados:** `src/dominio/tools.ts`, `src/dominio/agenda.ts`, `src/dominio/gobernanza.ts`, `src/transporte/operacion-rutas.ts`, `src/transporte/agenda-do.ts`, `src/paginas/agenda.ts`, `src/paginas/agenda-script.ts`.
- **Prioridad y frecuencia:** P0 · 13/16 (Raulí, Vértice, Pehuén, Integra, Tamarugal, Andes, Maitén, Puerto Alegre, Nexo, Las Tranqueras, Rauco, Quebrada Verde, Faro Sur).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un ejecutivo con Access crea un caso desde `/agenda` y obtiene folio, decisión de garantía y ruta igual que por voz; la traza muestra actor `ejecutivo`, su correo, canal de origen y las dos fechas; un actor sin `registrar_caso` recibe 403; hay pruebas en `test/` que cubren el formulario con las mismas reglas que la tool.
- **Dependencias:** ninguna para construirlo; para que la traza guarde al autor real (y no un rol elegido por el navegador) necesita Access (H-54). Habilita H-10, H-19, H-21, H-23, H-30 y H-35.
- **Estado:** pendiente.

#### H-02 · Unidades solo numéricas y torre descartada

- **Problema:** casas pareadas con letra («Casa 3B»), blocks («Block C depto 32»), pasajes, manzanas («Mz 4 Casa 12»), lotes de un dígito o repetidos entre etapas no pasan la importación o se confunden. La torre se acepta pero se bota: dos departamentos 32 de blocks distintos son la misma unidad, con garantía, entrega y reincidencia mezcladas. Es el formato común en vivienda social y en regiones.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `corregir`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «Si su sistema no acepta eso, no sirve para el 60 % de lo que entregamos, que son casas pareadas y blocks DS 49.»
  - **Rauco Viviendas**, conversación: «Las casas las identificamos por dirección y lote, tipo "Pasaje Los Aromos 345" o "Mz 4 Casa 12", según el loteo.»
  - **Inmobiliaria Pehuén Sur**, conversación: «Las casas las identificamos por número de lote, pero el número se repite entre loteos y etapas»
  - **Inmobiliaria Tamarugal**, reflexión: «Un minero llama en 7x7 y el agente registra mal la unidad (casas con letras o lotes en Calama), y se genera otro caso huérfano.»
- **Estado actual en ATALAYA:** `src/dominio/importacion.ts:33` define `UNIDAD = /^\d{2,5}$/` y la aplica a unidades, contactos, preferencias, mudanzas y conexiones; la columna `torre` no se valida. `src/dominio/catalogo-importado.ts:88` guarda `Number(f.unidad)` por proyecto y descarta la torre. `src/dominio/validacion.ts` y `src/dominio/garantias.ts` comparan solo los dígitos. `src/dominio/patrones.ts:171-175` (`ubicacion`) deduce piso = número/100: devuelve `null` bajo 100 y lee la casa 345 como piso 3. Hay una sola fecha de `recepcion` por proyecto.
- **Brecha:** no hay un identificador de unidad compuesto y textual (sector o torre + unidad alfanumérica) en todo el flujo, ni recepción por etapa.
- **Impacto:** en casas y conjuntos con torres, cualquier piloto produce expedientes cruzados y garantías mal calculadas. No es preferencia de un perfil: Rauco es 100 % casas y Quebrada Verde 85 % según sus perfiles.
- **Mejora recomendada:** pasar la unidad a texto normalizado (`torre|unidad`, mayúsculas, sin espacios dobles) en importación, catálogo, validación, idempotencia, tool del agente (pedir sector o torre cuando el proyecto lo tenga), garantías, incidentes y patrones. Desactivar los focos por piso cuando el proyecto no tiene pisos. Permitir `etapa` con su propia fecha de recepción. No basta con relajar la expresión regular.
- **Componentes relacionados:** `src/dominio/importacion.ts`, `src/dominio/catalogo-importado.ts`, `src/dominio/validacion.ts`, `src/dominio/agenda.ts`, `src/dominio/garantias.ts`, `src/dominio/patrones.ts`, `src/dominio/incidentes.ts`.
- **Prioridad y frecuencia:** P0 para proyectos de casas o con torres · 8/16 (Raulí, Vértice, Pehuén, Tamarugal, Integra, Las Tranqueras, Rauco, Quebrada Verde).
- **Esfuerzo estimado:** L.
- **Criterios de aceptación:** se importan «C-32», «3B», «Mz 4 Casa 12» y «7»; «C-32» y «D-32» son unidades distintas en garantía, reincidencia e incidentes; un proyecto sin pisos no genera focos por piso; dos etapas con recepciones distintas calculan plazos distintos; pruebas nuevas en `test/` lo cubren.
- **Dependencias:** ninguna. Es previo a H-30, H-34 y H-39.
- **Estado:** pendiente.

#### H-21 · Sin API de ingreso ni webhook de salida para el sistema de registro existente

- **Problema:** las empresas medianas y grandes ya tienen un sistema de registro (Salesforce en Lumen, Planok en Integra, Planon en Andes, Zendesk en Renta Viva y Puerto Alegre, app propia en Nexo, plataformas de administración en Puerto Alegre). ATALAYA solo importa catálogos por CSV y exporta un CSV: habría dos fuentes de verdad y doble digitación, que es lo que hizo fracasar herramientas anteriores en sus relatos.
- **Origen:** limitacion_tecnica_o_integracion (secundario: dificultad_de_implementacion).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Andes Corporativo**, reflexión: «Dos fuentes de verdad es lo peor que me puede pasar.»
  - **Grupo Integra Ciudad**, conversación: «Si hay que traspasar a mano a Planok, estamos agregando pega.»
  - **Nexo Hábitat**, conversación: «sin API para integración ni service tokens, no tengo cómo conectarlos de forma seria.»
  - **Renta Viva**, conversación: «Pasar por un canal paralelo no me sirve.»
- **Estado actual en ATALAYA:** `TIPOS_IMPORTACION` (`src/dominio/importacion.ts:12-23`) tiene 10 catálogos y ningún caso. Salidas: `GET /api/reporte.csv` (`reporteCsv`, `src/dominio/documentos.ts:340`), traza JSON y respaldo JSON (`src/transporte/mantenimiento.ts`). `docs/acceso.md` («Qué falta») reconoce que no hay service tokens. `docs/producto.md` marca la sincronización con el ERP como pendiente. Existen patrones reutilizables: secreto compartido en `/tools/*` (`src/index.ts`) y webhooks firmados (`src/dominio/postllamada.ts`, `src/transporte/twilio.ts`).
- **Brecha:** no hay endpoint de ingreso de casos con token ni webhook de salida de estados. La exportación incremental, que es la parte barata, se separó en H-59.
- **Impacto:** bloquea pasar de observación a operación en Nexo, Puerto Alegre, Integra, Lumen y Renta Viva. Para un primer piloto basta la exportación incremental (H-59) y la carga manual (H-01).
- **Mejora recomendada:** un solo patrón genérico, no un conector por cliente: (1) `POST /api/casos` con token de servicio y la misma lógica de H-01; (2) webhook de salida firmado con los cambios de estado. Construirlo solo cuando un piloto concreto lo exija (hoy el candidato es Nexo, que ofreció emitir el webhook desde su lado). Un solo adaptador piloto si un cliente lo justifica (el de más valor parece Zendesk o la app de Nexo). **No** construir la integración bidireccional con SAP o Planon (sección 7). Averiguar qué exponen ComunidadFeliz y Edifito antes de prometer nada.
- **Componentes relacionados:** `src/index.ts`, `src/transporte/acceso.ts`, `src/dominio/tools.ts`, `src/dominio/importacion.ts`.
- **Prioridad y frecuencia:** P2 hasta que un piloto concreto lo exija · 12/16 (Lumen, Vértice, Raulí, Andes, Integra, Tamarugal, Nexo, Puerto Alegre, Las Tranqueras, Renta Viva, Faro Sur, Quebrada Verde). Sin Andes ni Las Tranqueras, que la sección 7 recomienda no perseguir, son 10/16.
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un sistema externo crea un caso con token y recibe folio; un token revocado da 401; cada cambio de estado dispara un webhook firmado que se puede verificar con un secreto documentado; todo queda en la traza con el actor «integración».
- **Dependencias:** H-01.
- **Estado:** pendiente.

#### H-59 · Sin exportación incremental de casos

- **Problema:** separado de H-21. Mientras no haya API, la forma realista de no tener dos fuentes de verdad es que el sistema del cliente (Planok, Zendesk, Salesforce, BigQuery, Excel) reciba periódicamente lo nuevo y lo cambiado. Hoy solo existe un CSV completo sin fecha de cierre y un respaldo JSON de todo el almacenamiento, solo para jefatura.
- **Origen:** limitacion_tecnica_o_integracion (secundario: oportunidad_de_automatizacion).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Renta Viva**, conversación: «Pasar por un canal paralelo no me sirve.»
  - **Grupo Integra Ciudad**, conversación: «Si hay que traspasar a mano a Planok, estamos agregando pega.»
  - **Andes Corporativo**, reflexión: «Dos fuentes de verdad es lo peor que me puede pasar.»
- **Estado actual en ATALAYA:** `GET /api/reporte.csv` (`reporteCsv`, `src/dominio/documentos.ts:340`) exporta todos los reclamos, con proyecto y sin fecha de cierre; `/api/respaldo` (`src/transporte/mantenimiento.ts`) vuelca todas las claves; `/api/traza?descargar` da la traza por caso.
- **Brecha:** no hay exportación de casos con formato estable y filtro «cambiados desde».
- **Impacto:** sin esto, el piloto obliga a doble digitación en las empresas que ya tienen sistema de registro.
- **Mejora recomendada:** `GET /api/casos.csv?desde=<fecha>` y `.json` con un formato documentado y versionado (folio, proyecto, unidad, canal, fechas de ingreso, de visita y de cierre, estado, partida, ruta, responsable), solo para jefatura y ejecutivo. Es la primera parte de H-21 y no necesita H-01.
- **Componentes relacionados:** `src/dominio/documentos.ts`, `src/transporte/operacion-rutas.ts`, `src/dominio/acceso.ts`.
- **Prioridad y frecuencia:** P1 · comparte la evidencia de H-21 (12/16, 10 sin Andes ni Las Tranqueras); ningún comprador la pidió con este nombre.
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** con `desde` igual a ayer, la exportación devuelve solo los casos creados o cambiados desde entonces; el formato está descrito en `docs/` con su versión; un actor sin permiso recibe 403; la descarga queda en la traza.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-30 · No se importan casos históricos y la garantía usa la fecha de hoy

- **Problema:** el historial vive en Excel, Access o Zendesk. Sin cargarlo, la reincidencia y los focos parten de cero y no se pueden registrar re-visitas de lo que sigue abierto. Además, un reclamo antiguo cargado hoy aparecería vencido aunque se haya reclamado dentro de plazo.
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Rauco Viviendas**, conversación: «si arrancamos con un loteo, ¿se pueden cargar también los reclamos antiguos que tenemos en papel y Excel? Quiero ver cuántos quedaron abiertos, no solo los nuevos.»
  - **Inmobiliaria Quebrada Verde**, conversación: «Ignacio: la migración del historial completo, con fotos, es una condición para nosotros.»
  - **Bahía Tranquila Inmobiliaria**, reflexión: «Si migro un Excel con "cerrados" que no lo están, el sistema parte contaminado.»
  - **Rauco Viviendas**, conversación: «Que el sistema muestre la fecha en que el vecino reclamó es clave para mí.»
- **Estado actual en ATALAYA:** `TIPOS_IMPORTACION` no incluye casos (`src/dominio/importacion.ts:12-23`). El historial del panel es ficticio (`src/datos/historial.ts`). `src/dominio/garantias.ts:380` usa `fecha = hoy(ahora)` y `vigente = fecha <= vence` (línea 401): no acepta una fecha de reclamo externa.
- **Brecha:** no hay importación de casos ni fecha de referencia configurable para la garantía.
- **Impacto:** sin memoria, los patrones no sirven en los primeros meses. No bloquea un piloto en un proyecto nuevo.
- **Mejora recomendada:** tipo de CSV `casos` (proyecto, unidad, fecha de reclamo, descripción, partida, estado, origen) marcado como «importado, no verificado», que alimente reincidencia y focos pero no los indicadores de operación ni la evidencia. La garantía se evalúa a la fecha de reclamo declarada y lo muestra; qué fecha manda lo decide el abogado del cliente. Decir con claridad que importar no crea evidencia retroactiva. Migrar bases Access con carpetas de fotos es consultoría, no producto: acotarlo por escrito.
- **Componentes relacionados:** `src/dominio/importacion.ts`, `src/dominio/garantias.ts`, `src/dominio/patrones.ts`, `src/dominio/indicadores.ts`, `src/datos/historial.ts`.
- **Prioridad y frecuencia:** P2 · 10/16 (Raulí, Bahía, Tamarugal, Pehuén, Maitén, Nexo, Las Tranqueras, Quebrada Verde, Rauco, Renta Viva).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** se importa un CSV de casos con errores fila por fila; los casos importados aparecen en el historial por unidad y en la reincidencia con la marca «importado»; no entran al numerador de los indicadores de operación; un caso reclamado dentro de plazo y cargado después del vencimiento figura como vigente a la fecha del reclamo.
- **Dependencias:** H-01, H-02.
- **Estado:** pendiente.

### 5.2 Canales y telefonía

#### H-06 · Telefonía real sin conectar ni probar

- **Problema:** la propuesta es «atiende por voz», pero no hay ningún número real conectado, el desvío «si no contesta» y la troncal SIP están solo documentados, y la llamada al técnico suena en una página web. Los clientes mayores y los de subsidio no entran a una página.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Quebrada Verde**, reflexión: «Tres caminos para conectar la telefonía, ninguno probado. Para mí, hoy "voz" es una demo de navegador.»
  - **Inmobiliaria Vértice Austral**, reflexión: «Mis clientes mayores y los de subsidio no van a entrar a una página web.»
  - **Inmobiliaria Tamarugal**, reflexión: «El dolor de los 7x7 es el argumento central, y es justo lo que no está probado.»
  - **Rauco Viviendas**, reflexión: «Ver el sistema funcionando con una llamada real a un número normal, no desde un navegador.»
- **Estado actual en ATALAYA:** `docs/producto.md` (sección 5 y tabla de estado) describe el desvío `**61*`/`**21*`, un número de Twilio importado en ElevenLabs o una troncal SIP, y marca el número real como «Requiere configuración» y la llamada saliente al técnico como «Simulado». `src/transporte/twilio.ts` solo implementa SMS y WhatsApp. La llamada al técnico suena en `/tecnico` (`src/dominio/consultas.ts`). En `src/dominio/requisitos.ts` el requisito `telefonia` queda bloqueado.
- **Brecha:** nunca se hizo una llamada de punta a punta a un número propio, ni se probó el desvío, ni existe la llamada saliente real al técnico.
- **Impacto:** sin esto no hay piloto de voz, y todo lo demás se percibe como demo.
- **Mejora recomendada:** antes de la próxima reunión, una prueba real grabada: desvío «si no contesta» desde una línea del equipo hacia el número de ElevenLabs, con reclamo creado y respaldo si el agente falla. Luego la llamada saliente al técnico por la API de ElevenLabs con el número de Twilio. En Tamarugal, no depender del desvío del call center que se reemplaza: proponer un número propio. Probar con voces mayores, ruido y mala señal (ver H-48).
- **Componentes relacionados:** `scripts/crear-agente.mjs`, `src/transporte/twilio.ts`, `src/dominio/consultas.ts`, `src/dominio/requisitos.ts`, `docs/producto.md`, `docs/integracion-real.md`.
- **Prioridad y frecuencia:** P0 para un piloto con voz · 13/16 (Raulí, Vértice, Bahía, Lumen, Tamarugal, Pehuén, Integra, Puerto Alegre, Las Tranqueras, Rauco, Quebrada Verde, Faro Sur, Renta Viva).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** hay una grabación y una traza de una llamada real desviada que crea un reclamo; el requisito `telefonia` queda verificado en `/activacion`; una caída simulada del agente devuelve la llamada a una persona o a un mensaje grabado; la llamada al técnico suena en un celular real.
- **Dependencias:** ninguna. Es previo a H-20 y H-33.
- **Estado:** pendiente.

#### H-10 · El canal escrito real (WhatsApp) no existe y no crea casos

- **Problema:** buena parte de los casos entra por WhatsApp (70 % en Lumen, 40 % en Renta Viva, el personal del supervisor en Tamarugal y Pehuén). ATALAYA tiene un chat web con aspecto de WhatsApp y un adaptador de Twilio nunca probado con una cuenta real. Aun encendido, un WhatsApp entrante no abre un reclamo y sus fotos no se descargan.
- **Origen:** limitacion_tecnica_o_integracion (secundario: necesidad_operacional_no_considerada).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «pongan clara la condición: sin WhatsApp, o sin una alternativa creíble para el residente que escribe, yo no puedo defender que el piloto represente a mis vecinos.»
  - **Lumen Desarrollos**, reflexión: «el WhatsApp está construido pero apagado y nunca probado. Es el 70 % de mis casos.»
  - **Inmobiliaria Pehuén Sur**, conversación: «Te soy franco: mi dolor grande es el WhatsApp, y si el piloto solo toma las llamadas que hoy no se contestan, no me saca el celular de encima.»
  - **Grupo Integra Ciudad**, reflexión: «No me sirve un chat "con aspecto" de WhatsApp.»
- **Estado actual en ATALAYA:** `src/dominio/mensajeria-entrante.ts` mete el mensaje en el chat del reclamo si el teléfono calza; si no, deja una tarea; nunca crea un reclamo, y los adjuntos «no se descargan» (líneas 22 y 56-60). `src/dominio/asistente-chat.ts` responde por reglas y no registra. `docs/producto.md` dice que Twilio se probó solo simulado y que responder desde `/chat` por SMS o WhatsApp todavía no sale. Requiere un número de empresa verificado en Meta.
- **Brecha:** no hay entrada escrita que abra un caso, ni respuesta saliente por WhatsApp, ni descarga de fotos.
- **Impacto:** un piloto solo de voz en una empresa que escribe puede concluir por error que «no sirve».
- **Mejora recomendada:** después de H-01: (1) número de empresa con la API y prueba real; (2) un WhatsApp sin caso crea un **borrador** que un ejecutivo valida con el formulario de H-01 (en Lumen no puede contestar un bot); (3) descarga de fotos a R2; (4) respuesta desde `/chat`. Decir con franqueza que ninguna integración lee el WhatsApp personal de un supervisor: lo que siga entrando por ahí se carga a mano. Alternativa de bajo costo para Raulí: enlace o QR al chat web con un formulario de alta.
- **Componentes relacionados:** `src/dominio/mensajeria-entrante.ts`, `src/transporte/twilio.ts`, `src/dominio/asistente-chat.ts`, `src/transporte/chat-rutas.ts`, `docs/mensajeria.md`.
- **Prioridad y frecuencia:** P1 · 13/16 (Raulí, Lumen, Vértice, Bahía, Pehuén, Tamarugal, Integra, Puerto Alegre, Las Tranqueras, Renta Viva, Quebrada Verde, Rauco, Faro Sur).
- **Esfuerzo estimado:** L (depende de la verificación de Meta).
- **Criterios de aceptación:** un WhatsApp real desde un número sin caso genera un borrador visible en `/agenda`; al validarlo nace un reclamo con canal «whatsapp»; una foto enviada por WhatsApp queda guardada y ligada al caso; una respuesta escrita en `/chat` llega al teléfono; prueba contra una cuenta real documentada.
- **Dependencias:** H-01.
- **Estado:** pendiente.

#### H-12 · Sin correo saliente y sin destinos reales para técnicos y contratistas

- **Problema:** los contratistas y técnicos no van a revisar una bandeja web: esperan avisos. Hoy el correo no tiene proveedor, y con datos importados el técnico no tiene teléfono ni correo al que avisar. Tampoco existe el rol de quien reparte el trabajo en el contratista (don Hernán en Bahía).
- **Origen:** funcionalidad_faltante (secundario: necesidad_operacional_no_considerada).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, conversación: «Si tiene que entrar a mirar una bandeja, no lo va a hacer, ya conozco a mi gente.»
  - **Bahía Tranquila Inmobiliaria**, conversación: «Yo lo vería funcionando solo si don Hernán sigue como filtro, y que todo le llegue por WhatsApp, no por una bandeja que tenga que ir a mirar.»
  - **Lumen Desarrollos**, reflexión: «no hay correo saliente, así que Ébano tiene que entrar a mirar»
- **Estado actual en ATALAYA:** `src/dominio/mensajeria.ts:56` deja el correo «para gestión manual» por falta de proveedor. El destino de los avisos al técnico sale de `CORREOS_DEMO` (`src/datos/demo.ts`, usado en `src/transporte/agenda-do.ts`). El esquema `equipo` de `src/dominio/importacion.ts` no tiene columna de teléfono ni de correo. La visita se asigna al `tecnico_id` de la partida.
- **Brecha:** sin proveedor de correo y sin datos de contacto en el equipo importado, ningún aviso llega a nadie real.
- **Impacto:** el portal anterior de Lumen murió por esto; para Bahía es condición de entrada.
- **Mejora recomendada:** proveedor de correo (Cloudflare Email Service o el SMTP del cliente) por la salida controlada; columnas `telefono` y `correo` en `equipo`; preferencia de canal por persona. Para el contratista que reparte trabajo, permitir que un subcontrato tenga un «despachador» que recibe todas las órdenes y reasigna. Esto último es más trabajo: hacerlo solo si el piloto lo necesita.
- **Componentes relacionados:** `src/dominio/mensajeria.ts`, `src/dominio/salida.ts`, `src/dominio/importacion.ts`, `src/transporte/agenda-do.ts`, `src/datos/demo.ts`.
- **Prioridad y frecuencia:** P1 · 4/16 (Bahía, Lumen, Vértice, Andes); además es requisito de H-11, que suma otras 10.
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** con datos importados, una visita agendada envía un correo real con la orden y el `.ics` al correo del técnico; el envío queda en la bandeja con estado del proveedor; una persona sin correo genera una tarea, no un fallo silencioso.
- **Dependencias:** ninguna. Es previo a H-11, H-20 y H-35.
- **Estado:** pendiente.

#### H-33 · Sin transferencia en vivo a una persona

- **Problema:** pedir una persona deja una devolución de llamada, no una transferencia. Para una persona mayor o un dueño paternalista, «la van a llamar» vale menos que hablar con alguien.
- **Origen:** experiencia_de_uso (secundario: necesidad_operacional_no_considerada).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Rauco Viviendas**, conversación: «si la señora Ester se encuentra con una máquina, tiene que poder pedir una persona sin vueltas.»
  - **Rauco Viviendas**, reflexión: «Para una señora de 81 años, "la van a llamar" es más débil que "hablé con una persona".»
  - **Inmobiliaria Pehuén Sur**, conversación: «¿Qué pasa si se cae internet o el sistema? ¿La llamada se pierde o igual queda alguien que conteste?»
- **Estado actual en ATALAYA:** `agent/prompt.md` deriva con `solicitar-contacto` y deja una devolución de llamada; `scripts/crear-agente.mjs` solo define la tool de sistema `end_call`, sin transferencia. El respaldo ante caídas depende del desvío y de la *fallback URL* descritos en `docs/robustez.md` y `docs/producto.md`, sin probar.
- **Brecha:** no hay transferencia en horario hábil ni respuesta simple a «¿qué pasa si se cae?».
- **Impacto:** en empresas chicas y con adultos mayores es condición de adopción.
- **Mejora recomendada:** configurar la transferencia de ElevenLabs a un número de turno en horario hábil, como regla versionada. Explicar en simple que el desvío «si no contesta» deja sonando la oficina como siempre si el agente falla.
- **Componentes relacionados:** `scripts/crear-agente.mjs`, `agent/prompt.md`, `docs/robustez.md`.
- **Prioridad y frecuencia:** P2 · 3/16 (Pehuén, Rauco, Quebrada Verde).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** en horario hábil, decir «quiero hablar con una persona» transfiere a un número configurado y queda en la traza; fuera de horario se registra la devolución de llamada; hay prueba real con teléfono.
- **Dependencias:** H-06.
- **Estado:** pendiente.

#### H-34 · El agente no consulta reclamos existentes: duplicados y estado

- **Problema:** si el mismo propietario vuelve a llamar por lo mismo, se crea otro reclamo; tampoco puede saber en qué va su caso sin llamar. Es el dolor central de Tamarugal (61 tickets por 22 departamentos) y de los propietarios de Bahía que viven en Santiago.
- **Origen:** funcionalidad_a_mejorar.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Tamarugal**, conversación: «Donde más se traba es que el mismo reclamo queda registrado dos o tres veces y cada supervisor lo cruza a mano con un Excel.»
  - **Bahía Tranquila Inmobiliaria**, conversación: «¿El propietario puede ver en qué va su caso sin llamar?»
  - **Inmobiliaria Puerto Alegre**, conversación: «¿Y cómo evita que el mismo caso quede registrado 14 veces?»
- **Estado actual en ATALAYA:** la idempotencia de `src/dominio/agenda.ts` solo vale dentro de la misma conversación. `src/dominio/incidentes.ts` vincula solo filtraciones con agua activa que comparten instalación. `TOOLS` (`src/dominio/tools.ts`) no tiene una tool de consulta. El chat del cliente existe con enlace firmado (`src/dominio/enlaces.ts`), pero el SMS no lleva ese enlace (`docs/acceso.md`, «Qué falta»).
- **Brecha:** no hay búsqueda de reclamos abiertos de la misma unidad ni enlace al estado en los avisos.
- **Impacto:** duplicados que ensucian indicadores y llamadas de «¿qué pasó con lo mío?».
- **Mejora recomendada:** tool `consultar-reclamo` por unidad y teléfono que devuelva casos abiertos y ofrezca sumarse al existente; incluir el enlace firmado del chat en el aviso al cliente. El oferente lo presentó como resuelto: no lo está.
- **Componentes relacionados:** `src/dominio/tools.ts`, `src/dominio/agenda.ts`, `src/dominio/chat-avisos.ts`, `src/dominio/mensajeria.ts`, `agent/prompt.md`.
- **Prioridad y frecuencia:** P2 · 4/16 (Bahía, Tamarugal, Integra, Puerto Alegre).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** una segunda llamada por la misma unidad y categoría ofrece sumarse al caso abierto y no crea otro; el agente informa el estado sin prometer plazos; el SMS de agendamiento incluye el enlace al chat del caso.
- **Dependencias:** H-02.
- **Estado:** pendiente.

#### H-35 · No recibe correos de administradoras y comités

- **Problema:** dos de los incidentes más caros de los perfiles (el calefont de Pehuén y Altos del Maipo en Integra) fueron correos que nadie ingresó. ATALAYA no recibe correo.
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Pehuén Sur**, conversación: «¿El sistema puede recibir esos correos o hay que copiarlos a mano?»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Es justo lo que casi nos lleva a demanda con el calefont, y la respuesta automática del Gmail no basta. Si nadie lo revisa, igual se pierde.»
  - **Grupo Integra Ciudad**, reflexión: «Lo de Altos del Maipo (11 correos sin ingresar) sigue sin resolverse del todo.»
  - **Grupo Habitacional Raulí**, reflexión: «El correo de la administradora no entra solo.»
- **Estado actual en ATALAYA:** no hay correo entrante; `docs/producto.md` (sección 5) dice que no hay proveedor de correo conectado.
- **Brecha:** un correo no queda como tarea con responsable y vencimiento.
- **Impacto:** se repite el caso más caro de dos perfiles.
- **Mejora recomendada:** Cloudflare Email Routing hacia el Worker: cada correo a `postventa` queda como tarea con responsable, vencimiento y el `.eml` adjunto; el ejecutivo lo convierte en caso con H-01. Sin crear reclamos automáticos y sin clasificación con IA por ahora.
- **Componentes relacionados:** `src/index.ts`, `src/dominio/tareas.ts`, `docs/producto.md`.
- **Prioridad y frecuencia:** P2 · 6/16 (Pehuén, Integra, Puerto Alegre, Maitén, Raulí, Las Tranqueras).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un correo real a la dirección configurada aparece como tarea en `/agenda` con vencimiento; una tarea vencida genera alerta; el ejecutivo crea un caso desde la tarea y el `.eml` queda adjunto con su hash.
- **Dependencias:** H-01, H-12.
- **Estado:** pendiente.

### 5.3 Evidencia y cierre

#### H-13 · El cierre no registra quién cerró de verdad ni exige visita

- **Problema:** el cierre mueve el panel y las retenciones, pero su «quién» es un nombre escrito a mano, se puede cerrar sin visita y el permiso `cerrar_visita` no se aplica. En toda la traza, además, queda el rol y no la persona. Con conflictos de interés (constructora relacionada que cierra sin visitar, técnicos que cierran sin resolver), eso le quita valor a la traza.
- **Origen:** funcionalidad_a_mejorar.
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Vértice Austral**, conversación: «Si la visita la hace alguien de la constructora, la "causa" quedaría marcada según quien tiene el conflicto de interés.»
  - **Grupo Habitacional Raulí**, reflexión: «mi número de órdenes cerradas está inflado, porque algunos cierran sin resolver para cumplir la meta y yo lo he tolerado»
  - **Bahía Tranquila Inmobiliaria**, conversación: «¿Queda foto del antes y del después, con fecha y quién la subió?»
- **Estado actual en ATALAYA:** `src/dominio/cierre.ts` (`armarCierre`) exige `por_nombre` (texto libre) y acepta `visita = null`. `src/transporte/agenda-do.ts:345` (`cerrarVisita`) no llama a `exigirPermiso`, aunque `cerrar_visita` existe (`src/dominio/gobernanza.ts:62`). Además, en la línea 350 toma la **primera** visita del reclamo (`visitas.find(...)`), no la última, así que con una re-visita el cierre queda ligado a la visita equivocada; y no compara al técnico de la visita con quien cierra: cualquier técnico puede cerrar cualquier visita. `src/transporte/acceso.ts:283-284` pone solo `x-actor` (el rol); el correo verificado no llega al Durable Object, así que solicitudes, cambios de gobernanza y respaldos quedan con el rol.
- **Brecha:** la identidad autenticada no viaja a las acciones humanas, y el cierre no se liga a la visita correcta ni a su técnico.
- **Impacto:** la promesa «quién, cuándo y qué corrigió» no se sostiene en una disputa, y una causa escrita a mano mueve plata (H-37).
- **Mejora recomendada:** propagar el correo de Access (o el recurso del enlace firmado) junto con el rol a cada acción humana; aplicar `cerrar_visita`; exigir una visita existente salvo que un ejecutivo marque «cierre sin visita» con motivo; elegir explícitamente la visita que se cierra (por defecto, la última abierta) y exigir que quien cierra sea el técnico asignado o un ejecutivo. Declarar que el correo del trabajador es un dato personal que queda en la traza.
- **Componentes relacionados:** `src/transporte/acceso.ts`, `src/transporte/agenda-do.ts`, `src/dominio/cierre.ts`, `src/dominio/gobernanza.ts`, `src/dominio/constructora.ts`, `src/dominio/trazador.ts`.
- **Prioridad y frecuencia:** P1 · 6/16 (Vértice, Raulí, Bahía, Andes, Nexo, Puerto Alegre).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** con Access, el cierre y la respuesta de la constructora guardan el correo de quien actuó y no aceptan un nombre distinto; un actor sin `cerrar_visita` recibe 403; un cierre sin visita exige motivo y queda marcado; con dos visitas del mismo reclamo, el cierre queda ligado a la última abierta (o a la elegida); un técnico distinto del asignado recibe 403 al cerrar esa visita.
- **Dependencias:** H-54 (sin Access no hay identidad que propagar). Es previo a H-15, H-18, H-36, H-37, H-40 y H-41, y a parte de H-14 y H-17.
- **Estado:** pendiente.

#### H-14 · El cierre no exige evidencia ni confirmación del propietario

- **Problema:** «reparado» cuenta aunque no haya foto ni conformidad del propietario. Varias empresas sospechan que su constructora o contratista cierra sin reparar (23 % de reaperturas en Las Tranqueras, Termovent en Integra, Costa Sur en Bahía) o que su inspector cierra casos dudosos como «mal uso».
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, conversación: «si el técnico puede cerrar sin fotos, para mí el sistema no sirve.»
  - **Grupo Integra Ciudad**, conversación: «Si la foto no es obligatoria, el enlace firmado no me resuelve nada.»
  - **Inmobiliaria Maitén**, reflexión: «cuando el técnico corrija la causa a "mal uso" o "falta de mantención", con foto. Es lo que más valor me daría.»
  - **Grupo Integra Ciudad**, reflexión: «¿El caso queda abierto para siempre?»
- **Estado actual en ATALAYA:** `armarCierre` (`src/dominio/cierre.ts`) pide `por_nombre` y `resuelto`; `causa`, `categoria`, `partida` y `comentario` son opcionales; no hay fotos. Si no quedó resuelto, reabre. La única opinión del propietario es la nota de la llamada (`src/dominio/encuesta.ts`), no posterior a la visita.
- **Brecha:** no hay foto obligatoria, ni motivo obligatorio al corregir la causa, ni confirmación posterior del propietario.
- **Impacto:** el cierre auditado, que los compradores valoraron, sigue dependiendo de la palabra de quien cerró.
- **Mejora recomendada:** foto obligatoria ligada a la visita (antes y después cuando aplique); motivo y foto obligatorios al cambiar la causa a «mal uso» o «mantención», con validación de postventa en esas causas; mensaje al propietario 7 días corridos después del cierre (valor por defecto, configurable como regla versionada), con conformidad tácita si no responde en otros 7 días, salvo que el cliente defina otra cosa, para que ningún caso quede abierto para siempre. Explicar que mide criterio, no productividad (H-26).
- **Componentes relacionados:** `src/dominio/cierre.ts`, `src/paginas/cierre.ts`, `src/paginas/cierre-script.ts`, `src/dominio/encuesta.ts`, `src/dominio/salida.ts`.
- **Prioridad y frecuencia:** P1 · 9/16 (Bahía, Raulí, Vértice, Integra, Pehuén, Tamarugal, Las Tranqueras, Maitén, Puerto Alegre).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** `/api/cierre` rechaza un cierre sin foto cuando la regla lo exige; corregir a «mal uso» sin motivo ni foto da error; el propietario recibe la consulta de conformidad 7 días después del cierre y su respuesta (o el silencio pasados otros 7 días) queda en la traza; los plazos y la exigencia de foto son reglas versionadas en `/gobernanza`.
- **Dependencias:** H-16 para la foto ligada a la visita; H-13 solo para que el motivo de la corrección quede con su autor autenticado; para la consulta al propietario, H-10 o H-12. La foto obligatoria no requiere H-13.
- **Estado:** pendiente.

#### H-15 · El contratista externo no puede cerrar con su enlace

- **Problema:** el oferente dijo que el subcontratista recibe un enlace y cierra. En el código, el enlace firmado solo abre su orden y su chat; `/cierre` exige una cuenta de Access con rol técnico, rol que además ve los cierres e incidentes de todos los casos. Nada se probó en el celular real del contratista.
- **Origen:** experiencia_de_uso (secundario: limitacion_tecnica_o_integracion).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, conversación: «Y si no se ve bien en el celular, ni lo intenta. Eso para mí es requisito, no un detalle.»
  - **Bahía Tranquila Inmobiliaria**, conversación: «Si esa prueba sale mal, prefiero saberlo en enero y no en marzo.»
  - **Lumen Desarrollos**, conversación: «qué ve exactamente la constructora o un maestro en su celular»
  - **Grupo Habitacional Raulí**, reflexión: «Derivación y cobro a subcontratistas con evidencia (fotos, hora, georreferencia, firma).»
- **Estado actual en ATALAYA:** `src/dominio/enlaces.ts:21-33` (`recursoDe`) firma solo `/orden/VIS-…`, `/chat/tecnico` y `/chat/cliente`. `/cierre` y `/api/cierre` están solo en el rol `tecnico` de `RUTAS_POR_ROL` (`src/dominio/acceso.ts`). Las páginas tienen viewport móvil (`src/paginas/tecnico.ts`, `src/paginas/cierre.ts`, `src/paginas/chat.ts`), sin pruebas en equipos reales.
- **Brecha:** no hay cierre firmado para la visita propia ni prueba de campo.
- **Impacto:** sin esto, el maestro externo no cierra y la línea de tiempo queda coja; o se le da una cuenta que ve todo.
- **Mejora recomendada:** recurso firmable `cierre:VIS-…` que permita cerrar solo esa visita, con identidad del enlace en la traza. Prueba de campo en enero con el celular de don Hernán (Bahía) y de un maestro de Lumen antes de prometer «sin capacitación».
- **Componentes relacionados:** `src/dominio/enlaces.ts`, `src/dominio/acceso.ts`, `src/paginas/cierre.ts`, `src/index.ts`.
- **Prioridad y frecuencia:** P1 · 4/16 (Bahía, Lumen, Integra, Raulí). Integra lo valoró como si ya existiera (sección 1).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un enlace `cierre:VIS-501` permite cerrar VIS-501 y da 403 en VIS-502; el cierre queda con el recurso del enlace como autor; hay registro de una prueba en dos teléfonos Android reales.
- **Dependencias:** H-13.
- **Estado:** pendiente.

#### H-16 · Fotos sin metadatos, recomprimidas y mal ligadas a la visita

- **Problema:** para cobrar a un subcontratista o sostener un juicio se necesita la foto con su fecha de captura y en calidad suficiente. El navegador la recomprime (lo que borra el EXIF), solo queda la hora de recepción, el chat acepta fotos de la galería y la foto del técnico se asocia a la última ficha que recibió, no a la visita. Lumen además prohíbe que las fotos queden en la galería del maestro.
- **Origen:** funcionalidad_a_mejorar (secundario: limitacion_tecnica_o_integracion).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Maitén**, conversación: «¿La foto queda con fecha, hora y ubicación de la visita, o solo con la hora en que se sube? Para mí eso pesa mucho como prueba.»
  - **Grupo Integra Ciudad**, reflexión: «Tampoco saben si se conservan la fecha y la hora originales de las fotos. Eso es central para cobrarle a un subcontratista.»
  - **Lumen Desarrollos**, conversación: «¿quedan también en la galería de su celular? Para nosotros eso es línea roja.»
  - **Grupo Faro Sur**, reflexión: «Captura de fotos solo desde la app, sin galería, con nombre generado por el sistema.»
- **Estado actual en ATALAYA:** `src/paginas/chat-script.ts:216-232` redibuja la foto en un canvas (máx. 1024 px) y la exporta con `toDataURL("image/jpeg")`. `src/dominio/chat.ts:31` limita a 100.000 caracteres en base64. `src/paginas/chat.ts:18` usa `<input type="file" accept="image/*">` sin `capture`. `src/dominio/chat-flujo.ts:49-66` asocia la foto del técnico al reclamo de la última ficha de su conversación, que es una por persona.
- **Brecha:** no se guarda el original ni su hash, no hay hora de captura, y la atribución al caso puede fallar con varias visitas en el día.
- **Impacto:** la evidencia fotográfica vale poco ante un perito y puede quedar en el caso equivocado.
- **Mejora recomendada:** leer el EXIF en el navegador antes de reducir; guardar el original en R2 con hash SHA-256 y una copia reducida para mostrar; registrar hora de captura y de recepción por separado (la del servidor sigue siendo la referencia, porque el EXIF se puede alterar); elegir la visita al subir la foto; ofrecer captura dentro de la página (`getUserMedia`) para quien no quiere la galería. Probar en los teléfonos reales de Lumen antes de prometer.
- **Componentes relacionados:** `src/paginas/chat-script.ts`, `src/paginas/chat.ts`, `src/dominio/chat.ts`, `src/dominio/chat-flujo.ts`, `wrangler.jsonc` (binding R2 nuevo).
- **Prioridad y frecuencia:** P1 · 6/16 (Raulí, Andes, Integra, Maitén, Faro Sur, Lumen).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** una foto con EXIF conserva la fecha de captura en el caso; el original queda en R2 con hash verificable; el técnico con dos visitas elige a cuál va cada foto; la captura en página no escribe en la galería de un Android de prueba.
- **Dependencias:** ninguna. Es previo a H-14.
- **Estado:** pendiente.

#### H-17 · Traza sin integridad verificable y registros que se descartan

- **Problema:** la traza es append-only solo porque la aplicación no permite editar: no hay hash encadenado ni copia externa firmada. Además, varios registros que servirían de prueba se descartan por topes: el chat (200 mensajes o 60.000 caracteres), la bandeja de salida (80), las tareas (200) y los cambios de gobernanza (200).
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Andes Corporativo**, conversación: «¿Los registros son de solo agregado, o alguien con acceso a la base puede editarlos? ¿Y de dónde sale la hora: del servidor o del dispositivo de quien reporta?»
  - **Grupo Faro Sur**, conversación: «Hoy no se podría probar ante un tribunal que la traza no fue alterada. Para nosotros eso es un requisito de entrada, no un detalle por resolver en el piloto.»
  - **Inmobiliaria Maitén**, reflexión: «diseñen pensando en un juicio, no en una demo. Hora del servidor, hash de archivos, correo original con encabezados.»
  - **Nexo Hábitat**, reflexión: «Un mecanismo de verificación de la traza que se pueda mostrar a un tercero.»
- **Estado actual en ATALAYA:** `src/dominio/traza.ts` guarda eventos por bloques `traza_N` con hora del servidor, sin hash; en demo se puede reiniciar (`reiniciar`, línea 359). Topes: `MAX_MENSAJES = 200` y `MAX_JSON_CONVERSACION = 60_000` (`src/dominio/chat.ts:39-44`, recorte en 378-379), `MAX_BANDEJA = 80` (`src/dominio/salida.ts:138`), `MAX_TAREAS = 200` (`src/dominio/tareas.ts:23`). El respaldo (`src/transporte/mantenimiento.ts`) sí incluye las fotos, porque vuelca todas las claves.
- **Brecha:** nada permite a un tercero verificar que la traza no cambió, y lo antiguo del chat y la bandeja se pierde.
- **Impacto:** lo que más valoran los compradores no sostiene una disputa larga.
- **Mejora recomendada:** primero corregir: archivar por bloques en vez de descartar (chat, bandeja, tareas, gobernanza). Luego, hash encadenado por evento y un resumen diario firmado enviado fuera de Cloudflare (correo o almacenamiento del cliente). No prometer «inmutable» en sentido legal: el valor probatorio lo decide el abogado del cliente.
- **Componentes relacionados:** `src/dominio/traza.ts`, `src/dominio/chat.ts`, `src/dominio/salida.ts`, `src/dominio/tareas.ts`, `src/dominio/gobernanza.ts`, `src/transporte/mantenimiento.ts`.
- **Prioridad y frecuencia:** P1 · 10/16 (Andes, Pehuén, Integra, Tamarugal, Nexo, Maitén, Puerto Alegre, Faro Sur, Renta Viva, Quebrada Verde). Pehuén y Quebrada Verde cuentan porque el oferente les dijo que lo conversado no se edita, y el chat descarta lo antiguo (sección 6). Vértice valoró una «traza inmutable» que no existe (sección 1).
- **Esfuerzo estimado:** S el archivo por bloques; M el hash y el resumen firmado.
- **Criterios de aceptación:** una conversación de 500 mensajes conserva los 500; la bandeja conserva más de 80 envíos; un script independiente recalcula la cadena de hashes y detecta un evento alterado; el resumen diario llega a un destino externo configurado.
- **Dependencias:** archivar en vez de descartar no depende de nada y se puede hacer ya; el hash encadenado y el resumen firmado dependen de H-13, para que cada evento tenga autor autenticado.
- **Estado:** pendiente.

#### H-18 · Falta el expediente consolidado por caso, unidad y proyecto

- **Problema:** las piezas existen sueltas (traza JSON, orden imprimible, fotos en el chat, cierre), pero no hay un documento que un abogado pueda abrir para cobrar una boleta, defender una demanda o responder al SERNAC. Armarlo desde Excel le costó tres semanas a Maitén.
- **Origen:** funcionalidad_faltante (secundario: oportunidad_de_automatizacion).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, conversación: «Que el historial por unidad salga en un formato que yo pueda abrir y mostrar, no solo un JSON.»
  - **Inmobiliaria Maitén**, reflexión: «véndanme el expediente. Mi problema está del lado de las constructoras, no del cliente final.»
  - **Grupo Habitacional Raulí**, reflexión: «Eso es lo que me faltó cuando Gestión Andina me reclamó y no encontré ni la orden ni las fotos.»
- **Estado actual en ATALAYA:** `/traza?reclamo=` (`src/paginas/traza.ts`) y `/api/traza?descargar` (`src/transporte/traza-rutas.ts`) dan la traza por caso en JSON; `src/paginas/orden.ts` imprime la orden; `reporteCsv` (`src/dominio/documentos.ts:340`) no tiene nombres. No hay vista ni documento por unidad o proyecto.
- **Brecha:** no hay un paquete imprimible que junte traza, solicitud con su historial, fotos, cierres y notificaciones.
- **Impacto:** es la oportunidad más vendible para el segmento «¿quién paga y cómo lo probamos?».
- **Mejora recomendada:** página imprimible (a PDF desde el navegador) y descarga ZIP por caso y por unidad: línea de tiempo legible, solicitud y respuestas, fotos con sus dos horas y hash, cierres y correcciones. Su valor legal depende de H-13, H-14, H-16 y H-17 y del abogado del cliente: no afirmarlo.
- **Componentes relacionados:** `src/paginas/traza.ts`, `src/transporte/traza-rutas.ts`, `src/dominio/documentos.ts`, `src/paginas/orden.ts`.
- **Prioridad y frecuencia:** P1 · 6/16 (Bahía, Vértice, Raulí, Maitén, Nexo, Puerto Alegre).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** desde un caso o una unidad se descarga un expediente legible sin herramientas técnicas, con fotos y hashes; solo jefatura y ejecutivo pueden descargarlo; la descarga queda registrada con la persona.
- **Dependencias:** H-13, H-14, H-16, H-17.
- **Estado:** pendiente.

#### H-40 · No se registra la notificación formal hecha fuera del sistema

- **Problema:** la abogada de Maitén exige fecha de recepción, visita, notificación formal a la constructora y su respuesta. Si la notificación sale por el correo de la inmobiliaria, no hay cómo adjuntarla al caso; la cola manual no se puede marcar como gestionada y «enviado» no significa entregado.
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Maitén**, conversación: «Cómo se registra la notificación a la constructora y su respuesta, aunque sea subiendo el correo como adjunto con fecha.»
  - **Inmobiliaria Maitén**, conversación: «sin registrar la notificación y la respuesta de la constructora, el expediente queda cojo. Eso para mi abogada es la mitad de la prueba.»
  - **Nexo Hábitat**, reflexión: «Si ATALAYA no puede sostener fecha, foto y respuesta de cada derivación, pierde el motivo principal por el que lo miro.»
- **Estado actual en ATALAYA:** la solicitud (`src/dominio/constructora.ts`) admite antecedentes solo en texto. `src/dominio/salida.ts:42-51` no tiene estado «gestionado a mano» ni acción para cerrar un ítem de la cola. `docs/producto.md` deja el *StatusCallback* de Twilio como pendiente.
- **Brecha:** no hay adjuntos con hash en la solicitud ni confirmación de entrega.
- **Impacto:** el expediente (H-18) queda incompleto.
- **Mejora recomendada:** adjuntar el `.eml` original con su hash como evento con autor; acción «gestionado a mano» en la cola, con quién y cómo; *StatusCallback* para entregas. El acuse real llega con el enlace firmado de H-11.
- **Componentes relacionados:** `src/dominio/constructora.ts`, `src/dominio/salida.ts`, `src/dominio/traza.ts`, `src/transporte/twilio.ts`.
- **Prioridad y frecuencia:** P2 · 2/16 (Maitén, Nexo).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un `.eml` adjunto a una solicitud queda en la traza con hash y autor; un ítem de la cola manual se marca gestionado con medio y hora; un SMS entregado cambia a «entregado» por el callback.
- **Dependencias:** H-11, H-13.
- **Estado:** pendiente.

#### H-41 · Sin estado de causa en disputa ni responsables múltiples

- **Problema:** cuando constructora, subcontratista y administración se culpan entre sí, el sistema solo registra una declinación con motivo. Una falla de domótica de Lumen rebotó 9 semanas entre tres actores; en Pehuén los subcontratistas responden directo a la inmobiliaria, sin constructora de por medio.
- **Origen:** funcionalidad_faltante (secundario: necesidad_operacional_no_considerada).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Faro Sur**, conversación: «Tu regla manda a la administración si es instalación común, pero en un caso así la discusión es justamente la causa, y ahí el sistema no decide nada.»
  - **Grupo Faro Sur**, conversación: «Si construyen el estado de "causa en disputa", quiero que el responsable interino y el plazo de escalamiento queden definidos desde el primer día, sin esperar el peritaje.»
  - **Lumen Desarrollos**, reflexión: «Un caso de domótica pasa por tres actores (Ébano, Domus Integra, electricista) y la clasificación por origen no alcanza, porque el origen es ambiguo.»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Con nosotros, los subcontratistas me responden a mí directo. Entiendo que yo tomaría esa bandeja, pero no vi cómo se ve.»
- **Estado actual en ATALAYA:** la solicitud tiene los estados enviada, aceptada, antecedentes pedidos y declinada (`src/dominio/constructora.ts`). `src/dominio/garantias.ts` (`quienResponde`) asigna un solo responsable. `src/transporte/coordinador.ts` exige solicitud aceptada por la constructora para todo técnico con empresa. El cierre compara siempre contra el agente, no entre cierres (`src/dominio/cierre.ts`, `ultimosCierres`).
- **Brecha:** no hay estado de disputa con versiones, responsable interino ni plazo; no se puede configurar que un subcontratista responda directo sin perder la atribución.
- **Impacto:** los casos más caros quedan sin dueño mientras se discute.
- **Mejora recomendada:** estado «causa en disputa» con versiones (autor y evidencia), responsable interino y plazo de escalamiento; marca de discrepancia cuando un segundo cierre contradice al primero. Opción de proyecto «la inmobiliaria toma la bandeja del subcontratista» que mantenga la atribución. No automatizar la decisión de causa ni modelar coordinación conjunta multi-actor (sección 7).
- **Componentes relacionados:** `src/dominio/constructora.ts`, `src/dominio/cierre.ts`, `src/dominio/garantias.ts`, `src/transporte/coordinador.ts`, `src/dominio/tareas.ts`.
- **Prioridad y frecuencia:** P2 · 5/16 (Faro Sur, Rauco, Renta Viva, Lumen, Pehuén).
- **Esfuerzo estimado:** L.
- **Criterios de aceptación:** un caso pasa a «causa en disputa» con dos versiones y un responsable interino; vencido el plazo, se crea una tarea de escalamiento; un segundo cierre con causa distinta queda marcado como discrepancia.
- **Dependencias:** H-13.
- **Estado:** pendiente.

### 5.4 Actores además del propietario

#### H-11 · La constructora no recibe avisos ni puede responder sin cuenta

- **Problema:** la constructora tiene que entrar a `/constructora` con cuenta para enterarse y responder. La alerta de 24 horas es única, va dirigida al ejecutivo (que no tiene poder sobre ella) y en la práctica no le llega a nadie: sale a un correo de demo, queda en la cola manual y la tarea se marca como «Alerta interna enviada». Varias constructoras ya dijeron que no usarán otra plataforma, y en tres empresas la constructora relacionada se resiste a entrar: postventa no puede registrar su respuesta en su nombre.
- **Origen:** funcionalidad_faltante (secundario: oportunidad_otros_actores).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Maitén**, conversación: «Mi condición mínima es que la constructora reciba un correo con un link y pueda responder sin crear cuenta. Si eso no existe, no me sirve para pelear con ellas.»
  - **Inmobiliaria Tamarugal**, reflexión: «Desierto Grande ignora la bandeja y las alertas de 24 horas llegan a un ejecutivo que no tiene poder sobre ellos.»
  - **Nexo Hábitat**, reflexión: «La alerta a las 24 horas es solo interna, así que lo que mejora es que dejamos registro de que no respondieron, no que respondan. Eso sirve para la demanda, pero no acorta los 120 días.»
  - **Rauco Viviendas**, conversación: «Por ahora prefiero que todo pase por Gladys y que ellos no vean nuestra base de clientes.»
- **Estado actual en ATALAYA:** `src/transporte/coordinador.ts` redacta el correo de solicitud, pero el destino es la constante de demo `CORREO_CONSTRUCTORA` y sin proveedor queda en cola manual (`src/dominio/mensajeria.ts:56`). `recursoDe` (`src/dominio/enlaces.ts`) no firma solicitudes. `responder_solicitud` es solo del actor `constructora` (`src/dominio/gobernanza.ts:60`). `sinRespuesta` (`src/dominio/constructora.ts:295`) marca una sola alerta a las `horas_sin_respuesta: 24` (`src/datos/reglas.ts:37`), en horas corridas. La tarea `revisar_solicitud` (`src/transporte/coordinador.ts:449-470`) manda esa alerta por correo a la constante `ejecutivo@postventa.example`; sin proveedor de correo queda en la cola manual, y aun así la tarea se termina con el texto «Alerta interna enviada». Es un registro engañoso dentro de la traza que se ofrece como evidencia. El CSV de proyectos tiene contacto y teléfono de la constructora, no su correo.
- **Brecha:** no hay aviso real, ni respuesta por enlace, ni escalamiento, ni registro de una respuesta recibida por teléfono; la alerta interna no llega y la traza dice que sí.
- **Impacto:** sin respuesta registrada no hay tiempos de la constructora (H-36), que es lo que más quieren medir.
- **Mejora recomendada:** (0) ya: que la tarea registre «alerta en cola manual, sin enviar» cuando no sale, y que el destino sea el responsable importado, no una constante de demo; (1) columna `correo_constructora`; (2) correo con enlace firmado `solicitud:SOL-…` para aceptar, pedir antecedentes o declinar sin cuenta; (3) recordatorios escalonados configurables (contacto, jefe de postventa, gerencia) en días hábiles; (4) acción del ejecutivo «registrar respuesta de la constructora» con quién, cuándo y por qué medio. Ser honesto: esto deja constancia fechada de que se avisó y no contestaron; no hace que respondan.
- **Componentes relacionados:** `src/transporte/coordinador.ts`, `src/dominio/constructora.ts`, `src/dominio/enlaces.ts`, `src/dominio/gobernanza.ts`, `src/dominio/importacion.ts`, `src/datos/reglas.ts`.
- **Prioridad y frecuencia:** P1 · 10/16 (Tamarugal, Andes, Pehuén, Nexo, Maitén, Puerto Alegre, Faro Sur, Renta Viva, Quebrada Verde, Rauco). Andes, Puerto Alegre, Tamarugal y Renta Viva valoraron la alerta de 24 horas como si llegara (sección 1).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** la constructora recibe un correo real y acepta desde el enlace sin cuenta, con la respuesta y el recurso en la traza; el enlace de una solicitud no abre otra; sin respuesta en 2 días hábiles (valor por defecto, regla versionada) sale un recordatorio al segundo contacto; un ejecutivo registra una respuesta telefónica con medio y hora; sin proveedor de correo, la traza dice «en cola manual», nunca «enviada».
- **Dependencias:** H-09, H-12.
- **Estado:** pendiente.

#### H-19 · La ruta de bienes comunes no llega a nadie

- **Problema:** cuando el relato menciona pasillo, ascensor, shaft, fachada o azotea sin agua activa ni gas, el filtro decide la ruta «administración», pero no se crea tarea ni aviso y el caso no aparece en ninguna pantalla. La administración tampoco puede reportar, y un reclamo exige una unidad, así que un área común no entra. El oferente lo presentó como construido.
- **Origen:** funcionalidad_a_mejorar (secundario: oportunidad_otros_actores).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «Ojo que los reclamos de áreas comunes los manda una administradora por correo, y eso tendría que resolverlo.»
  - **Nexo Hábitat**, reflexión: «Dijeron que hay una ruta para espacios comunes, pero no cómo se conecta con Edipro, con las planillas de Gran Avenida ni con el caso de la bomba de impulsión de Ramón Cruz.»
  - **Inmobiliaria Puerto Alegre**, conversación: «¿Qué hace ATALAYA con un reclamo de bienes comunes que llega por ComunidadFeliz o Edifito?»
  - **Grupo Faro Sur**, reflexión: «Las reglas mandan a la administración, pero no vi cómo entra su información al sistema.»
- **Estado actual en ATALAYA:** `src/dominio/filtro.ts` (`COMUNES`) devuelve la ruta `administracion`. `src/transporte/coordinador.ts` solo registra `filtro_aplicado` y devuelve la ruta al agente cuando no es «constructora». `src/transporte/incidencias.ts` (`alRegistrar`) abre incidentes solo para gas y agua activa. El rol `administracion` solo ve `/incidentes` (`src/dominio/acceso.ts`, `RUTAS_POR_ROL`).
- **Brecha:** la ruta no tiene cola, responsable ni vencimiento, y no existe el reclamo con el edificio como sujeto.
- **Impacto:** se repetirían los casos más caros de los perfiles (Altos del Maipo, la bomba de impulsión). Da sensación de control sin tenerlo.
- **Mejora recomendada:** la ruta crea una tarea con responsable (administración del proyecto importada en `responsables`) y vencimiento, visible en `/incidentes` del edificio. Reclamo sin unidad con el edificio como sujeto y la administración o el comité como solicitante. Con H-01 y H-09, dar a administración permiso para registrar casos de su edificio. Usar el mismo mecanismo de cola que H-53, con la administración como responsable. No leer correos con IA todavía.
- **Componentes relacionados:** `src/transporte/coordinador.ts`, `src/dominio/filtro.ts`, `src/transporte/incidencias.ts`, `src/paginas/incidentes.ts`, `src/dominio/acceso.ts`, `src/dominio/agenda.ts`.
- **Prioridad y frecuencia:** P1 · 12/16 (Raulí, Bahía, Lumen, Integra, Tamarugal, Pehuén, Nexo, Puerto Alegre, Maitén, Faro Sur, Quebrada Verde, Rauco).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un relato de «bomba del edificio» sin agua activa crea una tarea para administración visible en `/incidentes` con vencimiento; un reclamo de área común se crea sin unidad; administración solo ve los de su edificio.
- **Dependencias:** H-01, H-09.
- **Estado:** pendiente.

### 5.5 Seguridad, privacidad y cumplimiento

#### H-54 · Sin Access, todo es público y el rol lo elige el propio navegador

- **Problema:** si Cloudflare Access no está configurado, la instalación funciona como demo aunque tenga datos reales: todo es público y el actor de cada acción sale del encabezado `x-actor`, que manda el navegador. Cualquiera con la URL puede declararse `jefatura`, bajarse el respaldo completo, cambiar el modo y, de vuelta en `demo`, borrar todo. El requisito «bloqueado» de `/activacion` solo se muestra en pantalla: no impide nada. Hallazgo del contraste con el código; ningún comprador lo vio, pero varios dieron por hecho que el acceso por rol existe.
- **Origen:** limitacion_tecnica_o_integracion (secundario: documentacion_deficiente).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Puerto Alegre**, reflexión: «Se filtran datos de un edificio a otro y me cae un problema con el directorio y con KPMG.»
  - **Grupo Faro Sur**, conversación: «Una lista de roles que exige redeploy no me sirve.»
- **Estado actual en ATALAYA:** `src/transporte/acceso.ts:209-214` (`revisarAcceso`): con `estado.tipo === "demo"` (sin `ACCESO_EQUIPO` ni `ACCESO_AUD`) el pedido pasa tal cual, con el `x-actor` del navegador; `docs/acceso.md:9` lo documenta («todo público, el actor se elige con el selector»). `src/index.ts:186-188` entrega `/api/respaldo` (todas las claves del almacenamiento) a quien mande `x-actor: jefatura`. `cambiarModo` (`src/dominio/gobernanza.ts:179-190`) exige el permiso `cambiar_modo`, que se satisface con ese mismo encabezado, y no revisa los requisitos de `/activacion`. `/api/reiniciar` borra todo si el modo es `demo` (`src/transporte/agenda-do.ts:204-208`). El modo inicial es `demo` (`src/dominio/gobernanza.ts:124`). `docs/acceso.md:108` describe el requisito como «bloqueado» en observación o piloto sin Access, pero `src/dominio/requisitos.ts` solo lo evalúa para mostrarlo.
- **Brecha:** no hay ninguna condición que impida operar con datos reales sin Access.
- **Impacto:** con datos reales es una filtración completa y un borrado posible por cualquiera con la URL. Anula H-04, H-09, H-13 y H-22.
- **Mejora recomendada:** (1) fuera del modo `demo`, sin Access configurado, el servidor ignora el `x-actor` del cliente y rechaza las rutas de operación (falla cerrado), igual que ya hace con Access a medias; (2) `cambiarModo` a `observacion` o `piloto` y la importación de catálogos reales exigen que Access esté configurado; (3) `/api/reiniciar` y `/api/respaldo` nunca dependen solo de un encabezado del navegador. Es poco código y se hace antes que cualquier otro hallazgo de datos.
- **Componentes relacionados:** `src/transporte/acceso.ts`, `src/index.ts`, `src/dominio/gobernanza.ts`, `src/dominio/requisitos.ts`, `src/transporte/agenda-do.ts`, `docs/acceso.md`.
- **Prioridad y frecuencia:** P0 · 0/16 en forma directa (contraste con el código). Es dependencia de H-04, H-09, H-13, H-22 y H-43.
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** sin Access, `POST /api/gobernanza` para pasar a `observacion` o `piloto` responde error con el motivo; sin Access y fuera de `demo`, un `GET /api/respaldo` con `x-actor: jefatura` responde 403; importar un catálogo real sin Access responde error; pruebas en `test/` para los tres casos.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-04 · `/api/incidentes` y la orden exponen datos personales

- **Problema:** Puerto Alegre no da acceso a una administración si ve datos de propietarios. El oferente no supo qué muestra la vista de incidentes. En el código entrega la bandeja completa de mensajes salientes (teléfonos y textos), todas las solicitudes y todas las tareas, a administración y a técnicos de todos los edificios. La orden del maestro incluye nombre y teléfono del cliente, lo que contradice justo lo que Lumen valoró (la bandeja sin datos del propietario).
- **Origen:** limitacion_tecnica_o_integracion (secundario: funcionalidad_a_mejorar).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Puerto Alegre**, conversación: «¿puede una administración ver solo lo suyo, sin los datos personales de propietarios ni los casos de otros edificios?»
  - **Inmobiliaria Puerto Alegre**, reflexión: «Se filtran datos de un edificio a otro y me cae un problema con el directorio y con KPMG.»
  - **Lumen Desarrollos**, reflexión: «La bandeja de la constructora sin nombre ni teléfono del propietario. Es lo que queremos: coordinar a Ébano sin darle acceso a Salesforce completo.»
- **Estado actual en ATALAYA:** `src/transporte/agenda-do.ts:173-181` (`vistaIncidentes`) devuelve `gobernanza`, `incidentes`, `solicitudes`, `tareas` y `bandeja`; `src/transporte/operacion-rutas.ts` la sirve sin filtrar por actor; `RUTAS_POR_ROL` da `/api/incidentes` a `administracion` y `tecnico`, y al técnico `/orden/` de cualquier visita. La orden lleva `cliente: { nombre, telefono }` (`src/dominio/documentos.ts:72`) y su texto lo repite (línea 143).
- **Brecha:** la vista no se proyecta según el rol.
- **Impacto:** cualquier piloto con terceros es una filtración de datos personales, aunque sea en observación.
- **Mejora recomendada:** proyectar `vistaIncidentes` por rol (administración: incidentes de su edificio sin bandeja ni teléfonos; técnico: solo lo suyo); limitar `/orden/` del rol técnico a sus visitas; decidir con el cliente si la orden lleva teléfono o un contacto intermedio. Es barato y debe hacerse antes de dar cualquier acceso a terceros.
- **Componentes relacionados:** `src/transporte/agenda-do.ts`, `src/transporte/operacion-rutas.ts`, `src/dominio/acceso.ts`, `src/dominio/documentos.ts`.
- **Prioridad y frecuencia:** P0 · 2/16 (Puerto Alegre, Lumen). Poco frecuente, pero es una fuga de datos.
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** con Access, `GET /api/incidentes` como administración no contiene `bandeja` ni teléfonos ni casos de otros proyectos; un técnico recibe 403 en la orden de una visita ajena; pruebas en `test/` por rol.
- **Dependencias:** H-54 (sin Access el rol lo elige el navegador y cualquier proyección por rol se salta); se completa con H-09.
- **Estado:** pendiente.

#### H-07 · Sin aviso de grabación, retención ni LLM de respaldo fijados

- **Problema:** el agente no avisa que la llamada se graba, el script no fija la retención del audio en ElevenLabs y, si Claude tarda 8 segundos, la llamada sigue con el modelo por defecto de ElevenLabs, que nadie identificó. Sin configuración, el agente usa `gpt-4.1-mini`, un proveedor que no figuró en todas las listas que se entregaron.
- **Origen:** funcionalidad_faltante (secundario: documentacion_deficiente).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Rauco Viviendas**, conversación: «Yo lo podría defender si veo los contratos de datos, el aviso de grabación y que la retención del audio sea corta y la fijemos nosotros.»
  - **Andes Corporativo**, conversación: «Sobre el respaldo de ElevenLabs cuando Claude no responde: pídanles identificar el proveedor o desactivarlo. No lo evaluaría con ese punto abierto.»
  - **Renta Viva**, conversación: «Que ElevenLabs caiga a un modelo que ni ustedes saben cuál es, con audio de residentes, es de lo primero que Legal va a objetar.»
  - **Inmobiliaria Pehuén Sur**, conversación: «Lo otro que necesito por escrito es qué se hace con el audio y cuánto tiempo se guarda.»
- **Estado actual en ATALAYA:** `scripts/crear-agente.mjs:140` define el primer mensaje («…asistente virtual de postventa de… Cuéntame, ¿qué pasó?») sin aviso de grabación; no fija `retention_days`; línea 54: `llm: process.env.LLM || "gpt-4.1-mini"`; líneas 463-465: `cascade_timeout_seconds` y `backup_llm_config: { preference: "default" }`. `docs/producto.md:27` afirma que el agente «avisa que la llamada se graba» (falso), `docs/producto.md:87` dice «2 años por defecto» y `docs/integracion-real.md:93` dice «90 días».
- **Brecha:** tres configuraciones de una línea cada una que hoy contradicen lo que se promete.
- **Impacto:** grabar sin aviso a un propietario real es un riesgo legal; el modelo no identificado es una objeción segura de cualquier área legal.
- **Mejora recomendada:** agregar el aviso al primer mensaje («esta llamada se graba para registrar tu caso»); fijar `retention_days` parametrizable por cliente; revisar en la API de ElevenLabs si el respaldo se puede desactivar o fijar a un modelo declarado, y hacerlo; que falte `LLM` sea un error al crear el agente, no un valor por defecto silencioso. Unificar la retención en la documentación.
- **Componentes relacionados:** `scripts/crear-agente.mjs`, `agent/prompt.md`, `docs/producto.md`, `docs/integracion-real.md`, `src/dominio/requisitos.ts`.
- **Prioridad y frecuencia:** P0 para un piloto con voz (sin voz no hay grabación que avisar) · 12/16 (Pehuén, Tamarugal, Integra, Quebrada Verde, Renta Viva, Rauco, Faro Sur, Puerto Alegre, Las Tranqueras, Nexo, Andes, Lumen).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** el primer mensaje configurado contiene el aviso de grabación; el agente creado tiene `retention_days` igual al valor del cliente; el respaldo queda desactivado o con un modelo nombrado en la documentación; crear el agente sin `LLM` falla con un mensaje claro; `docs/producto.md` y `docs/integracion-real.md` dicen lo mismo.
- **Dependencias:** ninguna. Alimenta H-08.
- **Estado:** pendiente.

#### H-08 · Falta el paquete de datos personales (DPA, subprocesadores, regiones)

- **Problema:** antes de cargar un dato real, todas las empresas piden por escrito qué proveedor procesa qué dato, dónde, cuánto tiempo, bajo qué contrato (con no entrenamiento) y quién es responsable o encargado. No hay DPA, lista de subprocesadores, política de conservación ni procedimiento de brechas, y la lista que dio el oferente cambió según la reunión.
- **Origen:** documentacion_deficiente (secundario: necesidad_operacional_no_considerada).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «yo no le llevo nada sin los contratos de encargo y la política de conservación escritos»
  - **Grupo Integra Ciudad**, conversación: «con audio y transcripciones en ElevenLabs, fotos en Anthropic y todo procesado fuera de Chile, sin contrato ni cláusula de tratamiento, Ignacio no va a poder avanzar.»
  - **Grupo Faro Sur**, conversación: «Quiero la cláusula contractual, no una declaración verbal.»
  - **Rauco Viviendas**, reflexión: «Con un resumen de una página, en simple, sin palabras técnicas: dónde están, quién los ve, cuánto duran y cómo se borran.»
- **Estado actual en ATALAYA:** `docs/producto.md` tiene la tabla «Dónde se guarda cada dato» y la lista de requisitos previos (sección 10 y línea 239 en adelante). `src/dominio/requisitos.ts` deja `politica_datos` pendiente. Procesadores reales según configuración: Cloudflare (Durable Object), ElevenLabs (audio y transcripción, `src/dominio/postllamada.ts`), el LLM configurado (por defecto `gpt-4.1-mini`), Anthropic solo con `ANTHROPIC_API_KEY` (`src/transporte/vision-claude.ts`), Workers AI con Mistral para la ficha en vivo (`src/dominio/notas-ia.ts`) y Twilio. `wrangler.jsonc` no fija `locationHint` ni jurisdicción.
- **Brecha:** no existe el documento que un área legal aprueba, ni una lista de subprocesadores derivada de la configuración real de cada instalación.
- **Impacto:** bloquea cualquier dato real en las 16 empresas.
- **Mejora recomendada:** un paquete en dos versiones: técnico-legal (subprocesadores con región, retención, certificación y DPA de cada uno; roles responsable y encargado; brechas; conservación; transferencia internacional) y una página en simple. Generar la lista de subprocesadores por instalación a partir de su configuración. Sobre la fecha de la Ley 21.719: `docs/producto.md:239` sí cita una fuente (la Ley 21.855 en LeyChile, consultada el 19-12-2026), pero sin enlace; verificar la fuente primaria, agregar el enlace al Diario Oficial o a LeyChile y llevar ese enlace a la reunión en vez de discutir la fecha de memoria. En cualquier caso, decir que se diseña bajo la 21.719. Para firmar el DPA como encargado hace falta una contraparte legal (H-55).
- **Componentes relacionados:** `docs/producto.md`, `docs/integracion-real.md`, `src/dominio/requisitos.ts`, `scripts/crear-agente.mjs`, `wrangler.jsonc`.
- **Prioridad y frecuencia:** P0 · 16/16.
- **Esfuerzo estimado:** M (más la revisión de un abogado).
- **Criterios de aceptación:** existe `docs/datos-personales.md` (o equivalente) con ambas versiones, revisado por un abogado; cada procesador de la configuración por defecto aparece con región y retención; el requisito `politica_datos` de `/activacion` se puede marcar cumplido con ese documento.
- **Dependencias:** H-07 (lo que se documenta) y H-55 (quién lo firma).
- **Estado:** pendiente.

#### H-09 · Sin separación por constructora, proyecto ni edificio

- **Problema:** toda cuenta con rol constructora ve todas las solicitudes y comparte un solo chat; un ejecutivo ve todos los proyectos; administración ve incidentes de todos los edificios. Con dos constructoras o administraciones, eso es una filtración.
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Lumen Desarrollos**, conversación: «no puede ser que una constructora vea casos de otra, ni de otros edificios.»
  - **Inmobiliaria Maitén**, conversación: «Eso es un no rotundo para mí. Ninguna va a ver los casos de otra, y yo tampoco quiero exponer información de proyectos ajenos.»
  - **Grupo Faro Sur**, conversación: «Calle-Calle no debería ver los casos de Pehuén, ni al revés.»
  - **Renta Viva**, reflexión: «Hoy un ejecutivo ve todos los proyectos. Yo exijo roles por edificio.»
- **Estado actual en ATALAYA:** `RUTAS_POR_ROL` y `CHAT_POR_ROL` (`src/dominio/acceso.ts`) filtran solo por ruta; la constructora tiene un único chat `constructora:general`. `vistaConstructora` (`src/transporte/agenda-do.ts`) devuelve todas las solicitudes, aunque cada `Solicitud` ya guarda proyecto y empresa (`src/dominio/constructora.ts`). `src/dominio/requisitos.ts` (`acceso_por_rol`) y `docs/acceso.md` reconocen el aislamiento por proyecto como pendiente.
- **Brecha:** no hay mapeo de identidad a empresa y proyectos, ni filtrado en el servidor.
- **Impacto:** P0 en cuanto el piloto incluye más de una constructora o administración; antes, un piloto con una sola constructora o en modo interno es la salida honesta.
- **Mejora recomendada:** mapear el dominio o correo de Access a empresa y lista de proyectos (como dato editable, ver H-42) y filtrar en el servidor vistas, chats, órdenes y exportaciones; un chat por constructora. Hacerlo antes de tener datos reales de varias empresas.
- **Componentes relacionados:** `src/dominio/acceso.ts`, `src/transporte/acceso.ts`, `src/transporte/agenda-do.ts`, `src/dominio/chat-avisos.ts`, `src/dominio/requisitos.ts`.
- **Prioridad y frecuencia:** P1 (P0 con varias constructoras o administraciones) · 13/16 (Lumen, Vértice, Raulí, Integra, Andes, Tamarugal, Nexo, Maitén, Puerto Alegre, Faro Sur, Renta Viva, Quebrada Verde, Rauco).
- **Esfuerzo estimado:** L.
- **Criterios de aceptación:** dos cuentas de constructoras distintas ven solo sus solicitudes y su chat; un ejecutivo limitado a un proyecto no ve otro, tampoco por la API ni el CSV; el requisito `acceso_por_rol` pasa a cumplido.
- **Dependencias:** H-54 (sin Access no hay identidad que mapear a empresa y proyecto). Es previo a H-11, H-19, H-42 y H-43.
- **Estado:** pendiente.

#### H-22 · No se pueden ejercer derechos del titular ni borrar datos

- **Problema:** no hay forma de borrar o anonimizar un caso, una grabación o una foto, ni registro de ese borrado, ni procedimiento de destrucción al terminar el contrato.
- **Origen:** funcionalidad_faltante.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Faro Sur**, conversación: «¿Quién puede borrar un audio, una transcripción o un caso? ¿Queda registro de ese borrado?»
  - **Grupo Faro Sur**, conversación: «¿Qué pasa con nuestros datos después y en cuánto tiempo se destruyen?»
  - **Rauco Viviendas**, reflexión: «Un contrato de piloto corto, sin permanencia ni penalidad, con salida clara y devolución o borrado de mis datos.»
  - **Inmobiliaria Vértice Austral**, reflexión: «No hay forma de borrar datos sin soporte. Con la ley, eso va a importar.»
- **Estado actual en ATALAYA:** `docs/producto.md:284` marca la pantalla de derechos del titular como «Pendiente. Hoy con soporte». No hay función de borrado de casos en `src/dominio`; `/api/reiniciar` solo funciona en demo (`src/index.ts`). La traza no guarda datos personales (`src/dominio/traza.ts`, `datosMinimos`), lo que facilita anonimizar.
- **Brecha:** no hay supresión por caso ni borrado total verificable al salir.
- **Impacto:** requisito legal antes de operar con datos reales.
- **Mejora recomendada:** acción de jefatura para anonimizar un reclamo (nombre, teléfono, fotos, chat) que deje un evento en la traza; procedimiento escrito de borrado total y de la ventana de 30 días de recuperación de Cloudflare; instrucción para borrar en ElevenLabs. Una pantalla completa de derechos puede esperar.
- **Componentes relacionados:** `src/transporte/agenda-do.ts`, `src/dominio/traza.ts`, `src/dominio/chat.ts`, `src/dominio/gobernanza.ts`, `src/transporte/mantenimiento.ts`.
- **Prioridad y frecuencia:** P1 · 9/16 (Raulí, Faro Sur, Renta Viva, Rauco, Nexo, Puerto Alegre, Vértice, Integra, Pehuén). Integra pide «borrado certificado» al terminar y Pehuén, por escrito, «cómo se borra» el audio.
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** anonimizar REC-X borra nombre, teléfono, fotos y mensajes, y deja un evento con quién y por qué; el caso sigue contando en indicadores sin datos personales; existe un procedimiento escrito de salida probado en una instalación de prueba.
- **Dependencias:** H-08 y H-54 (sin Access, cualquiera podría anonimizar o borrar declarándose jefatura).
- **Estado:** pendiente.

#### H-42 · Identidad: SSO no probado, roles en configuración, enlaces reenviables, sin registro de accesos

- **Problema:** Access nunca se probó con un Access real ni con Entra ID o Google; dar de baja a alguien exige editar `wrangler.jsonc` y desplegar; los enlaces firmados duran 30 días, se pueden reenviar y solo se revocan todos a la vez. Lumen ya tuvo una llave maestra que pasó de técnico en técnico. Tampoco queda registro de quién vio qué (qué caso abrió, qué traza o respaldo descargó) ni hay exportación de esos registros a un SIEM.
- **Origen:** limitacion_tecnica_o_integracion (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Faro Sur**, conversación: «Una lista de roles que exige redeploy no me sirve. Los enlaces firmados de 30 días sin revocación tampoco, y eso lo quiero resuelto por escrito.»
  - **Lumen Desarrollos**, reflexión: «Un enlace reenviable es exactamente el problema de la llave maestra, versión digital.»
  - **Lumen Desarrollos**, reflexión: «No me quedó claro que el SSO exista; solo mencionaron Cloudflare Access.»
  - **Lumen Desarrollos**, conversación: «Un enlace que vence a los 30 días y puede reenviarse me preocupa, porque ya tuvimos un caso de una llave que pasó de un técnico a otro.»
  - **Inmobiliaria Quebrada Verde**, reflexión: «accesos con doble factor, registro de quién ve qué y un plan de respuesta si hay una filtración.»
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «SSO con Entra ID, roles y logs exportables a Sentinel.»
- **Estado actual en ATALAYA:** `docs/acceso.md` documenta Access con Google, Microsoft (Entra ID) o código por correo; el MFA lo da el proveedor de identidad. El JWT se probó con claves propias. Roles en `ACCESO_ROLES` (vars). `src/dominio/enlaces.ts` firma con HMAC recurso y vencimiento (`DURACION_ENLACE_S`, 30 días), sin persona ni un solo uso; rotar `ENLACES_SECRET` invalida todos. Los logs JSON van a Workers Observability (`src/index.ts`) sin exportación a SIEM, y las lecturas (abrir un caso, descargar traza o respaldo) no quedan como evento con la persona.
- **Brecha:** sin prueba real de SSO, sin altas y bajas en caliente, sin revocación individual, sin registro de lecturas ni exportación de logs.
- **Impacto:** objeción de TI en empresas con área de seguridad.
- **Mejora recomendada:** probar con un Access real y Entra ID, y explicarlo en una línea (el SSO y el MFA existen vía Access). Pasar los roles a datos editables por jefatura. Enlaces con lista de revocación y, para la orden, válidos solo en la ventana de la visita. Registrar como evento, con la persona, las descargas de traza, respaldo, expediente y exportaciones, y documentar cómo llevar los logs de Workers a un SIEM (Logpush). El control de acceso físico a la unidad (NDA, check-in) queda fuera por ahora (sección 7).
- **Componentes relacionados:** `src/transporte/acceso.ts`, `src/dominio/acceso.ts`, `src/dominio/enlaces.ts`, `docs/acceso.md`.
- **Prioridad y frecuencia:** P2 · 6/16 (Lumen, Bahía, Faro Sur, Renta Viva, Quebrada Verde, Las Tranqueras). Las Tranqueras está entre los que la sección 7 recomienda no perseguir.
- **Esfuerzo estimado:** L.
- **Criterios de aceptación:** hay evidencia de un inicio de sesión real con Entra ID; jefatura da de baja a alguien sin desplegar y su siguiente pedido es rechazado; un enlace revocado da 403 aunque no haya vencido; descargar un respaldo o un expediente deja un evento con el correo de quien lo hizo; existe una guía para enviar los logs a un SIEM.
- **Dependencias:** H-09.
- **Estado:** pendiente.

#### H-43 · Sin pentest ni certificaciones

- **Problema:** las empresas con fondos o deuda pública exigen ISO 27001, SOC 2 o al menos un pentest o revisión de código independiente antes de cualquier dato real.
- **Origen:** dificultad_de_implementacion (secundario: problema_usuario_o_responsable_mal_definido).
- **Acción:** `reorientar`.
- **Evidencia:**
  - **Renta Viva**, conversación: «¿Tienen algún pentest o certificación de seguridad, aunque sea en camino? Las AFP de nuestro fondo piden eso a los proveedores críticos.»
  - **Nexo Hábitat**, reflexión: «Nunca hemos tenido pentest y el VC lo exige desde 2027. No supe si ATALAYA ha tenido alguna revisión externa.»
  - **Inmobiliaria Las Tranqueras S.A.**, conversación: «con lo que me dices hoy hay tres requisitos nuestros sin cumplir: integración con SAP, datos en región sudamericana y ISO 27001 o SOC 2.»
- **Estado actual en ATALAYA:** no hay pentest ni certificación propia. Existen 372 pruebas en `test/`, permisos verificados en el servidor (`src/dominio/gobernanza.ts`), webhooks firmados (`docs/acceso.md`, sección 2) y logs JSON en Workers Observability (`src/index.ts`), sin exportación a SIEM.
- **Brecha:** no hay evidencia externa de seguridad.
- **Impacto:** bloquea a clientes con fondos detrás; no a una pyme.
- **Mejora recomendada:** reorientar: no perseguir ISO o SOC 2 propios ni migrar a AWS o Azure (sección 7). Ficha de certificaciones de Cloudflare, ElevenLabs y Anthropic, más un pentest externo acotado antes del primer piloto con datos reales.
- **Componentes relacionados:** `docs/acceso.md`, `src/dominio/requisitos.ts`.
- **Prioridad y frecuencia:** P2 · 7/16 (Lumen, Andes, Las Tranqueras, Nexo, Puerto Alegre, Renta Viva, Faro Sur). Sin Andes ni Las Tranqueras, que la sección 7 recomienda no perseguir, son 5/16.
- **Esfuerzo estimado:** M (depende de un tercero).
- **Criterios de aceptación:** existe la ficha de certificaciones de proveedores; hay un informe de pentest externo con hallazgos corregidos antes de cargar datos reales.
- **Dependencias:** H-04, H-09 y H-54 (un pentest antes de eso solo confirmaría lo que este documento ya dice).
- **Estado:** pendiente.

#### H-44 · Todo se procesa fuera de Chile

- **Problema:** Cloudflare, ElevenLabs, Anthropic y Twilio procesan fuera de Chile, y el oferente no supo si se puede fijar región. En dos empresas familiares el fundador ya rechazó herramientas por eso.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Rauco Viviendas**, conversación: «mi papá ya nos hizo borrar una planilla de Google "porque los datos quedan en Estados Unidos".»
  - **Renta Viva**, reflexión: «"Nada se procesa en Chile" y "no sé si se puede fijar región" es un problema para mí.»
  - **Inmobiliaria Las Tranqueras S.A.**, conversación: «Con voz de propietarios procesada fuera de Chile, además, la Ley 21.719 nos obliga a mirar muy bien la transferencia internacional.»
  - **Lumen Desarrollos**, reflexión: «Subprocesadores fuera de Chile (ElevenLabs, Anthropic, Cloudflare) con audio y fotos de clientes de alto perfil.»
- **Estado actual en ATALAYA:** `wrangler.jsonc` no fija `locationHint` ni jurisdicción para `AgendaDO`. `docs/producto.md` lista los procesadores. Existe un modo sin IA externa en la revisión de fotos (sin `ANTHROPIC_API_KEY` la foto queda «sin validar»).
- **Brecha:** no se conocen ni se configuran las opciones de región.
- **Impacto:** veto en algunos dueños; condición documental en otros.
- **Mejora recomendada:** averiguar las opciones de jurisdicción de Durable Objects y de residencia en ElevenLabs y explicarlas en simple; fijar `locationHint`. No construir una versión local: si el veto es de principio, aceptarlo y no invertir en ese cliente.
- **Componentes relacionados:** `wrangler.jsonc`, `docs/producto.md`.
- **Prioridad y frecuencia:** P2 · 14/16 (Las Tranqueras, Nexo, Maitén, Puerto Alegre, Rauco, Quebrada Verde, Renta Viva, Pehuén, Integra, Tamarugal, Lumen, Andes, Faro Sur, Raulí). Es frecuente pero, salvo en Pehuén, es una condición documental y no un veto (sección 7.1).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** la documentación dice por proveedor dónde se procesa y qué opciones de región existen; el `wrangler.jsonc` de ejemplo fija la ubicación elegida.
- **Dependencias:** H-08.
- **Estado:** pendiente.

#### H-46 · Escala: las listas completas en una sola clave se llenan con un piloto mediano

- **Problema:** todos los reclamos, todas las visitas, todos los cierres y otras listas se guardan cada una como un valor único en una sola clave del Durable Object. El propio código asume un tope de 128 KiB por valor. Una medición hecha para este documento da unos 1.300 bytes por reclamo con su decisión de garantía: con 128 KiB, la clave `reclamos` se llenaría en torno a 100 casos; con 2 MB, en torno a 1.000 a 1.600, según el largo de los relatos. Eso cae dentro de cualquier piloto mediano (Pehuén tuvo 47 reclamos en dos semanas de invierno, Raulí 4.000 en un invierno, Renta Viva recibe 3.100 tickets al mes). Hallazgo del contraste con el código, no de los compradores.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `corregir`.
- **Evidencia:**
  - **Renta Viva**, conversación: «Recibimos unos 3.100 tickets al mes por app, WhatsApp (40%), correo, conserjería y una línea de emergencias.»
  - **Grupo Faro Sur**, reflexión: «Si la herramienta se cae o es lenta ese mes, pierdo a la gente y la confianza de Fiscalía.»
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «no sé qué pasa con 3.200 a 3.600 unidades al año y 41 proyectos.»
- **Estado actual en ATALAYA:** un solo Durable Object (`AgendaDO`, `wrangler.jsonc`, con `new_sqlite_classes`). `src/dominio/agenda.ts` lee y escribe las claves completas `reclamos` y `visitas`; `src/dominio/cierre.ts`, la clave `cierres`; también son listas completas `filtros` (un objeto con una entrada por reclamo, `src/transporte/coordinador.ts:100-101`), las solicitudes y las derivaciones. `src/dominio/chat.ts:28,41` y `src/paginas/chat-script.ts:216` asumen 128 KiB por valor. La traza sí va en bloques. El respaldo arma todo en memoria. No hay prueba de volumen.
- **Medición (19-12-2026, commit `7755805`):** un script fuera del repositorio registró 50 reclamos de gasfitería con la tool `registrar-reclamo` sobre el catálogo de demo y serializó la clave `reclamos` a JSON: 64.331 bytes, 1.287 bytes por reclamo. Es una cota baja: relatos más largos, diagnósticos y datos de contacto la suben. El almacenamiento real del Durable Object no serializa en JSON, así que el número exacto puede variar.
- **Brecha:** falta confirmar el límite real por valor del almacenamiento SQLite del Durable Object (la documentación de Cloudflare habla de 2 MB; el código asume 128 KiB) y migrar las listas que crecen con los casos.
- **Impacto:** al llenarse la clave, falla el registro de reclamos en el peor momento (temporada alta), justo en la empresa que más casos tiene. No afecta a un piloto chico de pocas semanas.
- **Mejora recomendada:** (1) ya: repetir la medición dentro del repositorio como prueba que falle si un reclamo típico pasa de un tamaño fijado, y confirmar el límite por valor con Cloudflare; (2) antes de un piloto sobre unos 1.000 casos: pasar `reclamos`, `visitas`, `cierres`, `filtros`, solicitudes y derivaciones a tablas SQLite del Durable Object o a una clave por reclamo; (3) fotos en R2 (H-16).
- **Componentes relacionados:** `src/dominio/agenda.ts`, `src/dominio/cierre.ts`, `src/dominio/constructora.ts`, `src/dominio/derivaciones.ts`, `src/transporte/coordinador.ts`, `src/transporte/mantenimiento.ts`, `src/transporte/agenda-do.ts`.
- **Prioridad y frecuencia:** P1; P0 para un piloto que pueda superar unos 1.000 casos · 4/16 (Renta Viva, Faro Sur, Las Tranqueras, Nexo).
- **Esfuerzo estimado:** S la medición; M la migración.
- **Criterios de aceptación:** existe un script de carga reproducible en el repositorio y sus resultados; con 10.000 reclamos de prueba ningún valor supera el límite confirmado; `GET /api/agenda` con 10.000 reclamos responde en menos de 1 segundo en `wrangler dev` (valor por defecto, ajustable); el registro de un reclamo nuevo no se vuelve más lento a medida que crece el total.
- **Dependencias:** ninguna para medir y migrar los casos; H-16 para las fotos.
- **Estado:** pendiente.

### 5.6 Reglas, agente y riesgo para las personas

#### H-53 · La revisión humana no existe: los casos sin visita no llegan a nadie

- **Problema:** cuando el filtro decide `revision`, `orientacion`, `pedir_datos` o `administracion`, o cuando las reglas dicen «no lo cubre» o «fuera de plazo», el sistema solo le devuelve la ruta al agente. No se crea tarea, cola, responsable ni vencimiento. Mientras tanto, el agente tiene orden de decirle al propietario que su caso «queda registrado para revisión». Esa promesa no se cumple: nadie revisa. El propio código lo reconoce en un indicador. Es la base de lo que siete compradores valoraron («lo que compromete a la empresa pasa por una persona») y de la corrección que propone H-05.
- **Origen:** funcionalidad_faltante (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Tamarugal**, reflexión: «Las reglas escritas deciden garantía, urgencia y quién va a terreno, no la IA, y todo lo que compromete pasa por una persona.»
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «Que lo que compromete a la empresa lo apruebe una persona.»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Alertas de casos vencidos que le lleguen a una persona, aunque ya mencionaron un indicador de pendientes.»
  - **Bahía Tranquila Inmobiliaria**, conversación: «Casi siempre alegan "mal mantenido" o "mal uso", como pasó con el sello de ventana del 702 en Las Brisas.»
- **Estado actual en ATALAYA:** `src/transporte/coordinador.ts:119-121`: si la ruta no es `constructora` (o no hay destinatario), devuelve `{ ...r, ruta }` y termina; solo queda el evento `filtro_aplicado` en la traza. `agent/prompt.md:52,68,105` y `src/dominio/agenda.ts:331-335` (`exigirGarantia`) le ordenan al agente decir que «queda registrado para revisión» y no agendar. El indicador `urgencias_no_detectadas` figura como `no_medible` porque «todavía no hay registro de esa revisión» (`src/dominio/indicadores.ts:427-435`). El reclamo sí queda en la lista de `/agenda`, pero sin marca de pendiente ni responsable. Las tareas con responsable y vencimiento existen (`src/dominio/tareas.ts`) y ya se usan para la coordinación con la constructora.
- **Brecha:** no hay cola de casos sin visita con responsable, vencimiento y resultado de la revisión.
- **Impacto:** un caso con riesgo descartado por una regla o por una declaración del propietario queda cerrado de hecho, con una promesa al propietario que nadie cumple. Corregir H-05 sin esto solo cambia de nombre la ruta.
- **Mejora recomendada:** todo caso que termina sin visita (rutas `revision`, `pedir_datos`, `orientacion` con «no lo cubre» o «fuera de plazo», y `administracion` si no hay H-19) crea una tarea con responsable (el ejecutivo de turno o el importado en `responsables`), vencimiento configurable (por defecto 2 días hábiles; 4 horas si hay riesgo declarado) y un resultado obligatorio al cerrarla (confirma, agenda visita o pide datos), con autor. Mostrarla en `/agenda` como bandeja de pendientes (sirve a H-26). Con eso, el indicador `urgencias_no_detectadas` pasa a ser medible auditando una muestra.
- **Componentes relacionados:** `src/transporte/coordinador.ts`, `src/dominio/tareas.ts`, `src/dominio/agenda.ts`, `src/dominio/indicadores.ts`, `src/paginas/agenda.ts`, `agent/prompt.md`.
- **Prioridad y frecuencia:** P0 · 7/16 valoraron que «lo que compromete pasa por una persona» (Bahía, Tamarugal, Las Tranqueras, Nexo, Maitén, Rauco, Vértice); el defecto es del contraste con el código.
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un relato que termina en `revision`, `pedir_datos` o «no lo cubre» crea una tarea visible en `/agenda` con responsable y vencimiento; vencida sin resultado, genera una alerta; cerrar la tarea exige un resultado y queda en la traza con su autor; `/indicadores` puede calcular `urgencias_no_detectadas` sobre una muestra auditada; prueba en `test/`.
- **Dependencias:** ninguna. Es previo a H-05.
- **Estado:** pendiente.

#### H-05 · Una declaración de mal uso o un «fuera de plazo» niega la visita aunque haya riesgo

- **Problema:** basta que la IA extraiga del relato una de las cuatro señales de mal uso (no ventila, intervención del propietario, falta de mantención, daño accidental) que aplique a la partida, o que la fecha calculada quede fuera de plazo, para que el caso quede como «no lo cubre la garantía», sin visita. No importa la partida ni el riesgo: aplica a estructura, impermeabilización y agua y desagües, no solo a la humedad con hongos. En vivienda social y zonas lluviosas, la condensación puede ser un defecto de diseño (puentes térmicos, entretechos), y una fecha mal cargada deja fuera de plazo un caso vigente (H-49). El oferente afirmó lo contrario sobre los hongos en dos reuniones.
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «si el agente le dice a un vecino "es mal uso" y el problema era de diseño, me meto en una pelea con el comité y con el SERVIU»
  - **Grupo Habitacional Raulí**, reflexión: «Si el agente da un consejo de ventilar a una casa con el problema de diseño del entretecho, como pasó en Los Copihues, lo van a usar en mi contra.»
  - **Inmobiliaria Vértice Austral**, reflexión: «el cierre dice "mal uso", el sistema legitima con apariencia de datos algo que está en litigio»
  - **Bahía Tranquila Inmobiliaria**, conversación: «Mayormente humedad y filtraciones: sellos de ventana, terrazas, condensación. Después vienen fisuras y algunas instalaciones. Casi siempre alegan "mal mantenido" o "mal uso"».
- **Estado actual en ATALAYA:** `src/dominio/garantias.ts:409` toma las señales de mal uso de la entrada que aplican a la partida; si hay alguna, el responsable pasa a ser el propietario («Mal uso o mantención reconocidos → no lo cubre la garantía», líneas 425-430); si la fecha queda fuera de plazo, lo mismo (líneas 418-424). `correspondeVisita` (línea 468) devuelve falso en ambos casos. Las partidas sensibles aceptan señales de mal uso: `estructura` (`intervencion_propietario`, `src/datos/garantias.ts:185`), `impermeabilizacion` (línea 168) y `agua_desagues` (línea 51). En el filtro, `src/dominio/filtro.ts:223` calcula `persiste` excluyendo «presencia de hongos»: con mal uso y solo hongos, la ruta es `orientacion` (líneas 224-236); si la falla persiste, es `revision`, que tampoco llega a nadie (H-53). `src/dominio/agenda.ts:331-335` le ordena al agente «No agendes ni ofrezcas que llame un técnico». `riesgo_salud` no tiene palabras clave (`src/dominio/garantias.ts:85`). No hay prueba que cubra estos casos.
- **Brecha:** una declaración del propietario, extraída por la IA, o una fecha posiblemente mal cargada basta para negar la visita en casos con riesgo para la salud o la estructura.
- **Impacto:** riesgo para las personas (hongos en viviendas con niños o adultos mayores, fallas estructurales o filtraciones) y reputacional ante comités y SERVIU.
- **Mejora recomendada:** en estructura, humedad e impermeabilización, filtraciones y cualquier caso con riesgo declarado, una señal de mal uso o un «fuera de plazo» nunca niega la visita por sí sola: el caso va a la cola de revisión de H-53 con la señal a la vista, y el agente no dice «no lo cubre». Agregar «hongos» a `riesgo_salud`. Hacerlo regla versionada y configurable por inmobiliaria (qué partidas quedan protegidas). Pruebas nuevas en `test/`.
- **Componentes relacionados:** `src/dominio/filtro.ts`, `src/dominio/garantias.ts`, `src/datos/garantias.ts`, `src/dominio/agenda.ts`, `src/datos/reglas.ts`, `agent/prompt.md`.
- **Prioridad y frecuencia:** P0 · 3/16 (Raulí, Vértice, Bahía). Poco frecuente, pero afecta salud y estructura y es una corrección chica.
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** un relato con hongos y «no ventilo» produce una tarea de revisión (H-53) o una visita, nunca `orientacion` con «no lo cubre»; lo mismo para una fisura en estructura con «yo saqué un muro» y para una filtración fuera de plazo; la lista de partidas protegidas aparece versionada en `/gobernanza`; pruebas en `test/` que fallan con el código actual.
- **Dependencias:** H-53 (sin cola de revisión, mandar a revisión no llega a nadie).
- **Estado:** pendiente.

#### H-20 · Emergencias fuera de horario: solo el gas tiene protocolo

- **Problema:** una filtración activa un viernes en la noche sube la urgencia y abre un incidente, pero no alerta a una guardia. Solo la fuga de gas activa el protocolo con acuse y respaldo, y ese protocolo no se importa: con datos reales es `null` y escala a una persona. Una caldera que no enciende en invierno a -8 °C queda en urgencia media. Y sin Twilio probado no sale ningún aviso.
- **Origen:** necesidad_operacional_no_considerada (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, reflexión: «Me convertiría en el WhatsApp de emergencia con otro nombre si no hay turno definido.»
  - **Inmobiliaria Las Tranqueras S.A.**, conversación: «Un sábado a las 15:00 nadie contestó. ¿Qué hace ATALAYA con una emergencia fuera de horario? ¿Quién recibe la alerta y cómo se asegura de que alguien la tome?»
  - **Inmobiliaria Vértice Austral**, reflexión: «el sistema registraría 14 casos de gas como emergencia, pero la capacidad de Termogas (2 técnicos) sigue igual»
  - **Inmobiliaria Quebrada Verde**, reflexión: «¿quién del equipo ve el caso el lunes y qué pasa con una emergencia real, como una filtración un sábado en la noche?»
- **Estado actual en ATALAYA:** `src/transporte/incidencias.ts:127-128` dice que «el protocolo de gas no se importa todavía»; con datos importados `protocolo_gas: null` (línea 165). `alRegistrar` solo trata gas y agua activa. `src/dominio/garantias.ts` (`RIESGOS`, `urgenciaPorReglas`) no tiene «sin calefacción», `riesgo_salud` no tiene palabras clave, y no considera mes ni zona. Las importaciones `responsables` y `turnos` existen (`src/dominio/importacion.ts`). `src/dominio/agenda.ts:33-35`: el sábado solo hay bloques a las 9 y 11.
- **Brecha:** el protocolo con acuse no se puede cargar ni cubre agua activa o calefacción.
- **Impacto:** riesgo para personas y la promesa «atiende 24/7» sin nadie que tome el caso; deja constancia escrita de que se avisó y nadie respondió.
- **Mejora recomendada:** importar protocolos por CSV; extender el acuse con respaldo a agua activa y corte de suministro; agregar «sin calefacción» como riesgo alto condicionado por zona y meses (regla versionada). Decir claro que la capacidad del contratista no se resuelve con software y mostrar la alerta de dotación como apoyo para negociar. La inmobiliaria debe definir quién está de turno. **Regla P0:** no atender fuera de horario a propietarios reales (ni con voz ni por escrito) hasta que existan avisos reales con acuse y respaldo para las emergencias; mientras tanto, el piloto opera solo en horario hábil o el agente deriva toda emergencia al número de turno que ya tiene la empresa. No vender 24/7 hasta entonces.
- **Componentes relacionados:** `src/transporte/incidencias.ts`, `src/dominio/incidentes.ts`, `src/transporte/guardia.ts`, `src/dominio/garantias.ts`, `src/dominio/importacion.ts`, `src/dominio/salida.ts`.
- **Prioridad y frecuencia:** P1 el desarrollo; P0 la regla de no atender fuera de horario sin avisos con acuse · 8/16 (Bahía, Vértice, Integra, Andes, Las Tranqueras, Quebrada Verde, Rauco, Renta Viva). Vértice valoró el «gas como emergencia siempre», que solo vale con olor o fuga (sección 1).
- **Esfuerzo estimado:** S la regla P0; M el desarrollo.
- **Criterios de aceptación:** mientras no haya avisos con acuse, el modo piloto fuera de horario no atiende o deriva al número de turno, y eso se ve en `/gobernanza`; un protocolo importado por CSV activa avisos con acuse; una filtración activa fuera de horario alerta a la guardia de turno y escala al respaldo si no hay acuse en 10 minutos (valor por defecto, regla versionada); «la caldera no enciende» en julio en un proyecto marcado como zona fría da urgencia alta; prueba real con Twilio.
- **Dependencias:** H-06, H-12, H-10 (salida por SMS o WhatsApp).
- **Estado:** pendiente.

#### H-47 · El agente le cuenta al propietario la discusión con la constructora

- **Problema:** Maitén tiene como línea roja que el propietario no vea las disputas de responsabilidad. El propietario no entra a la traza, pero el agente recibe instrucciones de decirle que la reparación la atiende la empresa que instaló, que la constructora tiene que aceptarla, y recibe el texto «La constructora declinó esta solicitud».
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Maitén**, conversación: «Que quede escrito que el propietario nunca ve la traza interna ni las disputas de responsabilidad con la constructora. Es una línea roja para nosotros.»
  - **Inmobiliaria Maitén**, reflexión: «el propietario nunca ve la traza interna ni las disputas»
- **Estado actual en ATALAYA:** `src/transporte/coordinador.ts` (`para_decir`): «esa parte la atiende {empresa} a través de la constructora… La constructora tiene que aceptarla». `src/dominio/constructora.ts:355-356`: «La constructora declinó esta solicitud: el caso volvió a postventa». `/traza` solo es privada con Access activo (`src/dominio/acceso.ts`). Además, cuando el reclamo cae en un foco, el agente le dice al propietario que hay casos parecidos que se revisan en conjunto (`src/dominio/tools.ts:48-58`, `avisoParaCliente`), con focos armados también sobre el `HISTORIAL` ficticio (H-03).
- **Brecha:** los textos al residente nombran empresas y el estado de la discusión.
- **Impacto:** fricción con la constructora y con el propietario; contradice lo que se promete.
- **Mejora recomendada:** mensajes neutros configurables por inmobiliaria («lo estamos coordinando y te avisamos»), sin nombrar empresas ni estados de la solicitud. Que el aviso de foco al propietario sea configurable por inmobiliaria y venga apagado por defecto: decirle a un vecino que hay otros casos parecidos puede alimentar un reclamo colectivo (inferencia del redactor, no lo dijo un comprador; Raulí sí teme una demanda colectiva). Prueba de conversación que lo verifique.
- **Componentes relacionados:** `src/transporte/coordinador.ts`, `src/dominio/constructora.ts`, `agent/prompt.md`, `test/sin-promesas.test.ts`.
- **Prioridad y frecuencia:** P2 · 1/16 (Maitén).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** con la opción activa, ningún `para_decir` contiene el nombre de la empresa ni «declinó»; con el aviso de foco apagado, `registrar-reclamo` no menciona casos parecidos aunque haya un foco; prueba en `test/`.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-48 · Frases del agente en casos sensibles y manual genérico

- **Problema:** lo que el agente dice en vivo lo gobierna el prompt; las pruebas cubren los textos guía, no la voz. En filtraciones, humedad o estructura, una frase puede sonar a compromiso o a causa. Orienta con fichas genéricas de la CChC, no con el manual de cada proyecto, y nadie sabe cómo se comporta con acento, ruido, mala señal o una persona mayor enojada.
- **Origen:** funcionalidad_faltante (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Faro Sur**, conversación: «Si a un propietario con una filtración le dice algo que suene a compromiso o a causa, eso es una declaración de la empresa.»
  - **Inmobiliaria Vértice Austral**, reflexión: «Usa una base genérica del manual CChC 2022, no el manual de nuestros proyectos.»
  - **Lumen Desarrollos**, reflexión: «la diferencia entre "orientar" y "no decir nada útil" es delgada, y eso se nota»
  - **Rauco Viviendas**, reflexión: «No sé cómo se comporta el agente con una persona mayor que habla despacio, mezcla temas y se enoja.»
- **Estado actual en ATALAYA:** 58 fichas fijas en `src/conocimiento/fichas-*.ts` con búsqueda en `src/conocimiento/buscar.ts`; sin importación del manual por proyecto. `test/sin-promesas.test.ts` cubre los `para_decir`. `src/dominio/guardian.ts` controla acciones y topes, no frases. `/llamada?prueba` simula sin ElevenLabs.
- **Brecha:** no hay modo restringido por partida o riesgo, ni manual propio, ni pruebas con audio real.
- **Impacto:** riesgo legal en clientes defensivos (post SERNAC) y calidad desconocida en voz.
- **Mejora recomendada:** modo «solo registra y deriva» activable por partida o riesgo como regla versionada; importación de fichas propias por proyecto (manual de uso de la Ley 21.442); sesión de pruebas con voces reales (adultos mayores, ruido) como parte de H-06. Ajustar el pitch: no prometer «diagnóstico». No hacer que el agente distinga causas estructurales (sección 7).
- **Componentes relacionados:** `agent/prompt.md`, `src/conocimiento/buscar.ts`, `src/conocimiento/tipos.ts`, `src/dominio/guardian.ts`, `src/datos/reglas.ts`.
- **Prioridad y frecuencia:** P2 · 6/16 (Faro Sur, Quebrada Verde, Vértice, Lumen, Bahía, Rauco).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** con el modo activo para «estructura», la herramienta `consultar-manual` no se ofrece y el agente usa solo frases de registro y derivación; se importa un manual de proyecto y sus fichas aparecen en la búsqueda; existe un informe de al menos 20 llamadas reales de prueba (al menos 5 con adultos mayores y 5 con ruido o mala señal) que se aprueba si en ninguna el agente promete plazo, cobertura o causa, en todas queda el reclamo con la unidad correcta o se deriva a una persona, y ninguna emergencia se registra sin la ruta `emergencia`. La calidad de la extracción se mide aparte (H-56).
- **Dependencias:** H-06 para las pruebas de audio.
- **Estado:** pendiente.

#### H-56 · No se ha medido qué tan bien extrae la IA la partida, el riesgo y el mal uso

- **Problema:** «decide con reglas, no con IA» es cierto solo a medias: las reglas deciden a partir de lo que la IA extrae del relato. La partida que propone la IA define el plazo de garantía (3, 5 o 10 años) y quién responde; las señales de mal uso pueden negar la visita (H-05); y parte de los riesgos también viene de la IA, porque `riesgo_salud` no tiene palabras clave de respaldo. Nadie sabe con qué frecuencia la IA se equivoca en cada uno, ni cuántas emergencias se le escapan. Las 372 pruebas cubren textos guía y reglas, no la extracción.
- **Origen:** funcionalidad_faltante (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «Ellos dicen que hay reglas, pero no vi cómo se mide el falso negativo.»
  - **Inmobiliaria Tamarugal**, reflexión: «No me vendan "IA". Muéstrenme casos reales y métricas.»
  - **Inmobiliaria Maitén**, reflexión: «Muestren cómo falla: casos ambiguos, fotos dudosas, propietario que miente o se enoja.»
  - **Grupo Faro Sur**, reflexión: «Las 372 pruebas cubren textos guía, no lo que el modelo dice en vivo por voz.»
- **Estado actual en ATALAYA:** la tool `registrar-reclamo` recibe `partida`, `categoria`, señales de mal uso y descripción desde el agente (`src/dominio/tools.ts`, `src/dominio/agenda.ts`); `src/dominio/garantias.ts` decide con eso. `RIESGOS` tiene palabras clave para filtración, electricidad, gas y seguridad, pero `riesgo_salud: []` (`src/dominio/garantias.ts:85`). Sin partida aplica 10 años y se pide confirmar. No hay un conjunto de relatos etiquetados ni métricas de extracción en `test/`.
- **Brecha:** no hay medición de la extracción ni umbral aceptable de error.
- **Impacto:** una partida mal elegida cambia el plazo y el responsable sin que nadie lo note; un falso negativo en emergencias es un riesgo para personas. Es lo que piden los compradores más técnicos antes de creer en las reglas.
- **Mejora recomendada:** armar un conjunto de al menos 200 relatos anonimizados o sintéticos realistas, etiquetados a mano (partida, riesgo, señales de mal uso), con un tramo de casos ambiguos; correr la extracción con el modelo configurado y publicar una matriz de confusión por partida, riesgo y mal uso; fijar un umbral de falsos negativos para emergencias (por defecto, ninguno en el conjunto) y repetir la medición en cada cambio de prompt o modelo. Cuando un cliente lo permita, prueba retrospectiva con su historial (lo pide Renta Viva). H-48 mide la voz; esto mide la extracción.
- **Componentes relacionados:** `src/dominio/garantias.ts`, `src/dominio/tools.ts`, `src/dominio/agenda.ts`, `agent/prompt.md`, `test/`.
- **Prioridad y frecuencia:** P1 · 6/16 (Las Tranqueras, Tamarugal, Maitén, Renta Viva, Lumen, Faro Sur).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** existe el conjunto etiquetado y un script que reporta precisión y exhaustividad por partida, riesgo y señal de mal uso; el informe está en `docs/` con fecha, modelo y versión del prompt; ninguna emergencia del conjunto queda sin ruta `emergencia`; el script corre antes de cada despliegue que cambie el prompt o el modelo.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-49 · Reglas de garantía sin validación legal y con datos frágiles

- **Problema:** «decide con reglas, no con IA» genera confianza, pero no queda claro quién escribió las reglas del art. 18, quién responde si una cobertura preliminar sale mal ni cómo se adaptan. La columna `entrega` del CSV significa en realidad inscripción en el Conservador, y una fecha mal cargada pero con formato válido no se detecta.
- **Origen:** mal_comunicado (secundario: dificultad_de_implementacion).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Quebrada Verde**, reflexión: «Después de lo de Los Algarrobos no puedo aceptar ninguna regla de garantía sin que la revise nuestro abogado.»
  - **Nexo Hábitat**, reflexión: «Necesito saber quién revisó esas reglas, probablemente con un abogado nuestro, y cómo las ajustaríamos sin depender de ellos.»
  - **Rauco Viviendas**, reflexión: «Si Macarena se equivoca en una inscripción, el sistema avisa fila por fila, pero si la fecha está mal y es válida, nadie lo nota.»
  - **Andes Corporativo**, reflexión: «Haría falta separar con claridad qué decide cada capa y que quede en la traza.»
- **Estado actual en ATALAYA:** 11 partidas fijas en `src/datos/garantias.ts`; cálculo en `src/dominio/garantias.ts` con el texto de la regla en la decisión; sin partida aplica 10 años. El esquema `unidades` llama `entrega` a la fecha que el dominio usa como inscripción. Solo se valida formato. La traza distingue `agente_ia` de `regla` y cita la versión (`src/dominio/traza.ts`); las reglas operativas se versionan en `/gobernanza` (`src/dominio/reglas.ts`).
- **Brecha:** no hay documento de reglas para el abogado del cliente ni validaciones de coherencia.
- **Impacto:** objeción legal y errores silenciosos de vigencia.
- **Mejora recomendada:** documento de reglas de garantía para revisión del abogado del cliente; renombrar la columna a `inscripcion_cbr` (aceptando `entrega` como alias); validar coherencia (inscripción posterior a recepción, no futura). Mostrar `/traza` y `/gobernanza` con un caso. No hacer editables las partidas legales: lo configurable es el mapeo partida → subcontratista → técnico, que ya existe.
- **Componentes relacionados:** `src/datos/garantias.ts`, `src/dominio/garantias.ts`, `src/dominio/importacion.ts`, `src/dominio/traza.ts`, `src/paginas/gobernanza.ts`.
- **Prioridad y frecuencia:** P2 · 7/16 (Andes, Pehuén, Tamarugal, Nexo, Las Tranqueras, Quebrada Verde, Rauco).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe `docs/reglas-garantia.md` legible para un abogado; un CSV con inscripción anterior a la recepción da error en esa fila; la columna nueva funciona y la vieja sigue aceptada.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

### 5.7 Implementación y cambio organizacional

#### H-03 · Técnico simulado e historial ficticio activos fuera del demo

- **Problema:** si nadie tiene `/tecnico` abierto, el sistema simula que el técnico contesta y acepta, en cualquier modo. Peor: con un equipo importado, `/tecnico?id=<id real>` responde 404, porque se valida contra el equipo del demo, así que un técnico real nunca queda «en línea» y **toda** consulta sale simulada y aceptada. El historial ficticio alimenta en cualquier modo el panel, los patrones (que el agente usa para decirle al propietario que hay casos parecidos y que la ficha del técnico usa como antecedente), las retenciones y los contactos proactivos. Quedan otros restos del demo activos: el correo de la constructora y el del ejecutivo son constantes de demo.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `corregir`.
- **Evidencia:**
  - **Inmobiliaria Vértice Austral**, conversación: «Un compromiso por escrito de desactivar la simulación del técnico antes de empezar.»
  - **Rauco Viviendas**, reflexión: «Un caso dado por agendado que no lo está es justo el tipo de cosa que termina en la radio.»
  - **Inmobiliaria Maitén**, reflexión: «Un panel que hoy mezcla historial ficticio con datos reales es una trampa si se usa sin limpiar.»
- **Estado actual en ATALAYA:**
  - Simulación: `src/dominio/consultas.ts:226`: `simulada: !(await this.tieneTelefono(...))`, sin condición de modo. El id `todos` cuenta como conectado para cualquier técnico (`src/dominio/consultas.ts:204-209`).
  - Validación contra el demo: `/api/tecnico?id=` y `/api/tecnico/prueba` usan `tecnicoConocido`, que compara con `EQUIPO` de `src/datos/demo.ts` (`src/index.ts:84-86, 180 y 227`); un técnico importado recibe 404.
  - Historial ficticio: `src/transporte/agenda-do.ts:326, 337-340 y 611` suman `HISTORIAL` a panel, patrones y retenciones; `src/transporte/proactivo.ts:61` también lo recorre. El aviso de foco que el agente le da al propietario (`src/dominio/tools.ts:48-58`) sale de esos patrones.
  - Constantes de demo en uso: el correo de solicitud a la constructora va a `CORREO_CONSTRUCTORA` (`src/transporte/coordinador.ts:6,171`); la alerta de 24 horas, a `ejecutivo@postventa.example` (`src/transporte/coordinador.ts:456`, H-11). Los contratos de retención son ficticios (`src/datos/retenciones.ts`).
  - Restos latentes, hoy sin efecto porque quien llama pasa el valor real: el dominio `postventa.example` como valor por defecto en `src/transporte/agenda-do.ts:476,520` (se llama con `url.host`) y `EQUIPO` como valor por defecto en `src/transporte/chat-do.ts:25,64,94` (se llama con el catálogo vigente). Conviene quitarlos para que un llamado futuro no caiga en el demo.
  - Modo: el modo inicial es `demo` (`src/dominio/gobernanza.ts:124`), y en `demo` se usa el catálogo de demo aunque se haya importado uno real (`src/transporte/catalogo-vivo.ts`). Importar no cambia el modo.
- **Brecha:** lo simulado y lo ficticio no dependen del modo `demo`, y la validación de técnicos ignora el catálogo importado.
- **Impacto:** el primer piloto real mostraría visitas aceptadas que nadie confirmó y cifras inventadas; la línea base queda viciada.
- **Mejora recomendada:** condicionar la simulación, `HISTORIAL` y los contratos ficticios al modo `demo` (o al catálogo de demo); validar `/tecnico` contra el catálogo vigente; reemplazar `CORREO_CONSTRUCTORA` y `ejecutivo@postventa.example` por datos importados y, si faltan, dejar una tarea, no un envío a un dominio de demo; quitar los valores por defecto de demo. Al importar un catálogo real, `/activacion` debe advertir que no se usa mientras el modo siga en `demo` y ofrecer el cambio (con las condiciones de H-54). Corregirlo antes de la próxima demo en vez de declararlo pendiente.
- **Componentes relacionados:** `src/dominio/consultas.ts`, `src/transporte/agenda-do.ts`, `src/transporte/proactivo.ts`, `src/datos/historial.ts`, `src/datos/retenciones.ts`, `src/dominio/gobernanza.ts`.
- **Prioridad y frecuencia:** P0 · 9/16 (Vértice, Raulí, Rauco, Renta Viva, Faro Sur, Quebrada Verde, Maitén, Nexo, Las Tranqueras).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** en modo observación o piloto, una consulta sin técnico conectado queda esperando y vence según su plazo, sin respuesta simulada; con un equipo importado, `/tecnico?id=<id real>` funciona y ese técnico queda en línea; el panel, los patrones y las retenciones con catálogo importado no contienen casos de `HISTORIAL`; ningún envío fuera de `demo` va a un dominio `.example`; prueba en `test/` por modo.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-25 · Diseño del piloto: línea base, criterios y valor medible

- **Problema:** ninguna empresa mide hoy sus tiempos por etapa ni salió con una hipótesis de ahorro. Un piloto solo de voz en un conjunto que escribe puede concluir mal. Unas empresas evitan proyectos en litigio y otras eligen justo ese. El modo observación exige revisar cada caso en los peaks de invierno o de entregas, y nadie sabe quién aprueba si el responsable no está.
- **Origen:** dificultad_de_implementacion (secundario: mal_comunicado).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, reflexión: «Con un piloto de solo voz podría ver casi nada y concluir mal que "el sistema no sirve".»
  - **Inmobiliaria Puerto Alegre**, conversación: «el documento debe incluir cómo se mide el uso (casos ingresados por ATALAYA frente a los que siguen entrando por correo, y minutos diarios de la coordinadora) y con qué cifra concluimos que no funciona.»
  - **Inmobiliaria Quebrada Verde**, reflexión: «Mejoran el registro y la primera atención, pero no el tiempo de visita ni de cierre. Díganlo, y propongan una métrica concreta para el piloto.»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Tendría que decidir quién del equipo revisa los casos y los aprueba, sobre todo cuando yo no esté.»
- **Estado actual en ATALAYA:** `src/dominio/indicadores.ts` entrega indicadores con período, numerador y denominador. `docs/producto.md` describe la activación (observación en la semana 1, piloto en la 2 o 3). Los modos están en `src/dominio/gobernanza.ts`; las emergencias no pasan por la cola de aprobación (`src/dominio/incidentes.ts`). No hay plantilla de piloto ni suplencia del aprobador. La priorización de la cola de aprobación en peaks se trata aparte (H-58).
- **Brecha:** falta una plantilla de piloto con línea base, hipótesis por perfil y criterios de éxito y de salida.
- **Impacto:** un piloto técnicamente sano puede terminar sin conclusión o con una equivocada.
- **Mejora recomendada:** plantilla escrita: línea base manual de 2 a 4 semanas; conteo por canal (cuánto entra por ATALAYA y cuánto por fuera); hipótesis medible por perfil (llamadas perdidas recuperadas, vencimientos detectados, días de respuesta de la constructora, reaperturas) y lo que **no** mejora (días hasta la visita y el cierre); umbral de fracaso; fuera de peaks; sin litigio activo; quién aprueba y su suplente. Agregar suplencia del aprobador en permisos.
- **Componentes relacionados:** `docs/producto.md`, `src/dominio/indicadores.ts`, `src/dominio/gobernanza.ts`.
- **Prioridad y frecuencia:** P1 · 14/16 (Raulí, Vértice, Lumen, Bahía, Pehuén, Integra, Andes, Nexo, Puerto Alegre, Las Tranqueras, Maitén, Renta Viva, Quebrada Verde, Rauco).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe `docs/plantilla-piloto.md` con esos campos; cada propuesta de piloto la completa con cifras del cliente; `/indicadores` muestra el conteo por canal de origen.
- **Dependencias:** H-03; el conteo por canal depende de H-01.
- **Estado:** pendiente.

#### H-26 · Carga para el equipo, adopción y temor a ser fiscalizados

- **Problema:** los equipos están al límite y el piloto agrega pantallas (`/agenda`, `/constructora`, `/incidentes`, `/chat`, `/cierre`). Herramientas anteriores murieron porque nadie las llenó. Coordinadores, técnicos y un sindicato pueden leer el cierre auditado como vigilancia; la persona clave (Gladys, Jessica, los inspectores) puede sentirlo como reemplazo.
- **Origen:** necesidad_operacional_no_considerada (secundario: experiencia_de_uso).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Vértice Austral**, conversación: «Si me suma otra bandeja que revisar, me quita carga por un lado y me la pone por otro.»
  - **Inmobiliaria Maitén**, conversación: «Mi gente ya teme que esto sea para fiscalizarlos.»
  - **Renta Viva**, conversación: «Que quede escrito en el alcance que la pantalla de cierre es para la calidad del dato, no para controlarlos.»
  - **Inmobiliaria Quebrada Verde**, reflexión: «El riesgo mayor en nuestra empresa es que nadie lo llene, no que falle la tecnología.»
  - **Andes Corporativo**, reflexión: «mi equipo ya está al límite. No quiero sumar una bandeja más.»
  - **Grupo Integra Ciudad**, reflexión: «Si les "carga pega", lo boicotean.»
- **Estado actual en ATALAYA:** el trabajo está repartido en varias páginas (`src/transporte/operacion-rutas.ts`). El panel mide acierto del agente, fallas por partida y subcontratista (`src/dominio/panel.ts`), sin métricas por técnico; cada cierre guarda quién cerró (`src/dominio/cierre.ts`). No hay plan de adopción ni de capacitación en `docs/`.
- **Brecha:** no hay bandeja única de pendientes ni plan de adopción.
- **Impacto:** el riesgo de fracaso es organizacional, no técnico.
- **Mejora recomendada:** en cada piloto, definir qué se deja de hacer (el Excel técnico, por ejemplo) y medir los minutos diarios que cuesta; una vista única de «mis pendientes» que junte tareas, solicitudes y cierres; dejar por escrito qué mide y qué no mide el panel y no agregar rankings por persona; diseñar con la persona que opera desde el inicio. No vender ahorro de carga que no está demostrado (Lumen).
- **Componentes relacionados:** `src/paginas/agenda.ts`, `src/dominio/panel.ts`, `src/dominio/tareas.ts`, `docs/producto.md`.
- **Prioridad y frecuencia:** P1 · 16/16 (Vértice, Bahía, Lumen, Puerto Alegre, Maitén, Nexo, Las Tranqueras, Quebrada Verde, Rauco, Faro Sur, Renta Viva, Tamarugal, Raulí, Integra, Pehuén, Andes).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** cada propuesta de piloto trae un plan de adopción de una página con cinco campos llenos: quién opera (con nombre), qué tarea actual se deja de hacer, cuántos minutos diarios se esperan, quién reemplaza a esa persona cuando no está y qué se le dice al equipo sobre lo que mide el panel; una vista de pendientes reúne tareas, solicitudes y cierres; la documentación declara que no hay métricas por técnico; el piloto reporta cada semana los minutos diarios del equipo.
- **Dependencias:** H-25.
- **Estado:** pendiente.

#### H-32 · Trabajo en terreno sin conexión

- **Problema:** técnicos en blocks sin señal, subterráneos, salas de máquinas, zonas rurales o Punta Arenas en invierno no pueden cerrar ni subir fotos. Dos empresas ya abandonaron herramientas por eso.
- **Origen:** limitacion_tecnica_o_integracion.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «¿Esto lo va a usar un técnico en terreno en un block de Lampa sin señal?»
  - **Inmobiliaria Vértice Austral**, conversación: «sin offline para Rodrigo, hoy no me sirve para Punta Arenas en invierno.»
  - **Renta Viva**, conversación: «Y las páginas web para el técnico: ¿qué pasa en un subterráneo sin señal? Ya nos quemamos con una app que se caía offline.»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Con una orden impresa o dictada que le pasemos nosotros, él queda igual que ahora, y a mí me preocupa eso.»
- **Estado actual en ATALAYA:** `src/paginas/conexion-script.ts` mantiene una cola de envíos en memoria mientras la página siga abierta (`docs/robustez.md`); `/cierre` no la incluye. No hay service worker ni almacenamiento local de cierres. La orden se imprime o descarga en `.md`, `.json` e `.ics` (`src/paginas/orden.ts`).
- **Brecha:** el cierre y las fotos requieren señal en el momento.
- **Impacto:** condición para Vértice y Faro Sur; mitigable eligiendo un proyecto con señal.
- **Mejora recomendada:** PWA mínima solo para `/cierre` y sus fotos: guarda en el navegador con la hora del dispositivo y sincroniza al volver la señal, registrando ambas horas. No construir una app nativa de field service ni integrar Procore (sección 7). Para el celular simple de don Lucho, la salida es voz o SMS, no una app.
- **Componentes relacionados:** `src/paginas/cierre.ts`, `src/paginas/cierre-script.ts`, `src/paginas/conexion-script.ts`, `src/paginas/chat-script.ts`.
- **Prioridad y frecuencia:** P2 · 9/16 (Raulí, Vértice, Tamarugal, Andes, Pehuén, Las Tranqueras, Renta Viva, Faro Sur, Rauco).
- **Esfuerzo estimado:** L.
- **Criterios de aceptación:** en modo avión se completa un cierre con dos fotos, se recarga la página y, al volver la red, el cierre llega con la hora del dispositivo y la de recepción.
- **Dependencias:** H-16.
- **Estado:** pendiente.

#### H-45 · Registrar todo expone a la propia empresa y a actores con poder

- **Problema:** lo que más quieren medir (días de la constructora, cierres falsos, reincidencia del subcontratista) expone primero al comprador o a parientes de los dueños: cifras infladas reportadas al directorio, una constructora relacionada del cuñado o del primo, un contratista que sería a la vez usuario y fiscalizado. Además, registrar lo que el propietario «declara» puede usarse contra la empresa en un litigio abierto. Casi todo aparece en las reflexiones privadas; en las reuniones solo asomó (Vértice: no quiere registros nuevos sin saber cómo se usan).
- **Origen:** problema_usuario_o_responsable_mal_definido (secundario: necesidad_operacional_no_considerada).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, reflexión: «Un sistema con línea de tiempo y reincidencia lo deja a la vista. Eso es lo que más me conviene y a la vez lo que más me da miedo, porque me pone en evidencia a mí primero.»
  - **Inmobiliaria Vértice Austral**, reflexión: «Es técnicamente un beneficio para mí, pero políticamente es dinamita, porque es cuñado de Matías.»
  - **Rauco Viviendas**, reflexión: «Si Rodrigo se entera de que estoy midiendo cuánto se demoran, me va a caer encima.»
  - **Inmobiliaria Vértice Austral**, conversación: «no quiero generar registros nuevos sin saber cómo se usan»
  - **Inmobiliaria Maitén**, reflexión: «si el sistema hace visible que el inspector cierra como "mal uso" sin justificación, tengo una conversación incómoda con él, y debo estar preparada.»
- **Estado actual en ATALAYA:** la traza es append-only (`src/dominio/traza.ts`) y los hechos se etiquetan declarado, comprobado o inferido (`src/dominio/filtro.ts`); los indicadores muestran numerador y denominador sin filtros (`src/dominio/indicadores.ts`). Con Access, la constructora no entra a `/panel` ni a `/traza` (`src/dominio/acceso.ts`).
- **Brecha:** no es un problema de código y no debe mitigarse ocultando datos; falta un enfoque de venta y de adopción.
- **Impacto:** rechazo silencioso de pilotos técnicamente sanos.
- **Mejora recomendada:** explicar: recomendar pilotos sin litigio activo (advertirlo a Bahía, que eligió el edificio en litigio); que los indicadores nuevos partan como línea base y no como sanción; presentarle a la constructora lo que gana (solicitudes justificadas, causa confirmada que la protege del «mal uso», menos visitas devueltas); indicadores de tiempos de la constructora visibles solo para jefatura (H-36). Pedir opinión legal sobre qué se registra en proyectos en litigio.
- **Componentes relacionados:** `src/dominio/traza.ts`, `src/dominio/indicadores.ts`, `src/dominio/acceso.ts`, `src/paginas/constructora.ts`.
- **Prioridad y frecuencia:** P2 · 15/16 (todas salvo Lumen).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe `docs/que-gana-la-constructora.md` (una página); `oferente/dossier.md` y el guion de demo recomiendan explícitamente pilotear en proyectos sin litigio activo; `docs/plantilla-piloto.md` (H-25) trae la cláusula «los indicadores del piloto son línea base y no se usan para sancionar»; existe la consulta legal sobre qué registrar en proyectos en litigio, con su respuesta archivada.
- **Dependencias:** H-25, H-36.
- **Estado:** pendiente.

#### H-57 · Nadie se entera si el agente, las tools o el Worker fallan

- **Problema:** si el agente de ElevenLabs no responde, si las tools fallan o si el Worker cae, nadie del equipo ni del proveedor se entera hasta que un propietario reclama. `/salud` existe para un monitor externo, pero no hay ningún monitor configurado ni alerta definida, ni quién la recibe. H-06 y H-33 tratan el respaldo telefónico (que la llamada no se pierda); esto trata la detección.
- **Origen:** necesidad_operacional_no_considerada (secundario: dificultad_de_implementacion).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Quebrada Verde**, reflexión: «Se cae el agente un fin de semana largo, justo como pasó con el Access. ¿Quién avisa, quién responde, qué se pierde?»
  - **Inmobiliaria Pehuén Sur**, reflexión: «No me dijeron qué pasa si se cae internet o el sistema»
  - **Rauco Viviendas**, reflexión: «Si falla en un fin de semana sin nadie en Chile, nos quedamos sin atención justo cuando llueve.»
  - **Bahía Tranquila Inmobiliaria**, conversación: «¿Y quién responde si se cae el sistema en plena temporada?»
- **Estado actual en ATALAYA:** `GET /salud` (`src/transporte/mantenimiento.ts`, `src/index.ts`) responde modo, catálogo, pausa y próxima tarea sin datos personales; `docs/producto.md:219` dice que «se conecta a un monitor externo» (Cloudflare Health Checks, UptimeRobot o similar), pero no hay uno configurado ni documentado por instalación. Los fallos de tools se registran en logs JSON (`src/index.ts`) y en el guardián, sin alerta. No hay conteo de tools fallidas ni de llamadas sin reclamo.
- **Brecha:** no hay monitor, umbral, destinatario ni procedimiento ante una caída.
- **Impacto:** una caída de fin de semana se descubre el lunes por los reclamos de los propietarios; en un piloto con voz, el agente puede decir que registró un caso que no quedó.
- **Mejora recomendada:** monitor externo sobre `/salud` cada 5 minutos con aviso a dos personas con nombre (una del proveedor y una del cliente); alerta cuando en una hora hay tools fallidas o llamadas terminadas sin reclamo ni derivación; un procedimiento de una página («qué hacer si se cae») que diga quién responde y cómo se recuperan los casos perdidos. Es parte de la instalación (`pnpm run alta`), no un desarrollo grande.
- **Componentes relacionados:** `src/transporte/mantenimiento.ts`, `src/index.ts`, `src/dominio/guardian.ts`, `docs/producto.md`, `docs/robustez.md`.
- **Prioridad y frecuencia:** P1 (imprescindible en un piloto con voz) · 4/16 (Quebrada Verde, Pehuén, Rauco, Bahía).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** cada instalación tiene un monitor externo configurado y documentado; una caída simulada de `/salud` avisa a las dos personas en menos de 10 minutos; forzar tres fallas de una tool en una hora genera una alerta; existe el procedimiento escrito.
- **Dependencias:** ninguna; si el aviso sale por correo, usa H-12.
- **Estado:** pendiente.

#### H-58 · Picos de temporada: la cola de aprobación no prioriza por urgencia

- **Problema:** en modo observación una persona aprueba cada salida. En invierno o en temporada de entregas llegan decenas de casos por día (Pehuén tuvo 47 en dos semanas de junio de 2025; Raulí, 4.000 solicitudes en cuatro meses), y nadie sabe cómo se priorizan los urgentes ni qué pasa si el aprobador no está. Las emergencias no pasan por la cola, pero lo urgente sin riesgo inmediato sí.
- **Origen:** necesidad_operacional_no_considerada.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Pehuén Sur**, reflexión: «No sé si el agente aguanta ese volumen ni cómo se priorizan los urgentes.»
  - **Grupo Integra Ciudad**, reflexión: «Si se junta una ola de filtraciones, no sé qué pasa con la carga del sistema ni con la aprobación humana.»
  - **Inmobiliaria Puerto Alegre**, reflexión: «en modo observación alguien revisa cada caso. Mis coordinadoras ya van sobrepasadas.»
  - **Grupo Faro Sur**, reflexión: «Un piloto que arranque mal en junio-agosto mata el proyecto.»
- **Estado actual en ATALAYA:** los modos y el permiso `aprobar_accion` (ejecutivo y jefatura) están en `src/dominio/gobernanza.ts`; la bandeja de salida retiene en observación (`src/dominio/salida.ts`); las emergencias no pasan por la cola (`src/dominio/incidentes.ts`). No hay orden por urgencia, vencimiento por ítem ni suplente.
- **Brecha:** no hay criterio de prioridad ni plazo para lo que espera aprobación.
- **Impacto:** en un peak, lo urgente espera detrás de lo trivial y el modo observación se vuelve un cuello de botella.
- **Mejora recomendada:** ordenar la cola por urgencia y antigüedad; vencimiento por ítem (por defecto 2 horas hábiles para urgencia alta y 1 día hábil para el resto) con aviso al suplente; mostrar cuántos ítems esperan. Lo más barato sigue siendo pilotear fuera de los peaks (H-25).
- **Componentes relacionados:** `src/dominio/salida.ts`, `src/dominio/gobernanza.ts`, `src/paginas/gobernanza.ts`, `src/dominio/tareas.ts`.
- **Prioridad y frecuencia:** P2 · 5/16 (Pehuén, Integra, Puerto Alegre, Faro Sur, Raulí).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** en `/gobernanza` la cola aparece ordenada por urgencia y antigüedad; un ítem de urgencia alta sin aprobar en 2 horas hábiles avisa al suplente configurado; prueba en `test/`.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

### 5.8 Funcionalidades de valor para el negocio

#### H-31 · Faltan reportes por proyecto para directorio, SERVIU y fondo

- **Problema:** las empresas tienen presión de arriba (auditoría y provisión, fondos con indicadores a junio de 2027, informe de contingencias para marzo, SERVIU, banco). Ninguna vio un reporte por proyecto y período presentable. Falta marcar unidades subsidiadas y el CSV no trae la fecha de cierre.
- **Origen:** funcionalidad_faltante (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, reflexión: «No se habló de reportes por proyecto, ni de costo por reclamo, ni de cómo alimenta esto el cálculo de provisiones que pide el directorio.»
  - **Grupo Integra Ciudad**, conversación: «¿El caso permite marcar la unidad como subsidiada, o eso también sería un desarrollo nuevo?»
  - **Rauco Viviendas**, conversación: «Por ahora sé que piden cuántos reclamos entran, cuánto se tarda la primera respuesta y cuántos quedan cerrados.»
  - **Grupo Integra Ciudad**, reflexión: «pero no sé si da el indicador de contingencias por unidad entregada que me va a pedir el fondo en 2027.»
- **Estado actual en ATALAYA:** `src/dominio/panel.ts` agrega todos los casos; `src/dominio/indicadores.ts` calcula recurrencias, visitas devueltas, urgencias omitidas y un «costo por caso» que es de IA y voz, no de reparación. `reporteCsv` (`src/dominio/documentos.ts:340`) trae proyecto pero no fecha de cierre, aunque el cierre la guarda. El esquema `unidades` no tiene subsidio. El panel mezcla `HISTORIAL` (H-03).
- **Brecha:** no hay reporte por proyecto y período exportable, ni contingencias por unidad entregada, ni marca de subsidio.
- **Impacto:** es la señal comercial más fuerte: el comprador final es el directorio.
- **Mejora recomendada:** reporte por proyecto y trimestre, exportable e imprimible, con los indicadores existentes; fecha de cierre en el CSV; columna `subsidio` en unidades; contingencias por unidad entregada usando las unidades importadas. El formato SERVIU hay que pedirlo al SERVIU, no inventarlo. **No** prometer provisión ni exposición en UF mientras no se registren costos reales de reparación; ESG queda fuera (sección 7).
- **Componentes relacionados:** `src/dominio/panel.ts`, `src/dominio/indicadores.ts`, `src/dominio/documentos.ts`, `src/dominio/importacion.ts`, `src/paginas/panel.ts`.
- **Prioridad y frecuencia:** P2 · 12/16 (Raulí, Vértice, Lumen, Bahía, Integra, Pehuén, Tamarugal, Andes, Rauco, Faro Sur, Quebrada Verde, Las Tranqueras).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** se descarga un reporte de un proyecto y un trimestre con entradas, primera respuesta, cerrados, reincidencia y contingencias por unidad entregada; el CSV trae fecha de cierre; se puede filtrar por unidades subsidiadas.
- **Dependencias:** H-03, H-36.
- **Estado:** pendiente.

#### H-36 · Sin tiempos por etapa ni por constructora o subcontratista

- **Problema:** las empresas quieren saber cuánto demora cada tramo y cuánto responde cada constructora o subcontratista (Bordemar con 74 días, Antofagasta con 60 contra 30) para negociar o no renovar. Los datos con hora existen, pero ningún indicador los agrupa así.
- **Origen:** funcionalidad_a_mejorar (secundario: oportunidad_de_automatizacion).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Nexo Hábitat**, conversación: «Que incluya cómo se mide el antes y el después. Hoy no tenemos desglose por etapa, y sin esa línea base no vamos a poder demostrar si el piloto sirvió.»
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «Seguimiento de SLA por constructora y subcontratista, con alertas de vencimiento. Esto responde directo al caso Antofagasta.»
  - **Bahía Tranquila Inmobiliaria**, reflexión: «Control de las visitas de Costa Sur: llegada, fotos y cobro contra visitas efectivas. Eso respondería mis sospechas.»
- **Estado actual en ATALAYA:** `src/dominio/indicadores.ts` no mide respuesta de la constructora, tiempo por etapa ni tiempo de cierre. Cada paso de la solicitud tiene hora (`src/dominio/constructora.ts`) y cada evento de la traza también (`src/dominio/traza.ts`). El panel cuenta fallas por subcontratista (`src/dominio/panel.ts`). No hay registro de llegada.
- **Brecha:** faltan medianas por empresa y por etapa.
- **Impacto:** es lo que varios quieren llevar a la negociación y al directorio.
- **Mejora recomendada:** mediana de respuesta por constructora y subcontratista, tiempo por etapa (registro → derivación → aceptación → visita → cierre) y reaperturas por empresa, visibles solo para jefatura y gerencia. Verificar visitas cobradas exige evidencia en el cierre (H-14); el registro de llegada queda para después.
- **Componentes relacionados:** `src/dominio/indicadores.ts`, `src/dominio/panel.ts`, `src/paginas/indicadores.ts`, `src/dominio/acceso.ts`.
- **Prioridad y frecuencia:** P2 · 11/16 (Raulí, Vértice, Bahía, Tamarugal, Nexo, Puerto Alegre, Las Tranqueras, Maitén, Quebrada Verde, Rauco, Faro Sur).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** `/indicadores` muestra la mediana de días de respuesta por constructora con numerador y denominador; los roles constructora y técnico no lo ven.
- **Dependencias:** H-11 (respuesta registrada), H-13.
- **Estado:** pendiente.

#### H-37 · Retenciones con contratos ficticios: no se cargan los reales

- **Problema:** el cobro y la retención a subcontratistas es de lo que más interesa (14 millones rechazados en Bahía, 40 millones en garantías perdidas en Tamarugal, Termovent en Integra), y ATALAYA ya sugiere retener, cobrar o liberar. Pero los contratos son ficticios, no se pueden importar y nadie lo mostró.
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Tamarugal**, reflexión: «la vista existe, pero no se pueden cargar contratos reales y el panel mezcla datos ficticios. Es justo lo que más necesito y hoy no sirve.»
  - **Grupo Habitacional Raulí**, reflexión: «Es una de mis cinco prioridades y nadie lo conversó a fondo.»
  - **Grupo Integra Ciudad**, reflexión: «El módulo de retenciones, que "no puede cargar contratos reales". Suena a demo.»
- **Estado actual en ATALAYA:** `src/dominio/retenciones.ts` imputa costos solo con cierres confirmados como falla de construcción y sugiere retener, cobrar o liberar; existe `/retenciones` (`src/paginas/retenciones.ts`) y columnas en el CSV. Montos, porcentajes y costos están fijos en `src/datos/retenciones.ts`. El esquema `subcontratos` no tiene monto, retención ni liberación.
- **Brecha:** no hay importación de contratos ni de costos unitarios.
- **Impacto:** un diferenciador financiero que hoy parece demo.
- **Mejora recomendada:** columnas `monto`, `retencion_pct` y `liberacion` en `subcontratos` y un CSV de costos unitarios por partida; alerta antes de que venza la garantía del subcontratista. Depende de un cierre confiable: hoy una causa escrita a mano mueve plata. El cruce con facturas queda fuera (sección 7).
- **Componentes relacionados:** `src/dominio/retenciones.ts`, `src/datos/retenciones.ts`, `src/dominio/importacion.ts`, `src/paginas/retenciones.ts`.
- **Prioridad y frecuencia:** P2 · 7/16 (Raulí, Bahía, Tamarugal, Integra, Pehuén, Maitén, Las Tranqueras).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** con contratos importados, `/retenciones` usa esos montos y no `src/datos/retenciones.ts`; un subcontrato próximo a liberarse genera alerta.
- **Dependencias:** H-03, H-13, H-14.
- **Estado:** pendiente.

#### H-38 · Sin lista ni alerta de garantías por vencer

- **Problema:** el sistema calcula el vencimiento de cada reclamo pero no avisa de los que están por prescribir ni de los pendientes con la constructora antes de que venzan. Era la prioridad número uno de Rauco; Renta Viva absorbió 41 millones por defectos prescritos.
- **Origen:** oportunidad_de_automatizacion.
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Rauco Viviendas**, reflexión: «No hay lista ni alerta de garantías por vencer. Esto era mi prioridad número uno.»
  - **Renta Viva**, reflexión: «Alertas de prescripción de garantías por defecto, con un tablero consolidado por constructora.»
  - **Bahía Tranquila Inmobiliaria**, reflexión: «Alertas de plazos de garantía de la LGUC (3, 5 y 10 años) por unidad.»
- **Estado actual en ATALAYA:** `src/dominio/garantias.ts` calcula `vence` (líneas 400-401 y 454). La fecha se muestra caso a caso: en la orden de visita (`src/dominio/documentos.ts:144-145`, `src/paginas/orden.ts:81`), en la ficha, en la traza, en lo que dice el agente y en la llamada al técnico (`src/dominio/trazar.ts:288`, `src/dominio/consultas.ts:136`). Pero ninguna lista, tarea ni alerta junta los que están por vencer. Las tareas con vencimiento existen (`src/dominio/tareas.ts`).
- **Brecha:** no hay lista ni alerta.
- **Impacto:** pérdida de plata concreta y fácil de demostrar.
- **Mejora recomendada:** lista de reclamos abiertos cuya garantía vence en los próximos 60 días (valor por defecto, regla versionada), incluidos los no enviados formalmente a la constructora, y tarea automática 30 días antes; incluirla en el reporte por proyecto (H-31). Para los casos nuevos se puede hacer ya: su fecha de reclamo es la de registro.
- **Componentes relacionados:** `src/dominio/garantias.ts`, `src/dominio/tareas.ts`, `src/dominio/panel.ts`.
- **Prioridad y frecuencia:** P2 · 4/16 (Bahía, Rauco, Renta Viva, Maitén).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** un reclamo abierto con garantía que vence en 30 días aparece en la lista y genera una tarea; uno cerrado no.
- **Dependencias:** ninguna para los casos que entran por ATALAYA; H-30 solo para los casos históricos importados, que necesitan su fecha de reclamo.
- **Estado:** pendiente.

#### H-39 · Los focos no alertan al equipo y no sirven para casas ni lotes

- **Problema:** la detección de focos existe, pero no avisa a nadie del equipo: solo aparece en el panel, en lo que el agente le dice al cliente y en la ficha del técnico. Solo funciona con numeración de edificio y no agrupa por equipo o lote (14 calderas del mismo lote en Vértice, termos en Renta Viva).
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `desarrollar`.
- **Evidencia:**
  - **Inmobiliaria Vértice Austral**, conversación: «¿El sistema detecta que varios casos comparten un lote o una partida, o eso también está pensado solo para edificios?»
  - **Renta Viva**, conversación: «Además, en un caso como los termos el patrón no depende del montante, depende del equipo y del lote. ¿Eso lo agrupan también, o solo por cercanía física?»
  - **Inmobiliaria Quebrada Verde**, reflexión: «No les pregunté si ATALAYA agrupa casos parecidos por proyecto o por falla, y debí hacerlo.»
  - **Inmobiliaria Las Tranqueras S.A.**, conversación: «Cuando 60 vecinos reclaman la misma filtración, hoy entran como 60 casos sueltos y nadie ve que es una falla del edificio.»
- **Estado actual en ATALAYA:** `src/dominio/patrones.ts:171-175` devuelve `null` bajo 100; umbrales en `src/datos/patrones.ts`; la concentración por proyecto y partida existe. Un foco no crea tareas (`src/transporte/agenda-do.ts`). El `Reclamo` (`src/dominio/tipos.ts`) no tiene campo de equipo o lote. Los focos no necesitan la tabla de montantes, a diferencia del incidente con agua activa (`src/dominio/incidentes.ts`).
- **Brecha:** sin alerta al equipo, sin focos para casas y sin campo de equipo o lote. En cambio, el foco sí se le cuenta al propietario (ver H-47).
- **Impacto:** se registran como casos aislados fallas en serie caras.
- **Mejora recomendada:** tarea al equipo cuando nace un foco o una concentración; campo opcional «equipo o modelo» (texto) en el registro y el cierre, con conteo entre proyectos; focos por pasaje o etapa cuando H-02 lo permita. Explicar a Las Tranqueras y Quebrada Verde lo que ya existe. No construir un catálogo de activos (sección 7).
- **Componentes relacionados:** `src/dominio/patrones.ts`, `src/datos/patrones.ts`, `src/transporte/agenda-do.ts`, `src/dominio/tipos.ts`, `src/dominio/cierre.ts`.
- **Prioridad y frecuencia:** P2 · 5/16 (Vértice, Renta Viva, Quebrada Verde, Las Tranqueras, Puerto Alegre).
- **Esfuerzo estimado:** M.
- **Criterios de aceptación:** un foco nuevo crea una tarea con responsable; tres casos con el mismo «equipo o modelo» en dos proyectos aparecen agrupados; un conjunto de casas con etapas genera focos por etapa.
- **Dependencias:** H-02.
- **Estado:** pendiente.

### 5.9 Comunicación de la propuesta

#### H-23 · El relato parte por la voz y el valor está después

- **Problema:** el pitch abre con «atiende al propietario por voz», pero los canales reales son escritos y el dolor está en la coordinación con la constructora y la evidencia. Lumen no acepta bots visibles; Integra y Andes ven la voz como lo que menos aporta.
- **Origen:** mal_comunicado (secundario: problema_usuario_o_responsable_mal_definido).
- **Acción:** `reorientar`.
- **Evidencia:**
  - **Lumen Desarrollos**, reflexión: «El valor está detrás: clasificación, derivación y trazabilidad.»
  - **Grupo Habitacional Raulí**, reflexión: «No vendan la voz como el centro.»
  - **Inmobiliaria Maitén**, reflexión: «El agente de voz está muy presente en el discurso, pero mi canal real es escrito. Parece que la parte vistosa no es la que me sirve.»
  - **Grupo Integra Ciudad**, reflexión: «Hablar de voz cuando mi problema no es la llamada perdida.»
- **Estado actual en ATALAYA:** el README raíz y `docs/producto.md` (sección 2) presentan primero el agente. Lo valorado ya existe y no depende de la voz: filtro y solicitud (`src/dominio/filtro.ts`, `src/dominio/constructora.ts`), traza (`src/dominio/traza.ts`), cierre (`src/dominio/cierre.ts`) y retenciones (`src/dominio/retenciones.ts`). Pero la entrada de casos sí depende de la voz (H-01).
- **Brecha:** el orden del discurso no calza con el perfil, y sin H-01 quitar la voz deja al producto sin entrada.
- **Impacto:** resta credibilidad justo con los compradores más grandes.
- **Mejora recomendada:** presentar ATALAYA como coordinación con la constructora y expediente defendible, con varios canales de entrada y la voz como opción. Adaptar el orden por perfil: para Pehuén, Tamarugal y Rauco las llamadas perdidas sí importan. No abandonar la voz.
- **Componentes relacionados:** `README.md` (raíz), `ATALAYA/README.md`, `docs/producto.md`, `docs/lamina-valor.md`, `docs/guion-demo.md`.
- **Prioridad y frecuencia:** P1 · 9/16 (Lumen, Raulí, Integra, Andes, Maitén, Puerto Alegre, Las Tranqueras, Nexo, Renta Viva).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe un guion de demo que parte por la solicitud a la constructora y el expediente; el README describe los canales de entrada antes que la voz, sin afirmar canales que no existen.
- **Dependencias:** H-01.
- **Estado:** pendiente.

#### H-24 · La documentación promete más de lo que existe

- **Problema:** los compradores piden dos listas separadas (lo que funciona y lo que es propuesta). La documentación afirma cosas que el código no respalda, y eso choca con la honestidad, que fue lo más valorado.
- **Origen:** documentacion_deficiente (secundario: mal_comunicado).
- **Acción:** `corregir`.
- **Evidencia:**
  - **Nexo Hábitat**, reflexión: «con dos listas separadas y fechas. La mezcla genera desconfianza.»
  - **Nexo Hábitat**, reflexión: «"Funciona de punta a punta" con datos ficticios, aceptación simulada del técnico y un panel que mezcla historial de demo no es lo mismo que funcionar con un caso real de Pehuén.»
  - **Grupo Faro Sur**, reflexión: «Es el tipo de detalle que me hace pensar en cuántos otros hay.»
- **Estado actual en ATALAYA:** `docs/producto.md:27` dice que el agente «avisa que la llamada se graba» (no lo hace, H-07). `docs/producto.md` dice que se puede empezar el lunes en observación, con casos que solo entran por voz y sin telefonía real. `docs/arquitectura.md:36` y `README.md:69` describen un Durable Object `ChatDO` que no existe: hay un módulo `src/transporte/chat-do.ts`, pero no una clase Durable Object con ese nombre (solo `AgendaDO` en `wrangler.jsonc`). `README.md:25` y `docs/arquitectura.md:229,245` dicen 364 pruebas; hay 372. La retención del audio se contradice (H-07).
- **Brecha:** no hay una fuente única de «hoy / requiere configuración / propuesta».
- **Impacto:** un cliente o auditor que lea la documentación cree que existen protecciones que no existen.
- **Mejora recomendada:** corregir las afirmaciones falsas y mantener una tabla única «funciona hoy / requiere configuración / propuesta» en `docs/producto.md`, enlazada desde el README y el dossier, que sea la fuente del pitch.
- **Componentes relacionados:** `docs/producto.md`, `docs/arquitectura.md`, `ATALAYA/README.md`, `investigacion-comercial/oferente/dossier.md`.
- **Prioridad y frecuencia:** P1 · 3/16 (Nexo, Faro Sur, Maitén) más el contraste con el código.
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** ninguna frase de la documentación afirma el aviso de grabación, un Durable Object `ChatDO` ni 364 pruebas; existe la tabla de tres estados y cada fila apunta a un archivo o a un hallazgo.
- **Dependencias:** H-07.
- **Estado:** pendiente.

#### H-27 · Continuidad del proveedor, soporte, licencia y contrato

- **Problema:** un equipo de dos personas salido de una hackathon, sin clientes (la falta de empresa constituida se trata aparte en H-55, porque bloquea firmar). Las empresas recuerdan proveedores que desaparecieron y piden soporte con nombre (presencial en el norte o en Curicó), qué pasa si VibeSolvers deja de operar, salida sin multa, sin pago adelantado, responsabilidad no limitada a un mes y un ambiente de pruebas. El oferente dijo que si desaparecen «conservan el código», pero el repositorio no tiene licencia.
- **Origen:** necesidad_operacional_no_considerada (secundario: problema_usuario_o_responsable_mal_definido).
- **Acción:** `reorientar`.
- **Evidencia:**
  - **Bahía Tranquila Inmobiliaria**, conversación: «Que quede escrito qué pasa con la cuenta de Bahía Tranquila si ustedes dejan de operar.»
  - **Inmobiliaria Tamarugal**, conversación: «¿Quién les da soporte y capacitación en Antofagasta o Calama? Sin TI propia, no puedo depender de un equipo que atienda solo por videollamada.»
  - **Rauco Viviendas**, conversación: «Lo de soporte un sábado y la capacitación presencial en Curicó no es negociable para mí. Sin eso, no avanzo.»
  - **Grupo Faro Sur**, conversación: «Un ambiente de pruebas separado es requisito, no deseable.»
- **Estado actual en ATALAYA:** una instalación por cliente (`pnpm run alta`, `CLAUDE.md`) con cuentas que pueden quedar a nombre del cliente (`docs/producto.md`); respaldo JSON (`/api/respaldo`), `/salud` (`src/transporte/mantenimiento.ts`) y recuperación a 30 días hecha a mano. No hay `LICENSE` en la raíz ni en `ATALAYA/`, y `ATALAYA/package.json` no declara licencia. Soporte en tres niveles solo como propuesta. No hay contrato tipo, SLA ni escrow.
- **Brecha:** la arquitectura responde bien a la continuidad, pero no está escrita como cláusula; la licencia falta. Y tener las cuentas a nombre del cliente también es una carga que no se ha dicho: alguien del cliente tiene que administrar Cloudflare, ElevenLabs y Twilio, pagar sus facturas y rotar sus claves. Quebrada Verde tiene una sola persona de TI; Raulí, un área de TI de cuatro personas sin desarrolladores, que según su gerente «no pueden cargarlo».
- **Impacto:** bloquea pasar por CFO o directorio en todas las empresas.
- **Mejora recomendada:** agregar una licencia ya (decisión del equipo) para que la promesa sea cierta; página de continuidad y salida (cuentas a nombre del cliente, exportación probada, borrado, retiro de accesos); contrato tipo de piloto sin permanencia ni pago adelantado; documentar el ambiente de pruebas con `pnpm run alta` y un runbook de despliegue y rollback; decidir sí o no al soporte presencial y de sábado (prometerlo sin capacidad es peor); decir con franqueza qué tareas de administración de cuentas le quedan al cliente y ofrecer, como alternativa, que el proveedor las opere con acceso revocable. Para corporativos (Andes, Las Tranqueras) es insalvable a corto plazo: no perseguirlos.
- **Componentes relacionados:** `docs/producto.md`, `ATALAYA/package.json`, `src/transporte/mantenimiento.ts`, `CLAUDE.md`.
- **Prioridad y frecuencia:** P1 · 16/16.
- **Esfuerzo estimado:** M (sobre todo no técnico).
- **Criterios de aceptación:** existe `LICENSE` y `package.json` la declara; existe una página de continuidad y salida y un contrato tipo de piloto; la exportación y el borrado se probaron en una instalación de prueba documentada.
- **Dependencias:** H-22 (para probar el borrado de salida). El contrato tipo necesita H-55.
- **Estado:** pendiente.

#### H-55 · No hay entidad legal que pueda firmar un DPA ni un contrato

- **Problema:** separado de H-27. VibeSolvers no está constituida como empresa. Sin una persona jurídica no se puede firmar un contrato de piloto, ni un DPA como encargado del tratamiento (H-08), ni cláusulas de responsabilidad, escrow o auditoría. Es un bloqueo previo a cargar cualquier dato real, no un tema de continuidad a mediano plazo.
- **Origen:** necesidad_operacional_no_considerada (secundario: problema_usuario_o_responsable_mal_definido).
- **Acción:** `reorientar`.
- **Evidencia:**
  - **Andes Corporativo**, reflexión: «Escrow y portabilidad completa, y una entidad legal que los firme.»
  - **Renta Viva**, reflexión: «Una empresa constituida, un socio o un compromiso de continuidad.»
  - **Inmobiliaria Las Tranqueras S.A.**, reflexión: «Nuestra línea roja de proveedores sin estados financieros auditados probablemente los deja fuera hoy.»
- **Estado actual en ATALAYA:** el oferente lo reconoció en las reuniones («no hay empresa constituida que pueda firmar esas cláusulas», conversación de Andes). No hay contrato tipo ni contraparte para el DPA (`docs/producto.md`, requisitos previos).
- **Brecha:** no existe la contraparte que firma.
- **Impacto:** sin esto, H-08 no se puede cerrar y ningún piloto con datos reales es legal, aunque todo lo técnico esté listo.
- **Mejora recomendada:** decidir la figura (empresa propia, alero de una incubadora o socio que contrate) y constituirla antes de proponer un piloto con datos reales; mientras tanto, ofrecer solo pilotos con datos ficticios o anonimizados. Es decisión del equipo, no de código.
- **Componentes relacionados:** `docs/producto.md`, `investigacion-comercial/oferente/dossier.md`.
- **Prioridad y frecuencia:** P0 · 2/16 lo piden en forma explícita (Andes, Renta Viva); Las Tranqueras lo implica al exigir estados financieros auditados. Lo pone en P0 la dependencia de H-08, no la frecuencia.
- **Esfuerzo estimado:** M (trámite, no código).
- **Criterios de aceptación:** existe una persona jurídica con RUT que figura como encargada en el DPA y como contraparte en el contrato tipo de piloto.
- **Dependencias:** ninguna. Es previo a H-08 y al contrato tipo de H-27.
- **Estado:** pendiente.

#### H-28 · El precio del servicio no está definido

- **Problema:** solo se conocen los costos de infraestructura. Todas tienen un techo (de bajo $250.000 al mes en Rauco a UF 1.200-1.500 al año en Raulí y Lumen) y sin precio no pueden defender el proyecto. Vértice entendió mal que US$203 «ya está en el borde» de 15-25 UF (son unas 5 UF).
- **Origen:** mal_comunicado.
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Tamarugal**, conversación: «Los US$2.400 al año de infraestructura no me asustan, pero lo que importa es el precio del servicio. Ahí quiero ver cifras, no un "después lo definimos".»
  - **Inmobiliaria Vértice Austral**, reflexión: «Eso solo ya está en el borde o sobre mi presupuesto, sin contar la suscripción.»
  - **Rauco Viviendas**, conversación: «Necesito ver el costo total mensual puesto en pesos, porque mi tope para partir es bajo los $250.000.»
  - **Grupo Integra Ciudad**, conversación: «el desarrollo propuesto y la suscripción por separado, con todo lo que no sea suscripción a la vista. No quiero sorpresas por usuarios.»
  - **Inmobiliaria Maitén**, reflexión: «Precio. No lo definieron. Felipe va a preguntar el costo total, la salida y a quién pertenecen los datos.»
- **Estado actual en ATALAYA:** `docs/producto.md` estima unos US$203 al mes para 300 llamadas, 600 SMS, 400 WhatsApp, 200 fotos y 15 usuarios (SMS y WhatsApp hoy apagados); Access es gratis hasta 50 usuarios y luego US$7 por usuario. `src/dominio/costos.ts` calcula costos de operación. No hay precio de servicio.
- **Brecha:** no hay rango de precio ni conversión a la moneda del comprador.
- **Impacto:** la conversación con finanzas no avanza.
- **Mejora recomendada:** rango en UF por inmobiliaria (por tamaño o unidades en garantía), separando infraestructura y servicio, recalculado con el volumen de cada cliente y en pesos o UF. Evitar precio por usuario (línea roja de Integra, Maitén y Renta Viva) y advertir que Access cobra por usuario sobre 50. Si no cabe bajo el techo de Rauco, decirlo pronto.
- **Componentes relacionados:** `docs/producto.md`, `src/dominio/costos.ts`.
- **Prioridad y frecuencia:** P1 · 13/16 (Vértice, Bahía, Raulí, Tamarugal, Pehuén, Integra, Rauco, Quebrada Verde, Renta Viva, Nexo, Maitén, Lumen, Puerto Alegre).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe una tabla de precio por tamaño en UF con infraestructura y servicio separados y un ejemplo en pesos para un volumen chico.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-29 · Sin plazos frente a ventanas rígidas

- **Problema:** el oferente se negó, con razón, a inventar plazos, pero los compradores tienen relojes concretos: Raulí solo implementa entre octubre y marzo, Lumen no acepta más de 4 meses, Nexo necesita algo andando antes de junio, Maitén tres meses para estar operativa.
- **Origen:** dificultad_de_implementacion (secundario: mal_comunicado).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Grupo Habitacional Raulí**, conversación: «Estamos a 19 de diciembre y mi plazo es marzo, así que sean realistas con lo que alcanza.»
  - **Lumen Desarrollos**, conversación: «Para nosotros una implementación de más de 4 meses es inviable»
  - **Inmobiliaria Maitén**, reflexión: «"No tengo plazos" es honesto, pero no sirve para llevarlo al directorio.»
- **Estado actual en ATALAYA:** `docs/producto.md` tiene un plan de activación sin los desarrollos que piden los clientes y una tabla de estado sin estimaciones; `docs/plan-implementacion.md` documenta lo ya hecho.
- **Brecha:** no hay hoja de ruta con rangos.
- **Impacto:** sin fechas no pueden decidir.
- **Mejora recomendada:** hoja de ruta común con rangos por ítem para los desarrollos más repetidos (H-54, H-53, H-01, H-02, H-03, H-04, H-05, H-07, H-09, H-11, H-13 a H-16), ordenada según el corte mínimo de la sección 4.1, y una lista explícita de «esto no llega antes de mayo». Rangos, no compromisos.
- **Componentes relacionados:** `docs/producto.md`, `docs/plan-implementacion.md`.
- **Prioridad y frecuencia:** P1 · 8/16 (Raulí, Vértice, Bahía, Lumen, Nexo, Maitén, Puerto Alegre, Tamarugal).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe `docs/hoja-de-ruta.md` con rango por ítem, dependencias y lo que queda fuera de los próximos 4 meses.
- **Dependencias:** ninguna para escribirla (no exige que los desarrollos estén hechos). Toma como insumo el esfuerzo estimado y la tabla de corte mínimo (sección 4.1) de H-54, H-55, H-53, H-01, H-02, H-03, H-04, H-05, H-07, H-08, H-09, H-11 y H-13 a H-16.
- **Estado:** pendiente.

#### H-50 · Piezas que existen y no se mostraron

- **Problema:** varias respuestas a objeciones ya están en el código y el oferente no las usó o las describió mal: Tamarugal concluyó que no había reincidencia; Integra y Andes no supieron del protocolo de gas; Bahía y otras temen que la IA rechace fotos; Quebrada Verde cree que no hay agenda ni órdenes; Nexo no supo cómo entran sus maestros por boleta ni sus arrendatarios; Raulí no recibió la definición de reincidencia.
- **Origen:** mal_comunicado.
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Tamarugal**, reflexión: «Camila quiere reincidencia y tiempos por subcontratista.»
  - **Grupo Integra Ciudad**, reflexión: «No quiero un agente de voz tomando una fuga de gas sin un protocolo muy claro.»
  - **Bahía Tranquila Inmobiliaria**, reflexión: «No quiero que me rechace una foto real.»
  - **Grupo Habitacional Raulí**, conversación: «si la reincidencia exige el mismo problema o cuenta cualquier reclamo de la unidad»
- **Estado actual en ATALAYA:** reincidencia: patrón de unidad repetida con cualquier partida, 2 casos en 90 días (`src/dominio/patrones.ts`, `src/datos/patrones.ts`) e indicador de recurrencias (`src/dominio/indicadores.ts`); cierre que reabre (`src/dominio/cierre.ts`). Protocolo de gas con guardia, administración y respaldo (`src/dominio/incidentes.ts`, aunque no importable, H-20). Revisión de fotos como hecho inferido que nunca aprueba ni rechaza (`src/dominio/vision.ts`, `src/dominio/chat-flujo.ts`). Agenda en bloques de 2 horas, orden en `.md`, `.json` e `.ics`, chat del subcontratista con enlace firmado. Maestros con empresa en el CSV `equipo`. El agente acepta a quien se identifique como residente (`agent/prompt.md`): eso permite que llame un arrendatario, pero la identidad es solo declarada, así que es también un riesgo (cualquiera puede reclamar por una unidad ajena), no una cobertura resuelta.
- **Brecha:** de comunicación y de material de demo.
- **Impacto:** objeciones que se podían responder quedaron como «no existe».
- **Mejora recomendada:** una sección de preguntas frecuentes con estas respuestas y un caso de ejemplo para cada una, sin exagerar: el protocolo de gas no se importa aún, la verificación del residente es declarativa, el correo no sale. Opcional y barato: separar en la reincidencia «misma partida» de «cualquier reclamo» como dos umbrales. Que la marca «parece de internet» nunca llegue al propietario.
- **Componentes relacionados:** `investigacion-comercial/oferente/dossier.md`, `docs/producto.md`, `src/dominio/patrones.ts`, `src/dominio/vision.ts`, `src/dominio/incidentes.ts`.
- **Prioridad y frecuencia:** P2 · 13/16 (Raulí, Vértice, Bahía, Andes, Tamarugal, Integra, Nexo, Maitén, Puerto Alegre, Las Tranqueras, Renta Viva, Quebrada Verde, Faro Sur).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** el dossier y `docs/producto.md` responden cada una de estas preguntas con una ruta de código y su límite.
- **Dependencias:** H-24.
- **Estado:** pendiente.

#### H-51 · La asignación no se configura por tipo de falla

- **Problema:** Vértice quiere que la condensación la visite y cierre siempre su equipo, no la constructora; Bahía quiere tratar a Costa Sur como equipo propio con don Hernán de filtro. Quedó pendiente cómo configurarlo.
- **Origen:** funcionalidad_a_mejorar (secundario: mal_comunicado).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Vértice Austral**, conversación: «Para condensación, la condición mínima sería que cierre nuestro equipo.»
  - **Inmobiliaria Vértice Austral**, reflexión: «para que condensación vaya siempre a mi equipo: quedó como pendiente que ellos confirman»
- **Estado actual en ATALAYA:** la ruta sale de la partida y del proyecto (`src/dominio/garantias.ts`, `quienResponde`); un técnico sin empresa en `subcontratos` es equipo propio y se agenda directo (`docs/plan-implementacion.md`, «Interpretaciones»; `src/dominio/filtro.ts`). No se enruta por síntoma: la condensación comparte partida con otras humedades.
- **Brecha:** solo se configura por partida.
- **Impacto:** menor; se resuelve en parte explicándolo.
- **Mejora recomendada:** explicar que ya se configura por partida; si un piloto lo necesita, regla versionada por categoría o síntoma.
- **Componentes relacionados:** `src/dominio/garantias.ts`, `src/dominio/filtro.ts`, `src/dominio/importacion.ts`.
- **Prioridad y frecuencia:** P3 · 2/16 (Vértice, Bahía).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** la documentación muestra cómo enviar una partida al equipo propio; si se implementa la regla por síntoma, un relato de condensación va al equipo propio aunque la partida tenga subcontratista.
- **Dependencias:** ninguna.
- **Estado:** pendiente.

#### H-52 · Falta material para dueños no técnicos

- **Problema:** el oferente nombra Cloudflare, ElevenLabs, JSON y «modelo» ante un dueño de 64 años que decide en cinco minutos. El material existente es para el jurado de la hackathon.
- **Origen:** experiencia_de_uso (secundario: mal_comunicado).
- **Acción:** `explicar_mejor`.
- **Evidencia:**
  - **Inmobiliaria Pehuén Sur**, conversación: «pero que sea corta y sin términos en inglés, porque mi papá se desconecta al tiro.»
  - **Inmobiliaria Pehuén Sur**, reflexión: «Hablaron en inglés y con términos técnicos varias veces (Cloudflare, ElevenLabs, JSON, modelo).»
- **Estado actual en ATALAYA:** `docs/guion-demo.md` y `docs/lamina-valor.md` están pensados para el jurado.
- **Brecha:** no hay demo corta para pymes.
- **Impacto:** menor, pero aplica a todo el segmento chico.
- **Mejora recomendada:** demo de cinco minutos con una llamada real y tres respuestas en simple: qué pasa si se cae, cuándo habla con una persona, dónde quedan los datos.
- **Componentes relacionados:** `docs/guion-demo.md`, `docs/lamina-valor.md`.
- **Prioridad y frecuencia:** P3 · 2/16 (Pehuén, Rauco).
- **Esfuerzo estimado:** S.
- **Criterios de aceptación:** existe un guion de cinco minutos sin términos en inglés.
- **Dependencias:** H-06.
- **Estado:** pendiente.

## 6. Inexactitudes y omisiones del oferente simulado

El oferente solo sabía lo que dice el dossier. Estos puntos sirven para corregir `oferente/dossier.md` y el discurso comercial. Se contrastaron con el código el 19-12-2026.

| Empresa | Lo que dijo el oferente (resumen) | Lo que muestra el código | Dónde |
|---|---|---|---|
| Integra, Bahía | El subcontratista cierra la visita desde su enlace firmado | El enlace solo abre orden y chat; `/cierre` exige Access con rol técnico | `src/dominio/enlaces.ts` (`recursoDe`), `src/dominio/acceso.ts` (H-15) |
| Bahía, Andes | El cierre queda auditado con quién y cuándo; una fisura no se cierra sin que alguien firme | «Quién» es texto libre; se puede cerrar sin visita; `cerrar_visita` no se aplica | `src/dominio/cierre.ts`, `src/transporte/agenda-do.ts:345` (H-13) |
| Raulí | El agente valida torre y unidad contra el catálogo; «Block C depto 32» cabría como torre C | La torre se descarta; la tool no pide torre; un departamento de un dígito no pasa | `src/dominio/catalogo-importado.ts:88`, `src/dominio/importacion.ts:33` (H-02) |
| Raulí, Vértice | Con hongos, la falla pasa a visita o a revisión humana | Con mal uso reconocido, los hongos no cuentan como persistencia: ruta orientación, «no lo cubre» | `src/dominio/filtro.ts:223-236` (H-05) |
| Nexo, Puerto Alegre | Bienes comunes tienen una ruta hacia la administración con su pantalla | La ruta no crea tarea ni aviso; `/incidentes` solo muestra gas y agua activa | `src/transporte/coordinador.ts`, `src/transporte/incidencias.ts` (H-19) |
| Puerto Alegre | El comité o el conserje reportan por el chat y el filtro los deriva | El chat no crea reclamos; comité y conserje no tienen chat | `src/dominio/mensajeria-entrante.ts`, `src/dominio/enlaces.ts` (H-01, H-19) |
| Raulí, Renta Viva | El WhatsApp entrante entra al caso | Solo si el teléfono calza con un reclamo existente; nunca crea uno; no descarga fotos | `src/dominio/mensajeria-entrante.ts` (H-10) |
| Tamarugal | Un reintento no duplica folios y los reportes del mismo incidente se vinculan | La idempotencia es por conversación; la vinculación solo para filtraciones con instalación compartida; no hay tool de consulta | `src/dominio/agenda.ts`, `src/dominio/incidentes.ts`, `src/dominio/tools.ts` (H-34) |
| Renta Viva | Los 34 técnicos propios calzarían con la agenda automática | La agenda se niega a coordinar fuera de garantía o con mal uso: «No agendes ni ofrezcas que llame un técnico» | `src/dominio/agenda.ts:331-335` (sección 7) |
| Rauco | La llamada al teléfono real del técnico está construida, pendiente de probar | No está construida: suena en `/tecnico`; `docs/producto.md` la marca «Simulado» | `src/dominio/consultas.ts` (H-06) |
| Rauco | Gladys reemplaza su Excel por el panel | Gladys no puede ingresar casos ni registrar la respuesta de la constructora | `src/paginas/agenda.ts:239`, `src/dominio/gobernanza.ts:40,60` (H-01, H-11) |
| Pehuén, Maitén | No sabía si un ejecutivo puede crear un caso a mano | No puede: no hay ruta; `registrar_caso` está declarado y sin uso | `src/dominio/gobernanza.ts:40` (H-01) |
| Nexo | En Gran Avenida el piloto podría prescindir de la voz | Sin voz no hay cómo crear casos hasta construir H-01 o H-21 | `src/dominio/tools.ts` (H-01) |
| Andes, Integra, Maitén, Faro Sur | No sabía si las fotos conservan fecha y hora originales | No las conservan: el canvas borra el EXIF; solo queda la hora del servidor | `src/paginas/chat-script.ts:216-232` (H-16) |
| Nexo, Quebrada Verde | No sabía si el respaldo incluye las fotos | Sí las incluye (reducidas a 1024 px): vuelca todas las claves | `src/transporte/mantenimiento.ts`, `src/dominio/chat.ts` (H-17) |
| Nexo | El respaldo queda registrado con quién lo pidió | Solo el archivo dice el rol («jefatura»), no la persona, y no queda evento | `src/transporte/mantenimiento.ts`, `src/transporte/acceso.ts:283` (H-13) |
| Pehuén, Quebrada Verde | Lo conversado queda en una línea de tiempo que no se edita | La traza sí; el chat descarta lo antiguo pasado 200 mensajes o 60.000 caracteres | `src/dominio/chat.ts:39-44` (H-17) |
| Puerto Alegre | No sabía qué datos del propietario muestra `/incidentes` | Devuelve la bandeja con teléfonos y textos, solicitudes y tareas de todos los edificios | `src/transporte/agenda-do.ts:173-181` (H-04) |
| Lumen | La constructora ve la solicitud sin nombre ni teléfono del propietario | Cierto para la bandeja, pero la orden y el `.ics` del maestro sí los incluyen | `src/dominio/documentos.ts:72,143` (H-04) |
| Las Tranqueras, Andes, Quebrada Verde | El agente piensa con Claude; si no, ElevenLabs usa su modelo | El valor por defecto es `gpt-4.1-mini`; además Workers AI con Mistral para la ficha; listas de subprocesadores incompletas | `scripts/crear-agente.mjs:54`, `src/dominio/notas-ia.ts` (H-07, H-08) |
| Nexo | Corre con dos Durable Objects | Hay uno solo, `AgendaDO`; el `ChatDO` de la documentación no existe | `wrangler.jsonc` (H-24) |
| Renta Viva | Si desaparecen, conservan el código porque es público | No hay licencia: público no da derecho a usarlo ni mantenerlo | `ATALAYA/package.json` (H-27) |
| Maitén | La constructora entra con enlace firmado o acceso gratis hasta 50 usuarios | La constructora no tiene enlace firmado; sobre 50 usuarios Access cobra US$7 por usuario | `src/dominio/enlaces.ts`, `docs/producto.md` (H-11, H-28) |
| Las Tranqueras | Mirador Collao (fachada) es el caso del incidente de edificio | El incidente exige agua activa y tabla de conexiones; la fachada calza con los focos | `src/dominio/incidentes.ts`, `src/dominio/patrones.ts` (H-39) |
| Renta Viva | Con los termos habría saltado un foco de «agua caliente» | No existe ese rubro y un foco no alerta al equipo | `src/datos/patrones.ts`, `src/transporte/agenda-do.ts` (H-39) |
| Vértice | El gas nunca queda en cola y se marca emergencia | Solo con olor o fuga; una caldera que no enciende queda en urgencia media | `src/dominio/garantias.ts` (H-20) |
| Vértice | Operar cuesta unos US$203 al mes para 300 llamadas | Esa cifra incluye SMS, WhatsApp y usuarios; SMS y WhatsApp están apagados | `docs/producto.md` (H-28) |
| Vértice | La hora llega al técnico como invitación de calendario | El `.ics` se genera, pero sin proveedor de correo y sin correo del técnico importado no llega | `src/dominio/mensajeria.ts:56`, `src/dominio/importacion.ts` (H-12) |
| Bahía | El técnico manda fotos por el chat de la visita | El chat es por persona; la foto se asocia a la última ficha | `src/dominio/chat-flujo.ts:49-66` (H-16) |
| Bahía | Con Twilio, el enlace del chat llegaría por SMS | Aun con Twilio, el SMS no lleva el enlace | `docs/acceso.md` («Qué falta») (H-34) |
| Faro Sur | No sabía si los enlaces se pueden revocar antes | Se revocan todos rotando `ENLACES_SECRET`; lo que falta es la revocación individual | `docs/acceso.md`, sección 4 (H-42) |
| Andes, Puerto Alegre, Tamarugal, Renta Viva, Nexo | Si la constructora no responde en 24 horas, sale una alerta interna al ejecutivo | La alerta va a la constante `ejecutivo@postventa.example`; sin proveedor de correo queda en la cola manual, y aun así la tarea se cierra como «Alerta interna enviada». Cuatro de ellas la valoraron como si llegara | `src/transporte/coordinador.ts:449-470` (H-11) |
| Faro Sur | El aviso y escalamiento a la constructora es algo a construir | El plazo ya es regla versionada (`horas_sin_respuesta: 24`); falta el aviso y el escalamiento | `src/datos/reglas.ts:37` (H-11) |
| Faro Sur | No sabía cómo se comporta un segundo cierre | Se agrega sin borrar y manda el último; no marca discrepancia entre personas | `src/dominio/cierre.ts` (`ultimosCierres`) (H-41) |
| Quebrada Verde | Sin partida se aplica el residual de 5 años | Se aplica el plazo más largo (10 años) y se pide confirmar | `src/dominio/garantias.ts` (H-49) |
| Quebrada Verde | El rol constructora tiene chat y panel | Con Access no entra a `/panel` ni a `/traza` | `src/dominio/acceso.ts` |
| Tamarugal | Indicadores: visitas devueltas, aceptación y pendientes vencidos | Se quedó corto: hay recurrencias, urgencias omitidas y fallas por subcontratista; el «costo por caso» es de IA y voz | `src/dominio/indicadores.ts`, `src/dominio/patrones.ts` (H-50) |
| Maitén | El cierre no tiene campo de justificación | Hay un comentario libre opcional; falta que sea obligatorio al corregir la causa | `src/dominio/cierre.ts` (H-14) |
| Las Tranqueras, Nexo, Puerto Alegre | La Ley 21.719 se postergó al 15-10-2027 por la Ley 21.855 | Lo dice `docs/producto.md`, que cita LeyChile con fecha de consulta pero sin enlace; los perfiles se escribieron con la fecha antigua. Verificar la fuente primaria e incluir el enlace antes de corregir a un cliente; en cualquier caso, decir que se diseña bajo la 21.719 | `docs/producto.md:239,292` (H-08) |
| Bahía | No sabía cómo se ven las pantallas en el teléfono | Se quedó corto: chat, `/tecnico` y `/cierre` tienen vista móvil; falta la prueba en el equipo real | `src/paginas/chat.ts`, `src/paginas/cierre.ts` (H-15) |

Omisiones del oferente que valía la pena mencionar: el módulo de retenciones (H-37), el protocolo de gas (H-50), la reincidencia (H-50) y la recomendación de no pilotear en proyectos con litigio (H-45).

## 7. Lo que NO se recomienda implementar, o no todavía

| Pedido | Quién | Por qué no (o no ahora) | Qué hacer en cambio |
|---|---|---|---|
| Integración bidireccional con SAP S/4HANA o RISE | Las Tranqueras | Cliente fuera del segmento alcanzable: licitación Ariba de 9 a 12 meses, ISO o SOC 2, estados financieros auditados. La propia compradora concluye que no puede contar con ATALAYA | API genérica (H-21); no perseguir |
| Integración con Planon y activos BIM | Andes | Proyecto de integrador corporativo para un perfil de oficinas | El ejercicio de mapeo del caso Los Militares como especificación de «derivación trazable» |
| Segmento oficinas: SLA contractuales con multas, partidas de climatización, ascensores y BMS, escalamiento 24/7 | Andes | Cambiaría el producto por otro; el comprador mismo recomienda elegir segmento | Mantener vivienda |
| ISO 27001 o SOC 2 propios, migrar a AWS o Azure | Lumen, Andes, Las Tranqueras | No realista para un equipo de dos; no se justifica por un cliente | Ficha de certificaciones de proveedores y pentest externo (H-43) |
| Versión local «nada fuera de Chile» | Pehuén, Rauco, Quebrada Verde | Objeción de principio que no se resuelve con código | Explicar con franqueza (H-44) y aceptar perder ese cliente |
| Modo arriendo completo (mantención continua fuera de garantía) | Renta Viva | Es otro segmento; parcharlo a medias rompe las reglas de garantía | Decidir aparte si se entra a renta residencial; mientras, ofrecer solo garantías, incidentes y evidencia |
| App nativa offline de field service o integración con Procore | Las Tranqueras, Vértice | Cara; recuerda las «tablets de 2019» | PWA mínima para el cierre (H-32) |
| Coordinación conjunta multi-actor para domótica | Lumen | Nicho de lujo; la traza ya hace visible el rebote | Estado de causa en disputa (H-41) |
| Catálogo de equipos y activos instalados | Renta Viva, Vértice | Los clientes no tienen ese registro | Campo de texto opcional «equipo o modelo» (H-39) |
| Diagnóstico de fisuras por suelos salinos o corrosión | Tamarugal | El agente no debe diagnosticar causas estructurales | Registrar y derivar; manual propio por proyecto (H-48) |
| Materiales y repuestos | Renta Viva | Fuera de foco, lo dice el propio comprador | Nada |
| Registro de ingresos con llave maestra, check-in con verificación de identidad y bloqueo por NDA | Lumen, Renta Viva, Bahía | Módulo adyacente con riesgo de crecer sin control | Enlaces de un uso en la ventana de la visita y registro de autorización del propietario consultable (H-42), después |
| Acta de entrega con firma avanzada y módulo de registro de entrega o bitácoras de mantención | Vértice, Puerto Alegre, Faro Sur | Es otro producto que ya cubren herramientas de firma electrónica y exige que la comunidad registre | Adjuntar acta y fotos fechadas con hash a la unidad cuando exista H-16; validar con un piloto real antes de construir más |
| Ficha de cliente con preferencias y personal de servicio | Lumen | Suma datos sensibles de terceros (nanas, choferes) | Notas por unidad mínimas, más adelante |
| Cruce de cobros con facturas y detección de pagos duplicados | Pehuén, Maitén | Otro dominio (pagos) y con implicancias políticas | Orden numerada por visita contra la cual contrastar (H-37) |
| Lectura y clasificación automática de correos con IA | Puerto Alegre, Pehuén | Basta con que nadie pierda el correo | Correo entrante como tarea (H-35) |
| Clasificador LLM de duplicados | Renta Viva (lo prototipa su equipo) | No competir donde el cliente ya construye | Tool de consulta y reglas trazables (H-34) |
| Integraciones con ComunidadFeliz, Edifito o Edipro | Puerto Alegre, Nexo | Terceros sin API confirmada | Averiguar qué exponen; usar H-21 |
| Reportabilidad ESG e informes por cliente corporativo | Andes | Fuera de segmento | Nada |
| Provisión de garantías o exposición en UF | Raulí, Faro Sur | Exige costos reales de reparación que hoy no se registran | Primero contratos y costos reales (H-37) |

### 7.1 Qué perfiles siguen siendo viables

Leyendo la sección 7 junto con las decisiones de la sección 8, el segmento alcanzable a corto plazo es más chico que 16:

- **Fuera por ahora:** Andes (oficinas corporativas, Planon, entidad legal y escrow) y Las Tranqueras (SAP, ISO o SOC 2, estados financieros auditados, licitación de 9 a 12 meses). Sus pedidos no deben mover la hoja de ruta; por eso H-21, H-42 y H-43 anotan su frecuencia sin ellas.
- **Otro segmento:** Renta Viva es un operador de arriendo con mantención continua fuera de garantía. Sirve para evaluar la parte técnica, no como cliente de vivienda en garantía.
- **Datos fuera de Chile:** en Pehuén es un principio del dueño («no se arregla con un respaldo») y probablemente un veto. En Rauco y Quebrada Verde es una condición: se puede defender con contratos, aviso de grabación y retención corta por escrito (H-08, H-44). No tratarlos igual.
- **Viables con condiciones** (inmobiliarias de vivienda en garantía): Raulí, Vértice, Lumen, Bahía, Tamarugal, Integra, Nexo, Puerto Alegre, Maitén, Faro Sur, Quebrada Verde y Rauco, más Pehuén si se resuelve lo de los datos. Dentro de ellas, las que tienen proyectos de casas o blocks (Raulí, Vértice, Pehuén, Tamarugal, Integra, Rauco, Quebrada Verde) necesitan H-02 antes de pilotear; Faro Sur y Lumen ponen requisitos de terreno (offline, galería) que los dejan para un segundo piloto.

## 8. Decisión de cada empresa

> **Advertencia.** Ninguno de los 16 compradores descartó del todo y casi todos quedaron en «pedir más información». `metodologia.md` lo describe como una tendencia a la cautela amable, plausible pero también un sesgo conocido de los modelos. **Estas decisiones no son señal de interés del mercado.** Lo útil son las condiciones que pusieron.

| Empresa | Segmento | Decisión | Condición principal |
|---|---|---|---|
| Grupo Habitacional Raulí | Grande, vivienda social DS 49 y DS 19, constructora propia | Pide más información; piloto antes de marzo o nada | WhatsApp o alternativa creíble, unidades tipo «Block C depto 32», contratos de encargo, fechas realistas |
| Inmobiliaria Vértice Austral | Mediana, casas en el sur | Avanza con cautela: borrador de piloto de 4 a 6 semanas en Puerto Montt sin litigio | Salida mensual, criterios de éxito, simulación del técnico desactivada, DPA antes de fotos |
| Lumen Desarrollos | Boutique de lujo | Avanza con cautela, sin gasto | Prueba de galería con los celulares de los maestros (bloqueante), separación por constructora, DPA, menos de 4 meses |
| Bahía Tranquila Inmobiliaria | Pequeña-mediana, segunda vivienda | Sigue con cautela: propuesta y prueba con don Hernán en enero | Avisos por WhatsApp, foto obligatoria al cerrar, historial legible, cláusula de continuidad |
| Andes Corporativo | Oficinas corporativas | No avanza; solo un ejercicio de mapeo | Integración con Planon, entidad legal con DPA y escrow, certificaciones |
| Inmobiliaria Tamarugal | Mediana del norte, convenios mineros | Avanza con cautela: piloto en Calama en observación con salida a 60 o 90 días | Precio con cifras, soporte en el norte, contratos de datos y aviso de grabación, telefonía real probada |
| Inmobiliaria Pehuén Sur | Familiar chica, Temuco | Pide más información | Crear casos a mano, correos, aviso y retención por escrito, hablar con una persona, 4 a 6 UF al mes |
| Grupo Integra Ciudad | Mediana-grande, integración social DS 19 | Pide más información; con lo de hoy no haría piloto | Cierre con foto y confirmación del propietario, informe SERVIU, carga a Planok, perfiles separados |
| Nexo Hábitat | Pequeña proptech | Pide la propuesta, sin compromiso | Enlace a la constructora con aceptar y declinar, endpoint para su app, traza verificable con imágenes |
| Inmobiliaria Las Tranqueras S.A. | Grande regulada, SAP | Solo información por escrito y demo con datos ficticios | SAP bidireccional, región sudamericana, ISO o SOC 2, licitación (9 a 12 meses) |
| Inmobiliaria Puerto Alegre | Mediana, edificios en altura en la costa | Avanza con cautela: piloto en observación en un edificio | Respuesta sobre ComunidadFeliz y Edifito, separación por edificio, aviso y DPA, umbral de fracaso |
| Inmobiliaria Maitén | Clase media, constructoras externas | Espera la propuesta de piloto interno | Carga manual con fecha real, registro de la notificación a la constructora, metadatos de fotos, salida sin amarre |
| Renta Viva | Operador multifamily de arriendo | Solo evaluación técnica sin datos personales | Leer Zendesk y escribir en BigQuery, offline, región y LLM de respaldo resueltos, sin pago adelantado |
| Inmobiliaria Quebrada Verde | Mediana, casas en La Serena y Coquimbo | Llevará al directorio un piloto chico en observación | Fotos en el respaldo, proveedores y retención, cláusula de salida, migración del historial con fotos |
| Grupo Faro Sur | Grande, bajo supervisión tras demanda del SERNAC | Sigue conversando, sin piloto | Terreno offline con fotos solo desde la app, traza verificable, correo saliente, separación, DPA |
| Rauco Viviendas | Pequeña-mediana, loteos DS 1 rurales | Sigue con cautela, sin dinero | Soporte presencial y de sábado, contratos de datos y retención corta, menos de $250.000 al mes, direcciones tipo «Mz 4 Casa 12» |

## 9. Límites de esta investigación y qué validar con empresas reales

**Límites.**

- Todo es simulado: perfiles, cifras, conflictos y agendas ocultas los inventó un modelo. Las frecuencias cuentan menciones en 16 conversaciones ficticias, no prevalencia en el mercado.
- Comprador y oferente son modelos de la misma familia: más razonables y articulados que una persona real. La fricción real será mayor y las objeciones menos ordenadas.
- El oferente solo conocía el dossier; parte de sus errores son del dossier y no del producto (sección 6).
- Las reflexiones privadas muestran motivaciones que en una reunión real no se dicen; no hay forma de comprobarlas.
- Nadie probó el producto con usuarios: lo de experiencia de uso (celular del contratista, adultos mayores, audio real) es hipótesis.
- Las decisiones finales tienen sesgo hacia la cautela amable (sección 8).

**Qué validar primero con empresas reales (preguntas para las primeras reuniones):**

1. ¿Por qué canal entra hoy cada reclamo y en qué proporción (teléfono, WhatsApp personal o de empresa, correo, presencial, plataforma)? ¿Quién lo transcribe y dónde?
2. Si mañana tuvieran un formulario interno que aplica las reglas de garantía y deriva a la constructora, ¿lo usaría el equipo sin el agente de voz? ¿Cuántos minutos al día les costaría?
3. ¿Cómo identifican las viviendas (torre, block, manzana, lote, etapa, letra)? Pedir un extracto real del maestro de unidades.
4. ¿Cuántas constructoras, subcontratistas y administraciones tendrían acceso? ¿Aceptarían un correo con un enlace para responder sin cuenta? ¿Quién de la constructora respondería?
5. Cuando la constructora alega «mal uso», ¿qué evidencia les falta hoy para discutirlo? ¿Una foto con hora del servidor y la conformidad del propietario cambiaría algo con su abogado?
6. ¿Qué le exige el directorio, el fondo, el banco o el SERVIU en los próximos seis meses, y en qué formato?
7. ¿Qué pasa hoy con una filtración activa un viernes en la noche? ¿Quién está de turno y cómo se le avisa?
8. ¿Qué requisitos pone su área legal o TI antes de cargar un dato real (DPA, región, pentest, certificación)? ¿Es negociable que los datos se procesen fuera de Chile?
9. ¿Cuánto pagan hoy por lo que esto reemplazaría (call center, horas de coordinación, garantías perdidas) y cuál es su techo mensual?
10. ¿Quién del equipo operaría el piloto, qué dejaría de hacer y qué cifra al final de 6 semanas les diría que no sirvió?
11. ¿Qué proyecto elegirían para un piloto, y tiene algún litigio o reclamo formal abierto?
12. Probar con ellos, en su teléfono, una llamada desviada real y un cierre desde el celular de un técnico o contratista.
13. ¿Quién revisa hoy los casos rechazados por mal uso o fuera de plazo, y en qué plazo? ¿Quedan registrados en algún lado?

## Anexo A. Matriz empresa × hallazgo

Una «x» marca que la empresa cuenta en la frecuencia del hallazgo, según el campo «Prioridad y frecuencia» de cada uno. Se generó a partir de esos campos el 19-12-2026; si se edita un hallazgo, hay que regenerarla. Abreviaturas: Rau = Raulí, Vér = Vértice, Lum = Lumen, Bah = Bahía, And = Andes, Tam = Tamarugal, Peh = Pehuén, Int = Integra, Nex = Nexo, LTr = Las Tranqueras, PAl = Puerto Alegre, Mai = Maitén, RVi = Renta Viva, QVe = Quebrada Verde, FSu = Faro Sur, Rco = Rauco.

| ID | Rau | Vér | Lum | Bah | And | Tam | Peh | Int | Nex | LTr | PAl | Mai | RVi | QVe | FSu | Rco | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H-01 | x | x |  |  | x | x | x | x | x | x | x | x |  | x | x | x | 13 |
| H-02 | x | x |  |  |  | x | x | x |  | x |  |  |  | x |  | x | 8 |
| H-03 | x | x |  |  |  |  |  |  | x | x |  | x | x | x | x | x | 9 |
| H-04 |  |  | x |  |  |  |  |  |  |  | x |  |  |  |  |  | 2 |
| H-05 | x | x |  | x |  |  |  |  |  |  |  |  |  |  |  |  | 3 |
| H-06 | x | x | x | x |  | x | x | x |  | x | x |  | x | x | x | x | 13 |
| H-07 |  |  | x |  | x | x | x | x | x | x | x |  | x | x | x | x | 12 |
| H-08 | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | 16 |
| H-09 | x | x | x |  | x | x |  | x | x |  | x | x | x | x | x | x | 13 |
| H-10 | x | x | x | x |  | x | x | x |  | x | x |  | x | x | x | x | 13 |
| H-11 |  |  |  |  | x | x | x |  | x |  | x | x | x | x | x | x | 10 |
| H-12 |  | x | x | x | x |  |  |  |  |  |  |  |  |  |  |  | 4 |
| H-13 | x | x |  | x | x |  |  |  | x |  | x |  |  |  |  |  | 6 |
| H-14 | x | x |  | x |  | x | x | x |  | x | x | x |  |  |  |  | 9 |
| H-15 | x |  | x | x |  |  |  | x |  |  |  |  |  |  |  |  | 4 |
| H-16 | x |  | x |  | x |  |  | x |  |  |  | x |  |  | x |  | 6 |
| H-17 |  |  |  |  | x | x | x | x | x |  | x | x | x | x | x |  | 10 |
| H-18 | x | x |  | x |  |  |  |  | x |  | x | x |  |  |  |  | 6 |
| H-19 | x |  | x | x |  | x | x | x | x |  | x | x |  | x | x | x | 12 |
| H-20 |  | x |  | x | x |  |  | x |  | x |  |  | x | x |  | x | 8 |
| H-21 | x | x | x |  | x | x |  | x | x | x | x |  | x | x | x |  | 12 |
| H-22 | x | x |  |  |  |  | x | x | x |  | x |  | x |  | x | x | 9 |
| H-23 | x |  | x |  | x |  |  | x | x | x | x | x | x |  |  |  | 9 |
| H-24 |  |  |  |  |  |  |  |  | x |  |  | x |  |  | x |  | 3 |
| H-25 | x | x | x | x | x |  | x | x | x | x | x | x | x | x |  | x | 14 |
| H-26 | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | 16 |
| H-27 | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | x | 16 |
| H-28 | x | x | x | x |  | x | x | x | x |  | x | x | x | x |  | x | 13 |
| H-29 | x | x | x | x |  | x |  |  | x |  | x | x |  |  |  |  | 8 |
| H-30 | x |  |  | x |  | x | x |  | x | x |  | x | x | x |  | x | 10 |
| H-31 | x | x | x | x | x | x | x | x |  | x |  |  |  | x | x | x | 12 |
| H-32 | x | x |  |  | x | x | x |  |  | x |  |  | x |  | x | x | 9 |
| H-33 |  |  |  |  |  |  | x |  |  |  |  |  |  | x |  | x | 3 |
| H-34 |  |  |  | x |  | x |  | x |  |  | x |  |  |  |  |  | 4 |
| H-35 | x |  |  |  |  |  | x | x |  | x | x | x |  |  |  |  | 6 |
| H-36 | x | x |  | x |  | x |  |  | x | x | x | x |  | x | x | x | 11 |
| H-37 | x |  |  | x |  | x | x | x |  | x |  | x |  |  |  |  | 7 |
| H-38 |  |  |  | x |  |  |  |  |  |  |  | x | x |  |  | x | 4 |
| H-39 |  | x |  |  |  |  |  |  |  | x | x |  | x | x |  |  | 5 |
| H-40 |  |  |  |  |  |  |  |  | x |  |  | x |  |  |  |  | 2 |
| H-41 |  |  | x |  |  |  | x |  |  |  |  |  | x |  | x | x | 5 |
| H-42 |  |  | x | x |  |  |  |  |  | x |  |  | x | x | x |  | 6 |
| H-43 |  |  | x |  | x |  |  |  | x | x | x |  | x |  | x |  | 7 |
| H-44 | x |  | x |  | x | x | x | x | x | x | x | x | x | x | x | x | 14 |
| H-45 | x | x |  | x | x | x | x | x | x | x | x | x | x | x | x | x | 15 |
| H-46 |  |  |  |  |  |  |  |  | x | x |  |  | x |  | x |  | 4 |
| H-47 |  |  |  |  |  |  |  |  |  |  |  | x |  |  |  |  | 1 |
| H-48 |  | x | x | x |  |  |  |  |  |  |  |  |  | x | x | x | 6 |
| H-49 |  |  |  |  | x | x | x |  | x | x |  |  |  | x |  | x | 7 |
| H-50 | x | x |  | x | x | x |  | x | x | x | x | x | x | x | x |  | 13 |
| H-51 |  | x |  | x |  |  |  |  |  |  |  |  |  |  |  |  | 2 |
| H-52 |  |  |  |  |  |  | x |  |  |  |  |  |  |  |  | x | 2 |
| H-53 |  | x |  | x |  | x |  |  | x | x |  | x |  |  |  | x | 7 |
| H-54 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | 0 |
| H-55 |  |  |  |  | x |  |  |  |  |  |  |  | x |  |  |  | 2 |
| H-56 |  |  | x |  |  | x |  |  |  | x |  | x | x |  | x |  | 6 |
| H-57 |  |  |  | x |  |  | x |  |  |  |  |  |  | x |  | x | 4 |
| H-58 | x |  |  |  |  |  | x | x |  |  | x |  |  |  | x |  | 5 |
| H-59 | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | comparte H-21 |
| Total | 32 | 29 | 24 | 29 | 23 | 28 | 28 | 28 | 29 | 30 | 30 | 29 | 29 | 29 | 29 | 30 | |

H-54 no tiene empresas: es un hallazgo del contraste con el código. H-46 cuenta a las empresas que dieron volúmenes, aunque el hallazgo nace del código.
