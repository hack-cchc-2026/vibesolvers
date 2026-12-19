// Fichas de electricidad, calefacción, garantía legal y mantención. Texto propio, parafraseado del manual de la CChC
// (ver FUENTES en tipos.ts); la página es la impresa en el manual. Cuando algo es práctica
// habitual y no sale del manual, la sección de la fuente lo dice.

import type { Ficha } from "./tipos.ts";

export const FICHAS_ELECTRICIDAD: Ficha[] = [
  {
    id: "automatico-salta",
    titulo: "Salta el automático o se cortó la luz en una parte de la casa",
    claves: [
      "saltó el automático",
      "se cortó la luz en una pieza",
      "salta el tapón",
      "se bajó el automático",
      "no hay luz en la cocina",
      "salta cuando prendo el hervidor",
      "breaker",
    ],
    explicacion:
      "Cada automático protege un circuito; salta cuando hay demasiados equipos en ese circuito o uno con falla, y queda en una posición intermedia.",
    preguntar: [
      "¿Fuiste al tablero? ¿Hay algún automático abajo o al medio?",
      "¿Qué estaba enchufado o prendido cuando saltó?",
      "¿Usan alargadores o zapatillas con muchos equipos?",
    ],
    hacer:
      "Bajar el automático completo y volver a subirlo; si salta de nuevo, desenchufar lo de ese circuito y subirlo otra vez, y probar los equipos de a uno. No usar adaptadores para equipos grandes.",
    agendar_si: "Si salta sin nada enchufado o hay olor a quemado.",
    tipo: "uso",
    partida: "electrico",
    categoria: "electrico",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-9 y B-6, instalaciones eléctricas y sobrecarga",
      pagina: "27 y 82",
    },
  },
  {
    id: "diferencial-salta",
    titulo: "Salta el diferencial",
    claves: [
      "salta el diferencial",
      "el diferencial se baja",
      "se corta la luz al enchufar algo",
      "salta cuando llueve",
      "salta con la lavadora",
    ],
    explicacion:
      "El diferencial corta la corriente cuando detecta una fuga, casi siempre por un artefacto con falla o humedad en un enchufe; protege a las personas.",
    preguntar: [
      "¿Salta al enchufar o prender algo en particular?",
      "¿Hay algún enchufe mojado o en la terraza?",
    ],
    hacer:
      "Desenchufar todo, subir el diferencial y enchufar los equipos de a uno para encontrar el que lo hace saltar.",
    agendar_si: "Si salta con todo desenchufado o un enchufe está mojado o quemado.",
    tipo: "uso",
    partida: "electrico",
    categoria: "electrico",
    fuente: {
      doc: "cchc-2012",
      seccion: "7.2.3.7, electricidad (protector diferencial); y manual 2022, ficha G-9",
      pagina: "30",
    },
  },
  {
    id: "enchufe-no-funciona",
    titulo: "Un enchufe o una luz no funciona",
    claves: [
      "el enchufe no funciona",
      "no da corriente el enchufe",
      "una luz no prende",
      "el interruptor no funciona",
      "enchufe suelto",
    ],
    explicacion:
      "Antes de ver el enchufe, conviene descartar el tablero y el artefacto; las tapas dañadas o los enchufes sueltos se cambian.",
    preguntar: [
      "¿Revisaste el tablero? ¿Están todos los automáticos arriba?",
      "¿Probaste con otro aparato en ese enchufe?",
      "Si es una luz, ¿cambiaste la ampolleta?",
    ],
    hacer:
      "Revisar el tablero, probar con otro aparato y, si es una luz, cambiar la ampolleta. No abrir el enchufe.",
    agendar_si: "Si con todo eso sigue sin funcionar o el enchufe está suelto o dañado.",
    tipo: "falla",
    partida: "electrico",
    categoria: "electrico",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-9, instalaciones eléctricas", pagina: "82" },
  },
  {
    id: "enchufe-quemado",
    titulo: "Enchufe caliente, con olor a quemado o que hace chispas",
    claves: [
      "olor a quemado",
      "el enchufe está caliente",
      "chispas en el enchufe",
      "enchufe derretido",
      "enchufe negro",
    ],
    explicacion:
      "Calor, chispas u olor a quemado en un enchufe es riesgo de incendio: no se usa hasta que lo revisen.",
    preguntar: ["¿Qué estaba enchufado ahí?", "¿Usan un adaptador o una zapatilla en ese enchufe?"],
    hacer:
      "Desenchufar lo que esté ahí si se puede sin riesgo, bajar el automático de ese circuito y no usar ese enchufe.",
    agendar_si: "Siempre, con urgencia alta.",
    tipo: "falla",
    partida: "electrico",
    categoria: "electrico",
    urgente: true,
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas B-6 y G-9, prevención de incendios e instalaciones eléctricas",
      pagina: "27 y 82",
    },
  },
  {
    id: "sin-luz-todo",
    titulo: "Sin luz en toda la vivienda",
    claves: [
      "se cortó la luz",
      "no hay luz en todo el depto",
      "sin electricidad",
      "corte de luz",
      "apagón",
    ],
    explicacion:
      "Si no hay luz en toda la vivienda, puede ser un corte de la distribuidora o el automático general.",
    preguntar: [
      "¿Los vecinos o los espacios comunes tienen luz?",
      "¿El automático general del tablero está arriba?",
    ],
    hacer:
      "Si es corte externo, bajar los automáticos para que los equipos no se dañen al volver la luz; si solo es tu vivienda, revisar el general y el diferencial.",
    agendar_si: "Si el general no sube o vuelve a saltar sin nada conectado.",
    tipo: "uso",
    partida: "electrico",
    categoria: "electrico",
    urgente: true,
    fuente: { doc: "cchc-2022", seccion: "Ficha G-9, instalaciones eléctricas", pagina: "82" },
  },
  {
    id: "campana-cocina",
    titulo: "La campana de la cocina no tira o gotea grasa",
    claves: [
      "la campana no tira",
      "la campana no aspira",
      "campana con grasa",
      "filtro de la campana",
      "campana no funciona",
    ],
    explicacion:
      "La campana pierde succión cuando el filtro está lleno de grasa; el filtro se limpia o cambia según el fabricante.",
    preguntar: ["¿Cuándo se limpió o cambió el filtro?", "¿Prende la luz y el motor?"],
    hacer:
      "Desenchufar, limpiar la rejilla con desengrasante y cambiar o limpiar el filtro según el fabricante.",
    agendar_si:
      "Si no prende: es un artefacto con garantía del proveedor, se ve con su servicio técnico.",
    tipo: "mantencion",
    partida: "griferia_sanitarios",
    categoria: "electrico",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-11, artefactos de cocina", pagina: "84" },
  },
  {
    id: "artefactos-cocina",
    titulo: "Horno, encimera o lavavajillas que no funciona",
    claves: [
      "el horno no calienta",
      "la encimera no prende",
      "el lavavajillas no funciona",
      "la cocina no enciende",
      "el horno eléctrico",
    ],
    explicacion:
      "Horno, encimera, campana y lavavajillas tienen garantía de su proveedor: los repara su servicio técnico, no la constructora, salvo que falle la conexión.",
    preguntar: [
      "¿Le llega corriente o gas? ¿El automático está arriba?",
      "¿Tienes a mano la garantía o la marca?",
    ],
    hacer:
      "Revisar el automático y la llave de gas; si eso está bien, contactar al servicio técnico del fabricante con la garantía.",
    agendar_si: "Si el problema es la conexión eléctrica o de gas del artefacto, no el artefacto.",
    tipo: "falla",
    partida: "griferia_sanitarios",
    categoria: "electrico",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-11, artefactos de cocina", pagina: "84" },
  },
  {
    id: "calefaccion-central",
    titulo: "La calefacción central o por losa no calienta",
    claves: [
      "la calefacción no calienta",
      "losa radiante fría",
      "radiador frío",
      "el termostato",
      "calefacción central no funciona",
    ],
    explicacion:
      "La calefacción central se prende sola cuando el termostato marca menos que la temperatura fijada; tapar radiadores con muebles o cortinas le quita rendimiento.",
    preguntar: [
      "¿Qué temperatura marca el termostato y a cuánto está fijado?",
      "¿Los radiadores están tapados con muebles o cortinas?",
      "¿Le pasa a los vecinos?",
    ],
    hacer:
      "Revisar el termostato (pilas y temperatura fijada, unos 20 grados en invierno) y despejar los radiadores; si les pasa a otros, avisar a la administración.",
    agendar_si: "Si con el termostato bien regulado no calienta y a los vecinos sí.",
    tipo: "uso",
    partida: "gas_calefaccion",
    categoria: "otro",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-14 y B-5, calefacción centralizada y ahorro de energía",
      pagina: "26",
    },
  },
  {
    id: "plazos-garantia",
    titulo: "Cuánto dura la garantía: plazos de la ley",
    claves: [
      "cuánto dura la garantía",
      "plazo de garantía",
      "está en garantía",
      "garantía legal",
      "hasta cuándo me cubren",
      "años de garantía",
    ],
    explicacion:
      "La ley da diez años para la estructura, cinco para elementos constructivos e instalaciones y tres para terminaciones. Los diez y cinco años se cuentan desde la recepción municipal; los tres, desde la inscripción a tu nombre en el Conservador.",
    preguntar: [
      "¿Cuándo recibieron la vivienda o la inscribieron a su nombre?",
      "¿Qué es lo que falla?",
    ],
    hacer:
      "Decirle el plazo que corresponde a lo que falla y registrar el reclamo; si está fuera de plazo, igual se registra y se explica.",
    agendar_si: "Lo decide la regla de garantía según la partida y la fecha, no la ficha.",
    tipo: "informacion",
    partida: "general",
    categoria: "otro",
    fuente: { doc: "lguc", seccion: "Artículo 18, incisos finales" },
    cita: "En el plazo de tres años, si hubiesen fallas o defectos que afecten a elementos de terminaciones o de acabado de las obras.",
  },
  {
    id: "que-no-cubre",
    titulo: "Qué no cubre la garantía de la inmobiliaria",
    claves: [
      "eso no lo cubre la garantía",
      "por qué no me cubren",
      "eso es culpa mía",
      "qué cubre la garantía",
      "mal uso",
      "falta de mantención",
    ],
    explicacion:
      "La inmobiliaria responde por defectos de diseño o construcción. No cubre lo que viene de mal uso o falta de mantención, ni de ampliaciones o cambios hechos después de la compra; y los artefactos (calefón, horno, grifería) tienen garantía de su proveedor.",
    preguntar: [
      "¿Hicieron algún cambio o ampliación en esa parte?",
      "¿Cuándo fue la última mantención?",
    ],
    hacer:
      "Explicarlo sin culpar, dar el consejo de la ficha que corresponda y, si hay duda, registrar igual para que lo vea un técnico.",
    agendar_si: "Si hay duda razonable de que sea un defecto de construcción.",
    tipo: "informacion",
    partida: "general",
    categoria: "otro",
    fuente: {
      doc: "cchc-2022",
      seccion:
        "Uso y mantención; fichas B-3 (ampliaciones), G-5, G-6 y G-8 (garantía del proveedor); OGUC art. 1.2.3",
      pagina: "9 y 24",
    },
  },
  {
    id: "ampliaciones",
    titulo: "Quiero botar un muro, cerrar la terraza o ampliar",
    claves: [
      "quiero botar un muro",
      "cerrar la terraza",
      "ampliar la casa",
      "sacar un tabique",
      "hacer una remodelación",
      "picar un muro",
    ],
    explicacion:
      "Toda ampliación o modificación necesita permiso municipal y revisar los planos con un profesional; los muros, pilares, vigas y losas no se pican sin autorización del calculista, y en edificios hace falta la aprobación de la comunidad.",
    preguntar: ["¿Es casa o departamento?", "¿Qué elemento quiere modificar?"],
    hacer:
      "Consultar a un profesional con los planos y pedir el permiso de obra menor en la municipalidad; las fallas que vengan de esos trabajos no las cubre la garantía.",
    agendar_si: "No corresponde visita de postventa: es una consulta.",
    tipo: "informacion",
    partida: "general",
    categoria: "otro",
    fuente: { doc: "cchc-2022", seccion: "Ficha B-3, ampliaciones y modificaciones", pagina: "24" },
  },
  {
    id: "programa-mantencion",
    titulo: "Qué mantenciones hacer y cada cuánto",
    claves: [
      "qué mantención tengo que hacer",
      "cada cuánto hay que revisar",
      "calendario de mantención",
      "mantenciones de la casa",
      "qué tengo que revisar antes del invierno",
    ],
    explicacion:
      "El manual trae un programa mínimo de mantención con meses sugeridos; hacerlo alarga la vida útil y es condición para que las fallas no se atribuyan a falta de mantención.",
    preguntar: ["¿Es casa o departamento?", "¿Hay algo en particular que le preocupe?"],
    hacer:
      "Lo principal: calefón o caldera una vez al año con técnico SEC; antes de las lluvias, canales, bajadas y drenajes de ventanas; sellos de silicona una vez al año; gomas de llaves y sifones cada uno o dos años; fragüe, pintura y fisuras de tabiques cada dos años; lubricar bisagras y chapas una o dos veces al año; reapretar el tablero eléctrico con técnico SEC cada cinco años.",
    agendar_si: "No corresponde visita: es información.",
    tipo: "informacion",
    partida: "general",
    categoria: "otro",
    fuente: {
      doc: "cchc-2022",
      seccion: "A, programa de mantención de la vivienda; y fichas D, E, F y G",
      pagina: "10-19",
    },
  },
];
