import type { Contraparte, Proyecto, Unidad } from '../dominio/tipos.ts';
import { VERSION_BASE } from './base-conocimiento.ts';

/**
 * Proyecto de la demo (D15): una constructora que revisa sus casas y coordina a sus subcontratistas.
 * Todo es ficticio. Los correos y teléfonos no van aquí, porque el repositorio es público:
 * se cargan desde demo.local.json con `npm run sembrar`, o en la pantalla de contrapartes.
 */
export const PROYECTO_DEMO: Omit<Proyecto, 'uf'> = {
  id: 'los-boldos',
  nombre: 'Condominio Los Boldos',
  organizacion: 'Constructora Espino Blanco',
  perfil: 'constructora',
  pagaReparaciones: true,
  plazos: {
    respuestaHoras: 8,
    maximoInsistencias: 2,
    soloHorarioHabil: true,
    reparacionDias: { grave: 3, media: 7, leve: 15 },
  },
  versionBase: VERSION_BASE,
};

export const UNIDADES_DEMO: Unidad[] = [
  { id: 'casa-12', nombre: 'Casa 12', planta: 'casa-a', entregaEl: '2027-01-08', apta: null },
  { id: 'casa-07', nombre: 'Casa 7', planta: 'casa-a', entregaEl: '2027-01-05', apta: null },
  { id: 'casa-03', nombre: 'Casa 3', planta: 'casa-a', entregaEl: '2027-01-15', apta: null },
];

export const CONTRAPARTES_DEMO: Contraparte[] = [
  {
    id: 'CON-01',
    nombre: 'Gasfitería Los Litres',
    contacto: 'Encargado de postventa',
    partidas: ['gasfiteria', 'electricidad', 'impermeabilizacion'],
    canalPreferido: 'whatsapp',
    correo: null,
    whatsapp: null,
  },
  {
    id: 'CON-02',
    nombre: 'Terminaciones Quillay',
    contacto: 'Encargada de terminaciones',
    partidas: ['yeso', 'ceramica', 'pintura', 'pisos'],
    canalPreferido: 'correo',
    correo: null,
    whatsapp: null,
  },
  {
    id: 'CON-03',
    nombre: 'Carpintería Maitén',
    contacto: 'Jefe de taller',
    partidas: ['puertas', 'ventanas'],
    canalPreferido: 'correo',
    correo: null,
    whatsapp: null,
  },
];
