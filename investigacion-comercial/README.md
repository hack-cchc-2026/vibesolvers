# Investigación comercial simulada

> **Todo lo de esta carpeta es una simulación. No hubo reuniones con empresas reales.** Las 16 inmobiliarias, sus personas, sus correos y sus conversaciones son ficticias: las escribieron modelos Claude (Opus y Sonnet) con perfiles inventados. Si un nombre coincide con el de una empresa o persona real, es casualidad.

Sirve para encontrar huecos, objeciones probables y preguntas que el equipo no se había hecho. No dice si el mercado quiere ATALAYA, cuánto pagaría ni cuánto mejora la postventa, y no forma parte de la solución que se evalúa.

| Qué | Dónde |
| --- | --- |
| Hallazgos, prioridades y corte mínimo para un piloto | [`HALLAZGOS.md`](HALLAZGOS.md) |
| Cómo se hizo, qué sabía cada agente y qué límites tiene | [`metodologia.md`](metodologia.md) |
| Prueba de que cada comprador no vio a los otros | [`verificacion-aislamiento.md`](verificacion-aislamiento.md) |
| Perfil ficticio de cada inmobiliaria | [`perfiles/`](perfiles/) |
| Conversación simulada con cada una | [`conversaciones/`](conversaciones/) |
| Evaluación que escribió cada comprador simulado | [`evaluaciones/`](evaluaciones/) |
| Lo que sabía el oferente y con qué reglas respondía | [`oferente/`](oferente/) y [`herramientas/`](herramientas/) |

**Cómo leerla:**

- Los hallazgos describen el código del 19/12, cuando se hicieron las reuniones. Cuáles siguen pendientes se revisa en [`piloto-en-terreno.md`](../ATALAYA/docs/piloto-en-terreno.md).
- Las conversaciones y evaluaciones se dejaron como las escribieron los modelos, también donde suponen cosas que no son, como el tamaño del equipo. Solo se cambiaron tres correos ficticios a dominios `.example`, para que no coincidan con uno real.
- El dossier del oferente dice que el Estado pagó por reparar 9.104 departamentos. La fuente habla de 41 conjuntos con 9.104 departamentos en total; la cifra corregida está en el [README](../README.md#el-problema).
