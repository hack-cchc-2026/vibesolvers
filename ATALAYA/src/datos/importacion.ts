// Ejemplos ficticios para la importación por CSV de /activacion (uno por archivo). Calzan con los
// datos de src/datos/edificio.ts y demo.ts para que la demo se pueda recorrer igual con datos
// importados: proyectos, equipo, subcontratos y unidades forman el catálogo fuera del modo demo.

import type { TipoImportacion } from "../dominio/importacion.ts";

export const EJEMPLOS_CSV: Readonly<Record<TipoImportacion, string>> = {
  proyectos: [
    "proyecto;direccion;constructora;contacto_constructora;telefono_constructora;recepcion;entrega",
    "Edificio Mirador Ñuñoa;Av. Irarrázaval 3450, Ñuñoa;Constructora Cordillera Azul;Mesa de postventa;+56 2 2555 1000;2023-03-10;2024-01-15",
  ].join("\n"),
  equipo: [
    "id;nombre;cargo;especialidades;dias;rol;empresa;correo",
    "carolina;Carolina Muñoz;supervisora de postventa;terminaciones|ventanas_puertas|otro;1|2|3|4|5;jefatura;;cmunoz@postventa.example",
    "jorge;Jorge Pérez;técnico de humedad y filtraciones;humedad|filtracion|terminaciones;1|2|3|4|5|6;tecnico;;jperez@postventa.example",
    "rodrigo;Rodrigo Salas;maestro gasfíter;gasfiteria|filtracion|humedad;1|2|3|4|5|6;tecnico;Gasfitería Los Aromos;",
    "daniela;Daniela Fuentes;técnica electricista;electrico;1|2|3|4|5;tecnico;Electro Quillay;",
  ].join("\n"),
  subcontratos: [
    "proyecto;partida;empresa;contacto;telefono;tecnico_id;hasta",
    "Edificio Mirador Ñuñoa;agua_desagues;Gasfitería Los Aromos;Rodrigo Salas;+56 9 5550 2101;rodrigo;",
    "Edificio Mirador Ñuñoa;griferia_sanitarios;Gasfitería Los Aromos;Rodrigo Salas;+56 9 5550 2101;rodrigo;",
    "Edificio Mirador Ñuñoa;electrico;Electro Quillay;Daniela Fuentes;+56 9 5550 2102;daniela;",
    "Edificio Mirador Ñuñoa;impermeabilizacion;Impermeabilizadora Puelche;Mesa técnica;+56 2 2555 2200;;2025-03-10",
  ].join("\n"),
  unidades: [
    "proyecto,torre,unidad",
    "Edificio Mirador Ñuñoa,A,1004",
    "Edificio Mirador Ñuñoa,A,1104",
    "Edificio Mirador Ñuñoa,A,1204",
    "Edificio Mirador Ñuñoa,A,1304",
    "Edificio Mirador Ñuñoa,B,1105",
    "Edificio Mirador Ñuñoa,B,1205",
  ].join("\n"),
  contactos: [
    "proyecto,unidad,destino,canal,autorizado",
    "Edificio Mirador Ñuñoa,1104,+56 9 5550 1104,sms,si",
    "Edificio Mirador Ñuñoa,1304,+56 9 5550 1304,whatsapp,si",
    "Edificio Mirador Ñuñoa,1004,+56 9 5550 1004,sms,no",
  ].join("\n"),
  preferencias: [
    "proyecto,unidad,canal,horario",
    "Edificio Mirador Ñuñoa,1104,sms,tarde",
    "Edificio Mirador Ñuñoa,1204,whatsapp,manana",
  ].join("\n"),
  mudanzas: ["proyecto,unidad,fecha,tipo", "Edificio Mirador Ñuñoa,1304,2027-01-08,entrada"].join(
    "\n",
  ),
  conexiones: [
    "id,proyecto,torre,recinto,instalacion,unidades,validada_por,fecha",
    '"MN-A-04-SAN",Edificio Mirador Ñuñoa,A,baño principal,"Montante de agua y desagüe, columna 04",1004|1104|1204|1304,Administración (plano IS-03),2026-11-20',
  ].join("\n"),
  responsables: [
    "proyecto,rol,nombre,destino",
    "Edificio Mirador Ñuñoa,administracion,Administración Mirador Ñuñoa,admin@mirador.example",
    "Edificio Mirador Ñuñoa,guardia,Conserjería y guardia de turno,+56 9 5550 3000",
    "Edificio Mirador Ñuñoa,respaldo,Jefatura de postventa (turno),+56 9 5550 3999",
  ].join("\n"),
  turnos: [
    "rol,nombre,destino,desde,hasta",
    "guardia,Conserjería turno día,+56 9 5550 3000,2026-12-21T08:00,2026-12-21T20:00",
    "respaldo,Jefatura de postventa (turno),+56 9 5550 3999,2026-12-21T08:00,2026-12-22T08:00",
  ].join("\n"),
};
