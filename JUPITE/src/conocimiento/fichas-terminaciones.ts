// Fichas de terminaciones: pisos, pinturas, puertas, ventanas, muebles y sellos. Texto propio, parafraseado del manual de la CChC
// (ver FUENTES en tipos.ts); la página es la impresa en el manual. Cuando algo es práctica
// habitual y no sale del manual, la sección de la fuente lo dice.

import type { Ficha } from "./tipos.ts";

export const FICHAS_TERMINACIONES: Ficha[] = [
  {
    id: "fragüe",
    titulo: "Fragüe agrietado, negro o que se sale en ducha o piso",
    claves: [
      "el fragüe se está saliendo",
      "fragüe negro en la ducha",
      "fragüe quebrado",
      "junta de cerámica agrietada",
      "se cae el fragüe",
    ],
    explicacion:
      "El fragüe rellena el espacio entre cerámicas; con el uso se quiebra y, si deja pasar agua, moja el muro o el piso de atrás.",
    preguntar: [
      "¿Es en la ducha, en la tina o en el piso?",
      "¿Hay humedad en el muro del otro lado?",
    ],
    hacer: "Re-fraguar donde esté quebrado; es mantención cada dos años en zonas húmedas.",
    agendar_si: "Si hay humedad del otro lado del muro o la cerámica está suelta.",
    tipo: "mantencion",
    partida: "pisos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha E-11, cerámicas y fragües", pagina: "62" },
  },
  {
    id: "ceramica-suelta",
    titulo: "Cerámica suelta, que suena hueca o trizada",
    claves: [
      "cerámica suelta",
      "palmeta suena hueca",
      "cerámica trizada",
      "se levantó la cerámica",
      "baldosa quebrada",
      "porcelanato suelto",
    ],
    explicacion:
      "Una cerámica trizada por un golpe es desgaste de uso; una que suena hueca o se levanta sola puede ser un defecto de instalación.",
    preguntar: [
      "¿Se trizó por algo que se cayó o apareció sola?",
      "¿Suena hueca al pisarla o golpearla?",
      "¿Son varias juntas o una sola?",
    ],
    hacer:
      "Si fue un golpe, se cambia la palmeta (conviene guardar cerámicas de repuesto porque el tono cambia entre partidas).",
    agendar_si: "Si se levantó sola, suenan huecas varias o están en zona de ducha.",
    tipo: "falla",
    partida: "pisos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha E-11, cerámicas y fragües", pagina: "62" },
  },
  {
    id: "piso-flotante",
    titulo: "Piso flotante o laminado hinchado, levantado o rayado",
    claves: [
      "piso flotante hinchado",
      "se levantó el piso",
      "piso laminado mojado",
      "el piso flotante se infló",
      "piso rayado",
    ],
    explicacion:
      "El piso flotante es de MDF con una lámina encima; el agua lo hincha y no vuelve atrás, y la arena gruesa lo raya.",
    preguntar: [
      "¿Se mojó? ¿Hubo algún derrame o filtración cerca?",
      "¿Está cerca de la cocina, el baño o una ventana?",
      "¿Lo limpian con paño muy mojado?",
    ],
    hacer:
      "Limpiar con paño apenas húmedo, secar al tiro lo que se derrame, poner fieltro a las patas de los muebles y limpiapiés en la entrada.",
    agendar_si: "Si se hinchó sin un derrame a la vista: puede haber una filtración bajo el piso.",
    tipo: "uso",
    partida: "pisos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Fichas E-2 y E-3, pisos flotantes", pagina: "55-56" },
  },
  {
    id: "piso-madera",
    titulo: "Piso de madera que se separa, cruje o se suelta una palmeta",
    claves: [
      "se separan las tablas",
      "el piso de madera cruje",
      "parquet suelto",
      "rendijas en el piso",
      "piso de madera se abrió",
    ],
    explicacion:
      "La madera se expande y contrae con la humedad de la casa, sobre todo en invierno, así que aparecen rendijas o crujidos según la época.",
    preguntar: [
      "¿Las rendijas cambian según la época del año?",
      "¿Lo limpian con trapo húmedo?",
      "¿Está en un lugar con mucho sol directo?",
    ],
    hacer: "No limpiar con trapo mojado, encerar según el fabricante y pegar las palmetas sueltas.",
    agendar_si: "Si se levantan varias piezas o hay humedad bajo el piso.",
    tipo: "uso",
    partida: "pisos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha E-1, pisos de madera", pagina: "54" },
  },
  {
    id: "pintura-soltandose",
    titulo: "Pintura descascarada, soplada o con manchas",
    claves: [
      "la pintura se descascara",
      "pintura soplada",
      "se pela la pintura",
      "manchas en la pintura",
      "pintura con ampollas",
    ],
    explicacion:
      "Con el tiempo, el sol y sobre todo la humedad, la pintura envejece y se suelta; repintar es mantención periódica, más o menos cada dos años.",
    preguntar: [
      "¿Es en un muro con humedad o condensación?",
      "¿Es en el baño, la cocina o un muro que da afuera?",
    ],
    hacer: "Sacar la pintura suelta, dejar secar y repintar con pintura adecuada para ese recinto.",
    agendar_si: "Si debajo hay humedad que no seca o la mancha vuelve en el mismo punto.",
    tipo: "mantencion",
    partida: "pinturas_revestimientos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Fichas E-5 y E-6, pinturas", pagina: "58" },
  },
  {
    id: "eflorescencia",
    titulo: "Polvo blanco en ladrillos o enchapes (eflorescencia)",
    claves: [
      "polvo blanco en el ladrillo",
      "manchas blancas en el muro",
      "salitre",
      "eflorescencia",
    ],
    explicacion:
      "Las sales de los materiales salen a la superficie con la humedad y dejan un polvo blanco; es común y se limpia.",
    preguntar: ["¿Es un muro exterior de ladrillo?", "¿Le llega agua de riego o lluvia?"],
    hacer:
      "Cepillar con escobilla de cerda o plástica, nunca metálica, y evitar mojar el muro con el riego.",
    agendar_si: "Si además hay humedad hacia el interior.",
    tipo: "mantencion",
    partida: "pinturas_revestimientos",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha E-12, enchape de ladrillo", pagina: "63" },
  },
  {
    id: "colgar-tabique",
    titulo: "Colgar cosas en tabiques o cielos; tarugo que se sale",
    claves: [
      "quiero colgar la tele",
      "se salió el tarugo",
      "colgar un cuadro en el tabique",
      "se cayó la cortina",
      "perforar la cerámica",
      "colgar lámpara",
    ],
    explicacion:
      "Los tabiques y cielos de yeso cartón no aguantan peso sin el tarugo especial (tipo paloma o mariposa) o sin fijarse a la estructura.",
    preguntar: ["¿Es un tabique de yeso o un muro de hormigón?", "¿Qué peso quiere colgar?"],
    hacer:
      "Usar tarugos para yeso cartón, fijar cortinas a la losa del cielo y no colgar cosas pesadas en tabiques; en cerámica, perforar sin percusión.",
    agendar_si: "Si se desprendió un trozo de tabique o cielo.",
    tipo: "uso",
    partida: "pinturas_revestimientos",
    categoria: "terminaciones",
    fuente: {
      doc: "cchc-2022",
      seccion: "Ficha C-8, fijaciones a muros y cielos",
      pagina: "34-35",
    },
  },
  {
    id: "puerta-hinchada",
    titulo: "Puerta de madera que se aprieta o roza (humedad)",
    claves: [
      "la puerta se aprieta",
      "la puerta roza",
      "cuesta cerrar la puerta",
      "puerta hinchada",
      "la puerta se traba en invierno",
    ],
    explicacion:
      "Con humedad alta la madera se hincha y la puerta se aprieta; cuando baja la humedad vuelve a su tamaño, por eso no conviene cepillarla.",
    preguntar: [
      "¿Roza arriba, abajo o en el costado de la chapa?",
      "¿Pasa más en invierno o cuando hay humedad?",
      "¿La puerta se ve descolgada, con las bisagras sueltas?",
    ],
    hacer:
      "No cepillarla; ventilar para bajar la humedad y revisar si las bisagras están sueltas (reapretar los tornillos).",
    agendar_si: "Si la puerta está descuadrada o roza todo el año aunque no haya humedad.",
    tipo: "uso",
    partida: "puertas_quincalleria",
    categoria: "ventanas_puertas",
    fuente: { doc: "cchc-2022", seccion: "Ficha D-8, puertas y ventanas de madera", pagina: "48" },
  },
  {
    id: "puerta-bisagras",
    titulo: "Puerta descolgada, bisagras sueltas o chapa dura",
    claves: [
      "puerta descolgada",
      "bisagra suelta",
      "la chapa está dura",
      "la manilla se soltó",
      "la cerradura no gira",
      "la puerta no cierra",
      "rechina la puerta",
    ],
    explicacion:
      "Chapas, manillas y bisagras necesitan ajustes con el tiempo: lubricar y reapretar tornillos es mantención del propietario.",
    preguntar: [
      "¿La puerta baja de un lado, roza abajo?",
      "¿Los tornillos de las bisagras o de la manilla están sueltos?",
      "¿La chapa está dura con la llave o con la manilla?",
    ],
    hacer:
      "Reapretar los tornillos de bisagras y manillas, y lubricar chapa y bisagras; se recomienda una o dos veces al año.",
    agendar_si: "Si la chapa no abre o no cierra con llave, o la bisagra está rota.",
    tipo: "mantencion",
    partida: "puertas_quincalleria",
    categoria: "ventanas_puertas",
    fuente: { doc: "cchc-2022", seccion: "Ficha D-11, quincallería", pagina: "51" },
  },
  {
    id: "ventana-corredera-dura",
    titulo: "Ventana o puerta corredera dura, que no corre o se sale del riel",
    claves: [
      "la ventana no corre",
      "la corredera está dura",
      "la ventana se traba",
      "se salió la ventana del riel",
      "ventanal pesado",
      "mampara no corre",
      "carro de la ventana",
    ],
    explicacion:
      "Las correderas se mueven sobre carros; si el riel tiene tierra o piedritas, los carros se traban y se dañan.",
    preguntar: [
      "¿El riel de abajo está limpio o tiene tierra o piedritas?",
      "¿Es una ventana o una puerta corredera?",
      "¿Se traba en un punto o cuesta todo el recorrido?",
    ],
    hacer:
      "Limpiar bien el riel inferior con aspiradora y paño, sin pulir el aluminio, y probar de nuevo.",
    agendar_si: "Si con el riel limpio sigue dura, la hoja se salió o un carro está roto.",
    tipo: "mantencion",
    partida: "ventanas_aluminios",
    categoria: "ventanas_puertas",
    fuente: {
      doc: "cchc-2022",
      seccion: "Ficha D-9, puertas y ventanas de aluminio",
      pagina: "49",
    },
  },
  {
    id: "ventana-no-cierra",
    titulo: "Ventana que no cierra o pestillo que no calza",
    claves: [
      "la ventana no cierra",
      "el pestillo no calza",
      "no puedo cerrar la ventana",
      "la manilla de la ventana está suelta",
      "ventana descuadrada",
    ],
    explicacion:
      "Pestillos y cierres son lo que más sufre en una ventana; golpearla al cerrar descuadra la hoja y desajusta el cierre.",
    preguntar: [
      "¿La hoja llega hasta el final del recorrido?",
      "¿El riel está limpio?",
      "¿Es de aluminio, PVC o madera?",
    ],
    hacer:
      "Limpiar el riel y cerrar sin golpear; en PVC, si la manilla está dura, se ajusta con el servicio técnico del fabricante.",
    agendar_si: "Si la hoja está descuadrada o el cierre está roto: la ventana no queda segura.",
    tipo: "falla",
    partida: "ventanas_aluminios",
    categoria: "ventanas_puertas",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas D-9 y D-10, ventanas de aluminio y PVC",
      pagina: "49-50",
    },
  },
  {
    id: "chiflon-felpas",
    titulo: "Entra aire o ruido por la ventana (felpas y burletes)",
    claves: [
      "entra aire por la ventana",
      "chiflón",
      "silba la ventana",
      "entra frío por la ventana",
      "felpa gastada",
      "burlete suelto",
    ],
    explicacion:
      "Entre las hojas de una corredera hay felpas y burletes que se gastan con los años y dejan pasar aire.",
    preguntar: [
      "¿Por dónde entra el aire, entre las hojas o por el marco?",
      "¿La ventana cierra completa?",
    ],
    hacer: "Revisar y cambiar las felpas gastadas; se recomienda cada dos años.",
    agendar_si:
      "Si entra aire por el borde entre el marco y el muro, o la ventana no cierra completa.",
    tipo: "mantencion",
    partida: "ventanas_aluminios",
    categoria: "ventanas_puertas",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas D-9 y B-5 (control de infiltración de aire)",
      pagina: "26 y 49",
    },
  },
  {
    id: "muebles-puertas-cajones",
    titulo: "Puertas de muebles o closet desajustadas, cajones que se caen",
    claves: [
      "la puerta del mueble está chueca",
      "el closet se salió del riel",
      "puertas de la cocina chocan",
      "el cajón se cae",
      "bisagra del mueble",
      "riel del cajón",
    ],
    explicacion:
      "Las bisagras y carros de los muebles se regulan con un tornillo; abrir de golpe o cargar las puertas los desajusta.",
    preguntar: [
      "¿Es una puerta de abatir, una corredera o un cajón?",
      "¿Los tornillos de la bisagra o del riel están sueltos?",
    ],
    hacer:
      "Regular la bisagra o el carro con un destornillador, reapretar tornillos de rieles y mantener limpios los rieles del closet.",
    agendar_si: "Si la bisagra o el riel están rotos o la puerta se cae.",
    tipo: "mantencion",
    partida: "muebles",
    categoria: "terminaciones",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas F-1 y F-3, muebles de closet, cocina y baño",
      pagina: "66-68",
    },
  },
  {
    id: "mueble-hinchado",
    titulo: "Mueble bajo el lavaplatos o el vanitorio hinchado",
    claves: [
      "el mueble del lavaplatos está hinchado",
      "se infló la base del mueble",
      "mueble del baño mojado",
      "se levantó la melamina",
    ],
    explicacion:
      "El MDF y la melamina se hinchan con el agua y no vuelven atrás; puede ser por mojarlo al usar o por una filtración del sifón.",
    preguntar: [
      "¿Hay agua dentro del mueble, bajo el sifón o los flexibles?",
      "¿Se moja al lavar o al limpiar?",
    ],
    hacer:
      "Secar, revisar con papel si gotea el sifón o un flexible y, si gotea, cerrar la llave de paso de ese artefacto.",
    agendar_si: "Si gotea el sifón, un flexible o la conexión del lavaplatos.",
    tipo: "uso",
    partida: "muebles",
    categoria: "gasfiteria",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas F-1 y F-2, muebles de closet, cocina y baño",
      pagina: "67-68",
    },
  },
  {
    id: "silicona-bano",
    titulo: "Silicona de tina, ducha o lavamanos negra o despegada",
    claves: [
      "silicona negra",
      "la silicona de la tina está con hongos",
      "se despegó la silicona",
      "sello de la ducha",
      "silicona del lavamanos",
      "entra agua entre la tina y la cerámica",
    ],
    explicacion:
      "Los sellos de silicona se gastan y se despegan con el uso; cambiarlos es mantención del propietario, con silicona con fungicida.",
    preguntar: [
      "¿La silicona está negra, despegada o con huecos?",
      "¿Hay humedad en el muro o en el piso del lado de afuera?",
    ],
    hacer:
      "Sacar la silicona vieja, limpiar, dejar secar y aplicar silicona con fungicida; revisar una o dos veces al año.",
    agendar_si: "Si ya hay humedad en otro recinto o en el depto de abajo.",
    tipo: "mantencion",
    partida: "griferia_sanitarios",
    categoria: "terminaciones",
    fuente: {
      doc: "cchc-2022",
      seccion: "Fichas G-5 y F-4, artefactos y cubiertas de baño",
      pagina: "69 y 78",
    },
  },
  {
    id: "silicona-cocina",
    titulo: "Sello entre cubierta de cocina y muro despegado",
    claves: [
      "sello de la cubierta",
      "silicona de la cocina despegada",
      "entra agua detrás del lavaplatos",
      "cubierta de la cocina separada del muro",
    ],
    explicacion:
      "El sello de silicona entre la cubierta, el muro y el lavaplatos impide que el agua pase detrás; se gasta y se cambia cuando se despega.",
    preguntar: ["¿Se ve separado o con hongos?", "¿Hay humedad en el mueble de abajo?"],
    hacer: "Cambiar el sello de silicona cuando esté dañado o despegado.",
    agendar_si: "Si hay agua dentro del mueble o el muro está mojado.",
    tipo: "mantencion",
    partida: "muebles",
    categoria: "terminaciones",
    fuente: { doc: "cchc-2022", seccion: "Ficha F-5, cubiertas de cocina", pagina: "69" },
  },
];
