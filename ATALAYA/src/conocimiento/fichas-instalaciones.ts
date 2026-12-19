// Fichas de agua, desagües, gas y agua caliente. Texto propio, parafraseado del manual de la CChC
// (ver FUENTES en tipos.ts); la página es la impresa en el manual. Cuando algo es práctica
// habitual y no sale del manual, la sección de la fuente lo dice.

import type { Ficha } from "./tipos.ts";

export const FICHAS_INSTALACIONES: Ficha[] = [
  {
    id: "filtracion-activa",
    titulo: "Cae agua ahora: cañería rota o filtración activa",
    claves: [
      "se rompió una cañería",
      "está saliendo agua",
      "se está inundando",
      "cae agua del techo",
      "chorro de agua",
      "filtración",
      "se revienta el flexible",
    ],
    explicacion:
      "Ante cualquier filtración, por chica que sea, lo primero es cortar el agua en la llave de paso para limitar el daño.",
    preguntar: [
      "¿Está cayendo agua en este momento?",
      "¿Sabes dónde está la llave de paso del depto o del baño?",
      "¿De dónde sale, del techo, de un muro o de un artefacto?",
    ],
    hacer:
      "Cerrar la llave de paso (la del artefacto o la general), poner baldes y toallas, y bajar el automático si el agua está cerca de enchufes o luces.",
    agendar_si: "Siempre, con urgencia alta.",
    tipo: "falla",
    partida: "agua_desagues",
    categoria: "filtracion",
    urgente: true,
    fuente: { doc: "cchc-2022", seccion: "Ficha G-1, agua fría", pagina: "74" },
  },
  {
    id: "gotera-cielo-vecino",
    titulo: "Gotera o mancha en el cielo que viene del depto de arriba",
    claves: [
      "gotera en el techo",
      "mancha en el cielo",
      "gotea del departamento de arriba",
      "el vecino de arriba me está mojando",
      "agua por la lámpara",
      "gotera",
    ],
    explicacion:
      "Si el agua baja del depto de arriba, el origen está en su baño, cocina o terraza; hay que cortarlo allá y revisar ambos lados.",
    preguntar: [
      "¿Gotea ahora o es solo una mancha?",
      "¿Está bajo el baño o la cocina del depto de arriba?",
      "¿Pudiste hablar con el vecino o con conserjería?",
    ],
    hacer:
      "Avisar al vecino o a conserjería para que cierren su llave de paso, poner un balde y, si sale agua por una lámpara, bajar ese automático y no usarla.",
    agendar_si: "Siempre: urgencia alta si gotea ahora; si es solo una mancha seca, media.",
    tipo: "falla",
    partida: "agua_desagues",
    categoria: "filtracion",
    urgente: true,
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-1 y B-4 (seguro de hogar y daños a vecinos)",
      pagina: "25 y 74",
    },
  },
  {
    id: "llave-de-paso",
    titulo: "Dónde están y cómo se usan las llaves de paso",
    claves: [
      "dónde está la llave de paso",
      "cómo corto el agua",
      "llave general del agua",
      "cortar el agua del baño",
    ],
    explicacion:
      "Hay una llave de paso general cerca del medidor y normalmente una por recinto (baño, cocina) o por artefacto; conviene conocerlas y moverlas de vez en cuando.",
    preguntar: ["¿Es casa o departamento?", "¿Necesitas cortar el agua ahora?"],
    hacer:
      "Buscar la llave del recinto (bajo el lavamanos, el lavaplatos o en un registro del muro) o la general junto al medidor; moverlas una vez al año para que no se peguen.",
    agendar_si: "Si la llave de paso no cierra o gotea.",
    tipo: "informacion",
    partida: "agua_desagues",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-1 y G-2, agua fría y caliente",
      pagina: "74-75",
    },
  },
  {
    id: "llave-gotea-boca",
    titulo: "La llave gotea por la boca",
    claves: [
      "la llave gotea",
      "gotea el grifo",
      "la llave no cierra bien",
      "gotea la ducha",
      "la llave del lavaplatos gotea",
      "goteo constante",
      "la llave queda goteando",
    ],
    explicacion:
      "La grifería se cierra suave; si gotea por la boca suele estar mal cerrada o con la goma gastada, que se cambia cada un par de años.",
    preguntar: [
      "¿Gotea por la boca o por la base, donde se junta con el lavaplatos?",
      "¿Probaste cerrarla firme, sin forzar?",
      "¿Es monomando (una palanca) o de dos llaves?",
    ],
    hacer:
      "Cerrarla firme sin forzar; si sigue goteando, cambiar gomas y argollas (cada dos años es mantención), o dejarla cerrada desde la llave de paso del artefacto.",
    agendar_si: "Si es nueva y gotea, o gotea aunque esté bien cerrada.",
    tipo: "mantencion",
    partida: "griferia_sanitarios",
    categoria: "gasfiteria",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-6, grifería", pagina: "79" },
  },
  {
    id: "llave-gotea-base",
    titulo: "Gotea por la base de la llave o por el flexible bajo el lavaplatos",
    claves: [
      "gotea por abajo de la llave",
      "gotea el flexible",
      "agua bajo el lavaplatos",
      "se moja el mueble de abajo",
      "gotea la conexión",
      "gotea bajo el lavamanos",
    ],
    explicacion:
      "Si el agua sale por la base o por los flexibles de conexión, es una pieza suelta o dañada: hay que cortarla en la llave del artefacto.",
    preguntar: [
      "¿El agua sale por la base de la llave o por los flexibles de abajo?",
      "¿Gotea todo el tiempo o solo al usarla?",
    ],
    hacer:
      "Cerrar la llave de paso de ese artefacto, poner un recipiente y no tirar ni doblar los flexibles.",
    agendar_si: "Sí, para visita técnica.",
    tipo: "falla",
    partida: "griferia_sanitarios",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-5 y G-6, artefactos y grifería",
      pagina: "78-79",
    },
  },
  {
    id: "aireador-poco-chorro",
    titulo: "Sale poca agua o el chorro sale disparejo",
    claves: [
      "sale poca agua",
      "poca presión en la llave",
      "el chorro sale para los lados",
      "sale un hilito de agua",
      "baja presión",
    ],
    explicacion:
      "La boca de la llave tiene un aireador, una rejilla que con el sarro se tapa y deja salir menos agua.",
    preguntar: [
      "¿Pasa en una sola llave o en toda la casa?",
      "¿Pasa con el agua fría, la caliente o las dos?",
    ],
    hacer:
      "Desatornillar el aireador de la punta, limpiarlo del sarro y volver a ponerlo; si es en toda la casa, preguntar en conserjería si hay corte o baja presión.",
    agendar_si: "Si pasa en toda la vivienda sin corte en el edificio.",
    tipo: "mantencion",
    partida: "griferia_sanitarios",
    categoria: "gasfiteria",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-6, grifería (limpiar aireadores)", pagina: "79" },
  },
  {
    id: "wc-corre-agua",
    titulo: "El WC sigue corriendo o se llena sin parar",
    claves: [
      "el wc sigue corriendo",
      "el baño corre agua",
      "el estanque no se llena",
      "la taza queda corriendo",
      "suena el estanque",
      "inodoro pierde agua",
    ],
    explicacion:
      "El mecanismo del estanque tiene un flotador y una goma de descarga; si el flotador queda alto o la goma no sella, el agua sigue pasando.",
    preguntar: [
      "¿Puedes levantar la tapa del estanque y ver si el flotador está trabado?",
      "¿El agua se rebalsa por el tubo del centro?",
    ],
    hacer:
      "Destrabar el flotador y regularlo para que el agua quede bajo el tubo de rebalse; no usar cloro dentro del estanque porque daña las gomas.",
    agendar_si: "Si sigue corriendo con el flotador regulado o la goma de descarga está gastada.",
    tipo: "mantencion",
    partida: "griferia_sanitarios",
    categoria: "gasfiteria",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-5, artefactos sanitarios", pagina: "78" },
  },
  {
    id: "wc-tapado",
    titulo: "WC tapado",
    claves: [
      "el wc está tapado",
      "se tapó el baño",
      "el inodoro no traga",
      "se rebalsa el wc",
      "la taza no baja",
    ],
    explicacion:
      "Toallitas, pañales, seda dental o basura no se deshacen y tapan el desagüe; casi siempre se resuelve con un sopapo.",
    preguntar: [
      "¿Se tapa solo el WC o también la ducha o el lavamanos?",
      "¿Pudo haber caído algo, como toallitas o un juguete?",
    ],
    hacer:
      "Usar un sopapo y no tirar más la cadena hasta que baje; no botar toallitas ni basura al WC.",
    agendar_si:
      "Si se tapan varios artefactos a la vez o sube agua por la ducha: puede ser la descarga del edificio.",
    tipo: "uso",
    partida: "agua_desagues",
    categoria: "gasfiteria",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-4, alcantarillado", pagina: "77" },
  },
  {
    id: "lavaplatos-tapado",
    titulo: "Lavaplatos que no traga o desagua lento",
    claves: [
      "el lavaplatos no traga",
      "lavaplatos tapado",
      "desagüe lento en la cocina",
      "se acumula agua en el lavaplatos",
      "grasa en el desagüe",
    ],
    explicacion:
      "La grasa que se bota por el lavaplatos se solidifica al enfriarse dentro del sifón y la cañería, y va tapando el desagüe.",
    preguntar: [
      "¿Es solo el lavaplatos o también otro desagüe?",
      "¿Se bota aceite o grasa por el lavaplatos?",
    ],
    hacer:
      "Limpiar el sifón de debajo del lavaplatos con un balde abajo, y no botar grasa ni restos de comida por el desagüe.",
    agendar_si: "Si con el sifón limpio sigue tapado o se tapan otros artefactos.",
    tipo: "uso",
    partida: "agua_desagues",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-4 y G-5, alcantarillado y artefactos",
      pagina: "77-78",
    },
  },
  {
    id: "ducha-no-traga",
    titulo: "Ducha, tina o lavamanos que desagua lento",
    claves: [
      "la ducha no traga",
      "se acumula agua en la ducha",
      "la tina desagua lento",
      "lavamanos tapado",
      "pelo en el desagüe",
      "resumidero tapado",
    ],
    explicacion:
      "El pelo y el jabón se acumulan en la rejilla y el sifón; limpiarlos es mantención periódica.",
    preguntar: ["¿Es un solo desagüe o varios?", "¿Han limpiado la rejilla y el sifón?"],
    hacer:
      "Sacar la rejilla, retirar el pelo acumulado y limpiar el sifón; repetirlo una o dos veces al año.",
    agendar_si: "Si con el sifón limpio sigue lento o se tapan varios desagües a la vez.",
    tipo: "mantencion",
    partida: "agua_desagues",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion: "Ficha G-5, artefactos sanitarios (sifones)",
      pagina: "78",
    },
  },
  {
    id: "olor-alcantarilla",
    titulo: "Olor a alcantarilla en el baño o la cocina",
    claves: [
      "olor a alcantarilla",
      "huele mal el desagüe",
      "olor a desagüe",
      "sale mal olor del resumidero",
      "huele a caca el baño",
    ],
    explicacion:
      "El sifón guarda un poco de agua que tapa el olor del alcantarillado; si un desagüe no se usa por semanas, el agua se evapora y sube el olor.",
    preguntar: [
      "¿Sale de un desagüe que casi no se usa, como una ducha o un lavadero?",
      "¿El olor es constante o va y viene?",
    ],
    hacer: "Echar agua en ese desagüe para llenar el sifón y limpiar la rejilla.",
    agendar_si: "Si el olor sigue con todos los sifones con agua.",
    tipo: "uso",
    partida: "agua_desagues",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion:
        "Ficha G-5 (sifones); lo del sifón seco es práctica habitual de gasfitería, no texto del manual",
      pagina: "78",
    },
  },
  {
    id: "olor-gas",
    titulo: "Olor a gas",
    claves: ["olor a gas", "huele a gas", "fuga de gas", "escape de gas", "se siente gas"],
    explicacion:
      "Un olor a gas es una emergencia: se corta el gas, se ventila y se llama al servicio de emergencia de la compañía.",
    preguntar: ["¿Sientes el olor ahora?", "¿Sabes dónde está la llave de paso general del gas?"],
    hacer:
      "Cerrar la llave de paso general del gas, abrir ventanas, no prender ni apagar nada eléctrico ni usar fósforos, salir si el olor es fuerte y llamar a la emergencia de la compañía de gas.",
    agendar_si: "Siempre, con urgencia alta, después de cortar el gas y llamar a la compañía.",
    tipo: "falla",
    partida: "gas_calefaccion",
    categoria: "otro",
    urgente: true,
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-7 y G-8, instalaciones de gas",
      pagina: "80-81",
    },
  },
  {
    id: "celosias-tapadas",
    titulo: "Rejillas o celosías de ventilación por donde entra frío",
    claves: [
      "entra frío por la rejilla",
      "quiero tapar la celosía",
      "rejilla de ventilación en la cocina",
      "tapamos la ventilación",
      "celosía de la logia",
    ],
    explicacion:
      "Las celosías de los recintos con artefactos a gas dan el aire que necesita la combustión; taparlas es peligroso, y además aumenta la condensación.",
    preguntar: ["¿En qué recinto está la rejilla?", "¿Hay calefón, cocina o estufa a gas ahí?"],
    hacer:
      "No tapar nunca las celosías ni las rejillas; si entra mucho frío, usar calefacción en otros recintos.",
    agendar_si: "Si alguien las tapó y hay artefactos a gas: destaparlas y revisar el calefón.",
    tipo: "uso",
    partida: "gas_calefaccion",
    categoria: "otro",
    fuente: { doc: "cchc-2022", seccion: "Fichas G-7 y C-5", pagina: "33 y 80" },
  },
  {
    id: "calefon-no-enciende",
    titulo: "No sale agua caliente: el calefón no enciende",
    claves: [
      "no sale agua caliente",
      "el calefón no prende",
      "el calefont no enciende",
      "se apaga el calefón",
      "agua fría en la ducha",
      "no tengo agua caliente",
    ],
    explicacion:
      "El calefón necesita gas, un caudal mínimo de agua y, si es de encendido electrónico, pilas o corriente; muchas veces es una de esas tres cosas.",
    preguntar: [
      "¿Hay gas en la cocina? ¿La llave del gas del calefón está abierta?",
      "¿Es de encendido con pilas o enchufado?",
      "¿Abriste la llave caliente con buen chorro?",
    ],
    hacer:
      "Revisar que la llave de gas del calefón esté abierta, cambiar las pilas si las usa y abrir la llave caliente con buen chorro; seguir el manual del fabricante.",
    agendar_si:
      "Si con gas, pilas y buen chorro no enciende: el calefón tiene garantía del proveedor y lo revisa un técnico autorizado por la SEC.",
    tipo: "falla",
    partida: "gas_calefaccion",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion:
        "Ficha G-8, calefón o caldera (las pilas y el caudal mínimo van según el manual del fabricante)",
      pagina: "81",
    },
  },
  {
    id: "calefon-mantencion",
    titulo: "Mantención anual del calefón o caldera y su garantía",
    claves: [
      "mantención del calefón",
      "cada cuánto se revisa el calefón",
      "la llama del calefón está amarilla",
      "garantía del calefón",
      "servicio técnico de la caldera",
    ],
    explicacion:
      "El calefón y la caldera se revisan y limpian al menos una vez al año por un técnico autorizado por la SEC; la garantía del artefacto la da su proveedor.",
    preguntar: ["¿Cuándo fue la última mantención?", "¿La llama se ve azul o amarilla?"],
    hacer:
      "Agendar la mantención anual con un servicio autorizado por la SEC (se sugiere en otoño); si está en garantía, llamar al proveedor del artefacto.",
    agendar_si: "Si la llama es amarilla, huele a gas o se apaga solo: eso es urgente.",
    tipo: "mantencion",
    partida: "gas_calefaccion",
    categoria: "gasfiteria",
    fuente: { doc: "cchc-2022", seccion: "Ficha G-8, calefón o caldera", pagina: "81" },
  },
  {
    id: "agua-caliente-tibia",
    titulo: "El agua caliente sale tibia o cambia de temperatura",
    claves: [
      "el agua sale tibia",
      "el agua se pone fría y caliente",
      "no alcanza el agua caliente",
      "se enfría la ducha",
      "agua caliente intermitente",
    ],
    explicacion:
      "El sistema de agua caliente tiene un caudal máximo: con dos duchas a la vez o mezclando mucha agua fría, baja la temperatura.",
    preguntar: [
      "¿Pasa cuando se usan dos llaves calientes a la vez?",
      "¿Regulan la temperatura en el calefón o mezclando con agua fría?",
    ],
    hacer:
      "Regular la temperatura desde el calefón en vez de mezclar con agua fría y no usar dos duchas calientes al mismo tiempo.",
    agendar_si: "Si pasa con una sola llave abierta y la temperatura bien regulada.",
    tipo: "uso",
    partida: "gas_calefaccion",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2012",
      seccion: "6, uso del calefón; y manual 2022, ficha G-2",
      pagina: "13",
    },
  },
  {
    id: "termo-electrico",
    titulo: "El termo eléctrico no calienta",
    claves: [
      "el termo no calienta",
      "termo eléctrico",
      "el termo no funciona",
      "calentador eléctrico",
      "agua fría con el termo",
    ],
    explicacion:
      "El termo eléctrico tiene su propio automático en el tablero; si saltó, el termo no calienta.",
    preguntar: [
      "¿El automático del termo está arriba en el tablero?",
      "¿Tiene alguna luz encendida?",
      "¿Gotea por abajo o por la válvula?",
    ],
    hacer:
      "Revisar el automático del termo en el tablero (bajarlo completo y subirlo) y esperar el tiempo de calentamiento.",
    agendar_si:
      "Si el automático vuelve a saltar o el termo gotea; el artefacto tiene garantía del proveedor.",
    tipo: "falla",
    partida: "gas_calefaccion",
    categoria: "electrico",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-2 y G-9, agua caliente e instalaciones eléctricas",
      pagina: "75 y 82",
    },
  },
];
