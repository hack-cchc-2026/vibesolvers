// Datos sintéticos de la demo. Ninguna empresa, persona ni obra es real.

export const HOY = '2027-01-04'; // "fecha de obra" fija, para que la demo sea reproducible

export const OBRA = {
  nombre: 'Edificio Los Aromos',
  constructora: 'Constructora Andes Sur',
  descripcion: 'Edificio habitacional de 12 pisos · terminaciones pisos 5 a 8',
  administrador: 'Administrador de obra',
  uf_referencial: 40000,
  multa_uf_dia: 20, // multa contractual por día hábil de atraso del hito
};

// Cada contacto tiene sus canales en orden de preferencia: si uno falla o no responde, se escala al siguiente.
const c = (id, tipo, nombre, rubro, canales, n, remitentes) => ({
  id, tipo, nombre, rubro, canales,
  ...(remitentes ? { remitentes } : {}), // quiénes pueden avisar a nombre de este proveedor
  telefono: `+56 9 5555 01${n}`, // numeración ficticia
  correo: `${id.replace(/^[a-z]+_/, '')}@ejemplo.cl`,
});
const WCL = ['whatsapp', 'correo', 'llamada'];
const CWL = ['correo', 'whatsapp', 'llamada'];

export const CONTACTOS = [
  c('prov_alupac', 'proveedor', 'Aluminios Pacífico', 'Ventanas termopanel', CWL, '01', ['@alupac.ejemplo.cl']),
  c('prov_itata', 'proveedor', 'Maderas Itata', 'Muebles de cocina', CWL, '02', ['@itata.ejemplo.cl']),
  c('sub_cristales', 'subcontratista', 'Cristales del Sur', 'Instalación de ventanas', WCL, '11'),
  c('sub_tabiques', 'subcontratista', 'Tabiques Maipo', 'Tabiquería y yeso-cartón', WCL, '12'),
  c('sub_pinturas', 'subcontratista', 'Pinturas Ríos', 'Pintura', WCL, '13'),
  c('sub_pisos', 'subcontratista', 'Pisos Austral', 'Piso flotante', WCL, '14'),
  c('sub_electro', 'subcontratista', 'Electro Norte', 'Artefactos eléctricos', WCL, '15'),
  c('sub_montajes', 'subcontratista', 'Montajes Lircay', 'Montaje de cocinas', WCL, '16'),
  c('sub_sellos', 'subcontratista', 'Sellos Biobío', 'Impermeabilización', WCL, '17'),
  c('int_obra', 'interno', 'Equipo de obra', 'Jefe de terreno y bodega', ['correo', 'whatsapp'], '90'),
];

export const ORDENES = [
  {
    id: 'OC-1042',
    material: 'Ventanas termopanel',
    critico: true,
    proveedor: 'prov_alupac',
    lotes: [
      { id: 'L1', descripcion: 'Ventanas pisos 5 y 6', comprometida: '2027-01-07', eta: '2027-01-07' },
      { id: 'L2', descripcion: 'Ventanas pisos 7 y 8', comprometida: '2027-01-07', eta: '2027-01-07' },
    ],
  },
  {
    id: 'OC-1050',
    material: 'Muebles de cocina',
    critico: true,
    proveedor: 'prov_itata',
    lotes: [{ id: 'L1', descripcion: 'Cocinas pisos 5 a 8', comprometida: '2027-01-22', eta: '2027-01-22' }],
  },
];

const act = (id, nombre, sub, dur, inicio, fin, preds = [], extra = {}) => ({
  id, nombre, sub, dur, inicio, fin, preds, estado: 'pendiente', ...extra,
});
const VENT = (lote) => ({ material: { oc: 'OC-1042', lote } });
const COC = { material: { oc: 'OC-1050', lote: 'L1' } };

// Programa vigente (línea base). Las fechas las reproduce el motor: ver test/motor.test.js
export const ACTIVIDADES = [
  act('B2', 'Pintura 2ª mano · pisos 1 a 4', 'sub_pinturas', 10, '2027-01-04', '2027-01-15', [], { estado: 'en_curso' }),
  act('B3', 'Impermeabilización de baños · pisos 5 a 8', 'sub_sellos', 3, '2027-01-06', '2027-01-08'),
  act('V1', 'Instalación de ventanas · pisos 5 y 6', 'sub_cristales', 3, '2027-01-08', '2027-01-12', [], VENT('L1')),
  act('V2', 'Instalación de ventanas · pisos 7 y 8', 'sub_cristales', 3, '2027-01-13', '2027-01-15', ['V1'], VENT('L2')),
  act('T1', 'Tabiquería perimetral · pisos 5 y 6', 'sub_tabiques', 4, '2027-01-13', '2027-01-18', ['V1']),
  act('T2', 'Tabiquería perimetral · pisos 7 y 8', 'sub_tabiques', 4, '2027-01-19', '2027-01-22', ['V2', 'T1']),
  act('P1', 'Pintura interior · pisos 5 y 6', 'sub_pinturas', 4, '2027-01-19', '2027-01-22', ['T1']),
  act('B1', 'Tabiquería interior · pisos 9 y 10', 'sub_tabiques', 4, '2027-01-25', '2027-01-28'),
  act('P2', 'Pintura interior · pisos 7 y 8', 'sub_pinturas', 4, '2027-01-25', '2027-01-28', ['T2', 'P1']),
  act('F1', 'Piso flotante · pisos 5 y 6', 'sub_pisos', 3, '2027-01-25', '2027-01-27', ['P1']),
  act('E1', 'Artefactos eléctricos · pisos 5 y 6', 'sub_electro', 2, '2027-01-25', '2027-01-26', ['P1']),
  act('C1', 'Muebles de cocina · pisos 5 y 6', 'sub_montajes', 3, '2027-01-28', '2027-02-01', ['F1'], COC),
  act('F2', 'Piso flotante · pisos 7 y 8', 'sub_pisos', 3, '2027-01-29', '2027-02-02', ['P2', 'F1']),
  act('E2', 'Artefactos eléctricos · pisos 7 y 8', 'sub_electro', 2, '2027-01-29', '2027-02-01', ['P2', 'E1']),
  act('C2', 'Muebles de cocina · pisos 7 y 8', 'sub_montajes', 3, '2027-02-03', '2027-02-05', ['F2', 'C1'], COC),
  {
    id: 'H1', nombre: 'Hito: recepción interna pisos 5 a 8', tipo: 'hito', sub: null, dur: 0,
    inicio: '2027-02-05', fin: '2027-02-05', preds: ['C2', 'E2'], estado: 'pendiente',
    contractual: '2027-02-12',
  },
];

// Correos de proveedor para la demo. Entran por el mismo camino que un correo real (src/integracion.js).
export const ESCENARIOS = {
  ventanas: {
    titulo: 'Atraso de ventanas termopanel',
    de: 'despacho@alupac.ejemplo.cl',
    asunto: 'Atraso OC-1042',
    aviso:
      'Estimados: por una falla en la línea de templado, la OC-1042 (ventanas termopanel pisos 5 a 8) no saldrá el 7 de enero. Nueva fecha de entrega en obra: jueves 21 de enero de 2027. Lamentamos el inconveniente.',
  },
  cocinas: {
    titulo: 'Atraso menor de muebles de cocina',
    de: 'ventas@itata.ejemplo.cl',
    asunto: 'Cambio de fecha OC-1050',
    aviso:
      'Estimados: la OC-1050 (muebles de cocina pisos 5 a 8) se entregará el miércoles 27 de enero de 2027 en lugar del viernes 22, por un ajuste en el despacho.',
  },
};
