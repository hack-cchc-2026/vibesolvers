// Ejemplos ficticios para la importación por CSV de /activacion (uno por archivo). Calzan con los
// datos de src/datos/edificio.ts para que la demo se pueda recorrer igual con datos importados.

import type { TipoImportacion } from "../dominio/importacion.ts";

export const EJEMPLOS_CSV: Readonly<Record<TipoImportacion, string>> = {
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
