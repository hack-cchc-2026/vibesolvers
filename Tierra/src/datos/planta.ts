import type { Elemento, Planta, Recinto } from '../dominio/tipos.ts';

/**
 * Casa ficticia de la demo. Medidas en milímetros, con el origen arriba a la izquierda.
 * La planta definitiva se dibuja sobre el lugar donde se grabe el recorrido: basta cambiar este archivo.
 */

const r = (
  id: string,
  nombre: string,
  alias: string[],
  puntos: [number, number][],
  humedo = false,
): Recinto => ({
  id,
  nombre,
  alias,
  poligono: puntos.map(([x, y]) => ({ x, y })),
  alturaMm: 2350,
  humedo,
});

const recintos: Recinto[] = [
  r(
    'estar',
    'Estar comedor',
    ['living', 'living comedor', 'comedor', 'sala', 'estar'],
    [
      [0, 3000],
      [2200, 3000],
      [2200, 4100],
      [5800, 4100],
      [5800, 7200],
      [0, 7200],
    ],
  ),
  r(
    'cocina',
    'Cocina',
    ['la cocina'],
    [
      [5800, 4100],
      [9600, 4100],
      [9600, 7200],
      [5800, 7200],
    ],
    true,
  ),
  r(
    'pasillo',
    'Pasillo',
    ['corredor', 'hall'],
    [
      [2200, 3000],
      [9600, 3000],
      [9600, 4100],
      [2200, 4100],
    ],
  ),
  r(
    'bano',
    'Baño',
    ['el baño', 'toilette'],
    [
      [3200, 0],
      [5400, 0],
      [5400, 3000],
      [3200, 3000],
    ],
    true,
  ),
  r(
    'dormitorio-1',
    'Dormitorio 1',
    ['dormitorio principal', 'pieza principal', 'pieza grande', 'dormitorio uno'],
    [
      [5400, 0],
      [9600, 0],
      [9600, 3000],
      [5400, 3000],
    ],
  ),
  r(
    'dormitorio-2',
    'Dormitorio 2',
    ['segundo dormitorio', 'pieza chica', 'dormitorio dos'],
    [
      [0, 0],
      [3200, 0],
      [3200, 3000],
      [0, 3000],
    ],
  ),
];

const centros: [recinto: string, x: number, y: number][] = [
  ['estar', 2900, 5500],
  ['cocina', 7400, 5900],
  ['pasillo', 5300, 3550],
  ['bano', 4350, 1800],
  ['dormitorio-1', 7600, 1650],
  ['dormitorio-2', 1600, 1600],
];

/** Muros, cielo y piso existen en todos los recintos. Parten cerca del centro, separados para no encimarse. */
const superficies: Elemento[] = centros.flatMap(([recinto, x, y]) => {
  const nombre = recintos.find((q) => q.id === recinto)!.nombre.toLowerCase();
  return [
    { id: `muros-${recinto}`, recinto, tipo: 'muros', nombre: `Muros de ${nombre}`, x: x - 450, y },
    { id: `cielo-${recinto}`, recinto, tipo: 'cielo', nombre: `Cielo de ${nombre}`, x, y: y - 250 },
    { id: `piso-${recinto}`, recinto, tipo: 'piso', nombre: `Piso de ${nombre}`, x: x + 450, y },
  ] satisfies Elemento[];
});

const elementos: Elemento[] = [
  { id: 'puerta-acceso', recinto: 'estar', tipo: 'puerta', nombre: 'Puerta de acceso', x: 1050, y: 7200, anchoMm: 900, giro: 0 },
  { id: 'ventana-estar', recinto: 'estar', tipo: 'ventana', nombre: 'Ventana del estar', x: 3700, y: 7200, anchoMm: 2000, giro: 0 },
  { id: 'enchufe-estar', recinto: 'estar', tipo: 'enchufe', nombre: 'Enchufe del estar', x: 150, y: 5200 },

  { id: 'ventana-cocina', recinto: 'cocina', tipo: 'ventana', nombre: 'Ventana de la cocina', x: 9600, y: 5600, anchoMm: 1200, giro: 90 },
  { id: 'lavaplatos', recinto: 'cocina', tipo: 'lavaplatos', nombre: 'Lavaplatos', x: 9250, y: 5600, anchoMm: 800, giro: 90 },
  { id: 'mueble-cocina', recinto: 'cocina', tipo: 'mueble', nombre: 'Muebles y cubierta de cocina', x: 9250, y: 6700, anchoMm: 900, giro: 90 },
  { id: 'enchufe-cocina', recinto: 'cocina', tipo: 'enchufe', nombre: 'Enchufe de la cocina', x: 8600, y: 7050 },

  { id: 'puerta-bano', recinto: 'bano', tipo: 'puerta', nombre: 'Puerta del baño', x: 4350, y: 3000, anchoMm: 700, giro: 0 },
  { id: 'ventana-bano', recinto: 'bano', tipo: 'ventana', nombre: 'Ventana del baño', x: 4700, y: 0, anchoMm: 550, giro: 0 },
  { id: 'ducha', recinto: 'bano', tipo: 'ducha', nombre: 'Ducha', x: 3650, y: 450, anchoMm: 900 },
  { id: 'wc', recinto: 'bano', tipo: 'wc', nombre: 'WC', x: 5050, y: 900, anchoMm: 400 },
  { id: 'lavamanos', recinto: 'bano', tipo: 'lavamanos', nombre: 'Lavamanos', x: 5100, y: 2000, anchoMm: 500 },
  { id: 'extractor', recinto: 'bano', tipo: 'extractor', nombre: 'Extractor de aire', x: 3500, y: 1500 },

  { id: 'puerta-dormitorio-1', recinto: 'dormitorio-1', tipo: 'puerta', nombre: 'Puerta del dormitorio 1', x: 6100, y: 3000, anchoMm: 750, giro: 0 },
  { id: 'ventana-dormitorio-1', recinto: 'dormitorio-1', tipo: 'ventana', nombre: 'Ventana del dormitorio 1', x: 7500, y: 0, anchoMm: 1400, giro: 0 },
  { id: 'enchufe-dormitorio-1', recinto: 'dormitorio-1', tipo: 'enchufe', nombre: 'Enchufe del dormitorio 1', x: 9450, y: 2000 },

  { id: 'puerta-dormitorio-2', recinto: 'dormitorio-2', tipo: 'puerta', nombre: 'Puerta del dormitorio 2', x: 2700, y: 3000, anchoMm: 750, giro: 0 },
  { id: 'ventana-dormitorio-2', recinto: 'dormitorio-2', tipo: 'ventana', nombre: 'Ventana del dormitorio 2', x: 1500, y: 0, anchoMm: 1400, giro: 0 },
  { id: 'enchufe-dormitorio-2', recinto: 'dormitorio-2', tipo: 'enchufe', nombre: 'Enchufe del dormitorio 2', x: 150, y: 2000 },
  ...superficies,
];

export const PLANTA_A: Planta = {
  id: 'casa-a',
  nombre: 'Casa tipo A',
  anchoMm: 9600,
  altoMm: 7200,
  recintos,
  elementos,
  recorrido: ['estar', 'cocina', 'pasillo', 'bano', 'dormitorio-1', 'dormitorio-2'],
};
