// Fichas de humedad, condensación y fisuras. Texto propio, parafraseado del manual de la CChC
// (ver FUENTES en tipos.ts); la página es la impresa en el manual. Cuando algo es práctica
// habitual y no sale del manual, la sección de la fuente lo dice.

import type { Ficha } from "./tipos.ts";

export const FICHAS_HUMEDAD: Ficha[] = [
  {
    id: "condensacion-vidrios",
    titulo: "Vidrios y marcos mojados en la mañana (condensación)",
    claves: [
      "vidrios mojados en la mañana",
      "ventanas empañadas",
      "agua en el marco de la ventana",
      "las ventanas sudan",
      "gotas en los vidrios",
      "se junta agua en el riel",
      "condensación",
    ],
    explicacion:
      "Es condensación: el vapor del aire de adentro se vuelve agua al tocar el vidrio frío; pasa más en invierno, en las mañanas y en las piezas que dan al sur.",
    preguntar: [
      "¿Pasa más en las mañanas o en los días fríos?",
      "¿Ventilan un rato todos los días, aunque sea en la mañana?",
      "¿Usan estufa a parafina o a gas, o secan ropa adentro?",
    ],
    hacer:
      "Secar los vidrios a primera hora, abrir un poco las ventanas cada día para que corra aire, no secar ropa adentro y, si hay estufa prendida, dejar una ventana entreabierta.",
    agendar_si:
      "Si el agua aparece en el muro aunque ventilen, o entra agua desde afuera cuando llueve.",
    tipo: "uso",
    partida: "ventanas_aluminios",
    categoria: "humedad",
    fuente: { doc: "cchc-2022", seccion: "Ficha C-5, humedad por condensación", pagina: "32-33" },
  },
  {
    id: "hongos-muro",
    titulo: "Hongos o manchas negras en esquinas, cielos o detrás de muebles",
    claves: [
      "hongos en la pared",
      "manchas negras en la esquina",
      "moho en el dormitorio",
      "puntitos negros en el cielo",
      "huele a humedad",
      "hongos detrás del ropero",
      "hongo en el closet",
    ],
    explicacion:
      "Los hongos crecen donde hay humedad y poca luz: casi siempre es condensación que no alcanza a secarse en rincones sin ventilación.",
    preguntar: [
      "¿Las manchas están en un muro que da hacia afuera o en uno que da al baño?",
      "¿El muro está mojado al tacto o solo manchado?",
      "¿Hay muebles pegados a esa pared?",
      "¿Ventilan en la mañana?",
    ],
    hacer:
      "Limpiar la mancha con un producto antihongos, separar los muebles unos centímetros de la pared, correr las cortinas y ventilar a diario; preferir calefacción seca (eléctrica o con ducto al exterior).",
    agendar_si:
      "Si el muro está mojado al tacto, la mancha crece rápido aunque ventilen o está junto a un baño o cocina: puede ser una filtración.",
    tipo: "uso",
    partida: "pinturas_revestimientos",
    categoria: "humedad",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas C-5 y C-6, condensación y ventilación",
      pagina: "32-34",
    },
  },
  {
    id: "humedad-primer-anio",
    titulo: "Muros húmedos o pintura que se suelta el primer año",
    claves: [
      "departamento nuevo con humedad",
      "recién nos cambiamos y hay humedad",
      "la pintura se está soltando",
      "muros húmedos casa nueva",
      "primer invierno en el depto",
    ],
    explicacion:
      "Una vivienda nueva todavía está secando el agua que llevan el hormigón, los morteros y los ladrillos; el primer año eso demora y se nota más en invierno.",
    preguntar: [
      "¿Hace cuánto recibieron la vivienda?",
      "¿Ventilan todos los días, idealmente abriendo ventanas en lados opuestos?",
      "¿Qué calefacción usan?",
    ],
    hacer:
      "Ventilar todos los días con corriente de aire cruzada y usar calefacción seca; si no se puede, usar lo menos posible estufas a parafina o gas.",
    agendar_si:
      "Si hay agua escurriendo, la mancha está en un punto fijo que no seca o aparece con la lluvia.",
    tipo: "uso",
    partida: "pinturas_revestimientos",
    categoria: "humedad",
    fuente: { doc: "cchc-2022", seccion: "Ficha C-1, humedad del primer año", pagina: "30" },
  },
  {
    id: "estufa-parafina-gas",
    titulo: "Estufa a parafina o a gas y mucha humedad adentro",
    claves: [
      "estufa a parafina",
      "estufa a gas",
      "desde que prendo la estufa se moja todo",
      "estufa en la noche",
      "calefacción y humedad",
      "gotea el cielo con la estufa",
    ],
    explicacion:
      "Las estufas a parafina y a gas sin ducto botan vapor de agua al quemar, y ese vapor se condensa en muros y vidrios.",
    preguntar: [
      "¿Qué estufa usan y por cuántas horas al día?",
      "¿La dejan prendida en la noche mientras duermen?",
      "¿Dejan alguna ventana entreabierta mientras está prendida?",
    ],
    hacer:
      "No usarla por muchas horas ni de noche durmiendo, dejar una ventana entreabierta mientras está prendida y preferir calefacción eléctrica o con salida de gases al exterior.",
    agendar_si: "Si la humedad sigue igual sin estufa y ventilando, o si huele a gas.",
    tipo: "uso",
    partida: "general",
    categoria: "humedad",
    fuente: { doc: "cchc-2022", seccion: "Fichas C-5 y C-6", pagina: "32-34" },
  },
  {
    id: "vapor-bano",
    titulo: "Baño con vapor, cielo con puntos negros o pintura soplada",
    claves: [
      "el baño se llena de vapor",
      "cielo del baño con hongos",
      "pintura del baño se sopla",
      "espejo empañado",
      "el baño no tiene ventana",
      "gotea el cielo del baño después de la ducha",
    ],
    explicacion:
      "El vapor de las duchas calientes se condensa en el cielo y los muros del baño si no sale; el baño necesita ventilar durante y después de la ducha.",
    preguntar: [
      "¿El baño tiene ventana o rejilla de extracción?",
      "¿Dejan la puerta o la ventana abierta un rato después de ducharse?",
      "¿La rejilla está limpia o tapada?",
    ],
    hacer:
      "Ventilar el baño durante y después de cada ducha, limpiar la rejilla de extracción sin cambiar su abertura y limpiar los hongos con un producto antihongos.",
    agendar_si:
      "Si el extractor no funciona o la rejilla no tira aire con el baño cerrado (prueba con un papel).",
    tipo: "uso",
    partida: "pinturas_revestimientos",
    categoria: "humedad",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas C-5 y G-19, extracción forzada de baños",
      pagina: "32-33",
    },
  },
  {
    id: "extractor-bano",
    titulo: "Extractor de baño que no funciona o no tira aire",
    claves: [
      "el extractor no funciona",
      "extractor del baño hace ruido",
      "la rejilla del baño no tira",
      "ventilación del baño no funciona",
      "extractor no prende",
    ],
    explicacion:
      "Los baños sin ventana ventilan por una rejilla conectada a un ducto, a veces con extractor; la abertura de la rejilla viene calibrada y si se tapa o se mueve deja de tirar.",
    preguntar: [
      "¿El extractor prende y suena, o no hace nada?",
      "¿La rejilla está limpia? ¿Alguien la movió o la tapó?",
      "¿Pasa lo mismo en otros baños?",
    ],
    hacer:
      "Limpiar la rejilla con el extractor desenchufado o el automático abajo, sin cambiar su abertura; revisar en el tablero que el automático de ese circuito esté arriba.",
    agendar_si: "Si limpia está y no tira, el extractor no prende o hace ruido fuerte.",
    tipo: "falla",
    partida: "electrico",
    categoria: "electrico",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-19, extracción forzada de baños" },
  },
  {
    id: "humedad-lluvia",
    titulo: "Mancha o humedad que aparece cuando llueve",
    claves: [
      "cuando llueve se moja la pared",
      "mancha que aparece con la lluvia",
      "entra agua por el muro",
      "humedad en muro exterior después de llover",
      "se llueve el techo",
      "gotera cuando llueve",
    ],
    explicacion:
      "Si aparece con la lluvia, el agua entra desde afuera: por la cubierta, por canales o bajadas tapadas, o por sellos de ventanas o ventilaciones gastados.",
    preguntar: [
      "¿Aparece solo cuando llueve o también en días secos?",
      "¿En qué muro, uno que da afuera o el cielo del último piso?",
      "¿Está cerca de una ventana?",
    ],
    hacer:
      "Poner algo que absorba el agua, sacar muebles de esa pared y, en casa, revisar que canales y bajadas no estén tapadas con hojas (sin subir al techo mojado).",
    agendar_si:
      "Casi siempre: si entra agua desde afuera con la lluvia hay que revisar cubierta, sellos o impermeabilización.",
    tipo: "falla",
    partida: "impermeabilizacion",
    categoria: "filtracion",
    fuente: { doc: "cchc-2022", seccion: "Ficha C-2, humedad por lluvia", pagina: "30-31" },
  },
  {
    id: "agua-ventana-lluvia",
    titulo: "Entra agua por la ventana cuando llueve",
    claves: [
      "entra agua por la ventana",
      "se rebalsa el riel de la ventana",
      "agua en el piso bajo la ventana",
      "ventana filtra con la lluvia",
      "se moja el alféizar",
    ],
    explicacion:
      "Las ventanas de corredera botan el agua por unas perforaciones en el riel; si se tapan con tierra, el riel se llena y el agua pasa hacia adentro.",
    preguntar: [
      "¿El agua entra por abajo, por el riel, o por el borde entre el marco y el muro?",
      "¿Los hoyitos de la parte de abajo del marco están limpios?",
    ],
    hacer:
      "Limpiar el riel y destapar los orificios de drenaje del marco antes y durante la temporada de lluvias.",
    agendar_si:
      "Si con el riel limpio igual entra agua, o el agua entra por el borde del marco con el muro (sello dañado).",
    tipo: "mantencion",
    partida: "ventanas_aluminios",
    categoria: "filtracion",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas C-2 y D-9, ventanas de aluminio",
      pagina: "31 y 49",
    },
  },
  {
    id: "mancha-muro-bano",
    titulo: "Mancha húmeda en un muro que da al baño o la cocina",
    claves: [
      "mancha en el muro que da al baño",
      "pared mojada al lado de la ducha",
      "humedad detrás del lavaplatos",
      "muro húmedo cerca de la cocina",
      "mancha que crece al lado del baño",
    ],
    explicacion:
      "Una mancha mojada junto a un baño o cocina puede ser una filtración de cañería o de un sello de la ducha; cuanto antes se revise, menos se pica.",
    preguntar: [
      "¿Está mojada al tacto o solo manchada?",
      "¿Crece cuando alguien se ducha o usa el lavaplatos?",
      "¿A qué altura, cerca del suelo o más arriba?",
    ],
    hacer:
      "No picar ni tapar con pintura; secar la zona y, si está goteando, cerrar la llave de paso del baño o de la cocina.",
    agendar_si: "Siempre que el muro esté mojado o la mancha crezca: es para visita técnica.",
    tipo: "falla",
    partida: "agua_desagues",
    categoria: "filtracion",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-1, agua fría", pagina: "74" },
  },
  {
    id: "jardinera-terraza",
    titulo: "Humedad bajo una jardinera o una terraza con plantas",
    claves: [
      "humedad bajo la jardinera",
      "jardinera filtra",
      "terraza se moja abajo",
      "despiche tapado",
      "el vecino de abajo tiene humedad por mi jardinera",
    ],
    explicacion:
      "Las jardineras tienen un desagüe (despiche) y una impermeabilización; si las raíces o la tierra tapan el desagüe, el agua de riego se acumula y busca salida.",
    preguntar: [
      "¿Cada cuánto riegan?",
      "¿El desagüe de la jardinera bota agua cuando riegan?",
      "¿Picaron la tierra cerca de los bordes?",
    ],
    hacer:
      "Destapar el desagüe, soltar la tierra para que drene, regar menos y no picar los bordes con herramientas.",
    agendar_si:
      "Si con el desagüe libre igual aparece humedad abajo: puede estar dañada la impermeabilización.",
    tipo: "mantencion",
    partida: "impermeabilizacion",
    categoria: "filtracion",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas C-3 y C-4, humedad en jardineras y jardines",
      pagina: "31-32",
    },
  },
  {
    id: "fisura-yeso",
    titulo: "Fisura fina en tabique, unión de planchas o encuentro de muro con tabique",
    claves: [
      "fisura en la pared",
      "grieta en el tabique",
      "trizadura en el yeso",
      "raya en la pared",
      "se partió el yeso",
      "grieta en la esquina",
      "fisura donde se junta el muro con el tabique",
      "rajadura fina",
    ],
    explicacion:
      "Los materiales se dilatan y contraen con la temperatura y la humedad; en uniones de planchas o de materiales distintos aparecen fisuras finas, y por eso a veces se dejan canterías para que la fisura salga ahí. No es un problema estructural.",
    preguntar: [
      "¿Es una línea fina, como un pelo, o se puede meter una moneda?",
      "¿Está en una unión, una esquina o donde se junta el muro con el tabique?",
      "¿Ha ido creciendo?",
    ],
    hacer:
      "Es reparación de mantención: abrir apenas la fisura, sellar con un sellante elástico pintable y volver a pintar; revisar tabiques cada dos años y después de un sismo.",
    agendar_si:
      "Si es ancha, diagonal, crece, aparece en una viga, pilar o losa, o las puertas empezaron a descuadrarse.",
    tipo: "mantencion",
    partida: "pinturas_revestimientos",
    categoria: "terminaciones",
    fuente: {
      doc: "cchc-2012",
      seccion: "7.1.4, fisuras por retracción, expansión y contracción (canterías)",
      pagina: "19",
    },
  },
  {
    id: "fisura-retraccion-hormigon",
    titulo: "Fisuras finas en cielos o muros de hormigón",
    claves: [
      "fisura en el cielo",
      "grietas finas en el techo",
      "fisuras en muro de hormigón",
      "trizaduras en la losa",
      "el cielo está trizado",
    ],
    explicacion:
      "El hormigón se retrae al fraguar y deja fisuras finas en cielos y muros; son normales, no restan resistencia ante sismos y su reparación es parte de la mantención.",
    preguntar: [
      "¿Son líneas finas o se ve una abertura?",
      "¿Hay humedad o manchas junto a la fisura?",
      "¿Aparecieron de golpe, por ejemplo después de un sismo?",
    ],
    hacer: "Sellar con masilla o sellante elástico pintable y repintar.",
    agendar_si:
      "Si la fisura es ancha, tiene desnivel entre los bordes, crece o sale agua por ella.",
    tipo: "mantencion",
    partida: "pinturas_revestimientos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha C-7, fisuras por retracción", pagina: "34" },
  },
  {
    id: "grieta-estructural",
    titulo: "Grieta ancha, diagonal o que crece en vigas, pilares o losas",
    claves: [
      "grieta grande",
      "grieta diagonal",
      "la grieta está creciendo",
      "grieta en la viga",
      "grieta en el pilar",
      "después del temblor se agrietó",
      "se ve el fierro",
      "las puertas se descuadraron",
    ],
    explicacion:
      "Una grieta ancha, diagonal o que crece en un elemento que sostiene la vivienda tiene que verla un profesional; la estructura tiene diez años de responsabilidad legal.",
    preguntar: [
      "¿Dónde está: en un muro de hormigón, una viga, un pilar o el piso?",
      "¿Qué ancho tiene más o menos, cabe una moneda?",
      "¿Apareció después de un sismo o ha ido creciendo?",
    ],
    hacer:
      "No intervenirla ni taparla; sacarle fotos con una regla o moneda al lado para ver si crece.",
    agendar_si: "Siempre: va a visita técnica con prioridad.",
    tipo: "falla",
    partida: "estructura",
    categoria: "terminaciones",
    fuente: {
      doc: "lguc",
      seccion: "Artículo 18, número 1 (ver también manual CChC 2022, ficha D-7)",
    },
    cita: "En el plazo de diez años, en el caso de fallas o defectos que afecten a la estructura soportante del inmueble.",
  },
];
