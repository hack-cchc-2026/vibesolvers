// Datos inventados de los edificios para incidentes: torres, la tabla de conexiones físicas
// validada (qué unidades comparten una instalación), la matriz por edificio (administración,
// guardia, respaldo y el protocolo de emergencia aprobado) y los contactos autorizados.
// Todo es ficticio. Parque Providencia queda a propósito sin mapa ni protocolo de gas: ahí se ve
// cómo ATALAYA pide validación a administración y bloquea la activación en vez de improvisar.

import type { DatosEdificios } from "../dominio/incidentes.ts";

/** Los deptos terminados en 01 a 04 son de la torre A; del 05 al 08, de la torre B. */
function torreMirador(numero: string): string | null {
  const final = Number(numero.slice(-2));
  return final >= 1 && final <= 4 ? "A" : final >= 5 && final <= 8 ? "B" : null;
}

/** La columna de deptos de una torre (x04 del piso 2 al 20). */
function columna(final: string): string[] {
  return Array.from({ length: 19 }, (_, i) => `${String(i + 2)}${final}`);
}

export const DATOS_EDIFICIOS: DatosEdificios = {
  torre: (proyecto, numero) =>
    proyecto === "Edificio Mirador Ñuñoa"
      ? torreMirador(numero)
      : proyecto === "Edificio Parque Providencia"
        ? Number(numero.slice(-2)) <= 3
          ? "A"
          : "B"
        : null,
  conexiones: [
    {
      id: "MN-A-04-SAN",
      proyecto: "Edificio Mirador Ñuñoa",
      torre: "A",
      recinto: "baño principal",
      instalacion: "Montante de agua potable y desagüe del baño principal, columna 04",
      unidades: columna("04"),
      validada_por: "Administración del edificio, con el plano de instalaciones sanitarias IS-03",
      fecha: "2026-11-20",
    },
    {
      id: "MN-B-05-SAN",
      proyecto: "Edificio Mirador Ñuñoa",
      torre: "B",
      recinto: "baño principal",
      instalacion: "Montante de agua potable y desagüe del baño principal, columna 05",
      unidades: columna("05"),
      validada_por: "Administración del edificio, con el plano de instalaciones sanitarias IS-03",
      fecha: "2026-11-20",
    },
  ],
  matriz: [
    {
      proyecto: "Edificio Mirador Ñuñoa",
      canal_postventa: "el WhatsApp de postventa +56 2 2555 0100",
      administracion: { nombre: "Administración Mirador Ñuñoa", destino: "admin@mirador.example" },
      guardia: { nombre: "Conserjería y guardia de turno", destino: "+56 9 5550 3000" },
      respaldo: { nombre: "Jefatura de postventa (turno)", destino: "+56 9 5550 3999" },
      protocolo_gas: {
        version: "PE-GAS v2 (aprobado por la jefatura y la administración, 2026-10-02)",
        instrucciones: [
          "Salga de la vivienda y no accione interruptores ni artefactos eléctricos.",
          "Avise a conserjería desde fuera de la vivienda.",
          "Si el olor es fuerte, llame a Bomberos al 132 desde el exterior.",
        ],
      },
      contacto_preventivo: true,
    },
    {
      proyecto: "Edificio Parque Providencia",
      canal_postventa: "el WhatsApp de postventa +56 2 2555 0100",
      administracion: {
        nombre: "Administración Parque Providencia",
        destino: "admin@parque.example",
      },
      guardia: null,
      respaldo: { nombre: "Jefatura de postventa (turno)", destino: "+56 9 5550 3999" },
      protocolo_gas: null,
      contacto_preventivo: false,
    },
  ],
  contactos: [
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1104",
      destino: "+56 9 5550 1104",
      canal: "sms",
      autorizado: true,
    },
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1304",
      destino: "+56 9 5550 1304",
      canal: "whatsapp",
      autorizado: true,
    },
    // Pidió no ser contactado por campañas ni avisos preventivos.
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1004",
      destino: "+56 9 5550 1004",
      canal: "sms",
      autorizado: false,
    },
    {
      proyecto: "Edificio Mirador Ñuñoa",
      unidad: "1105",
      destino: "+56 9 5550 1105",
      canal: "sms",
      autorizado: true,
    },
  ],
};
