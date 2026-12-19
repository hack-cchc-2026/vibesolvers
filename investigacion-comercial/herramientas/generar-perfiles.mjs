// Genera los perfiles de las inmobiliarias compradoras con procesos aislados (aislado.mjs).
// El generador NO conoce ATALAYA: solo sabe que se trata de inmobiliarias chilenas y de su
// postventa. Así los perfiles no se escriben a la medida del producto.
//
//   node investigacion-comercial/herramientas/generar-perfiles.mjs [cantidad]
//
// 1) Un elenco: N inmobiliarias distintas en una línea cada una (perfiles/elenco.json).
// 2) Cada perfil se desarrolla por separado (perfiles/<id>.md). Si ya existe, no se rehace.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { llamarAislado } from "./aislado.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PERFILES = join(RAIZ, "perfiles");
const CANTIDAD = Number(process.argv[2] ?? 16);

const CONTEXTO = `Trabajas armando un banco de perfiles de empresas para simular reuniones comerciales.
Los perfiles representan inmobiliarias chilenas FICTICIAS pero plausibles (nombres inventados; no uses nombres de inmobiliarias reales). Pueden mencionar software, proveedores o normas reales del mercado chileno si corresponde (por ejemplo, ERP, CRM o software de postventa que usan, la LGUC, el SERNAC, la DOM, el Conservador, los subsidios DS 49 / DS 19 / DS 1, etc.).

Dimensiones en que deben variar:
- Tamaño de la empresa, volumen de proyectos y unidades entregadas por año; segmento (vivienda social o integración, clase media, alta, segunda vivienda, oficinas o mixtos) y regiones.
- Cómo funciona hoy su área de postventa (personas, canales, procesos, horarios, plazos, tercerizaciones).
- Cantidad y naturaleza de los problemas de postventa que enfrentan.
- Madurez tecnológica y herramientas que ya usan.
- Relación con constructoras (propia, relacionada o externa), administraciones de edificios y subcontratistas.
- Cultura organizacional y resistencia al cambio.
- Capacidad real de implementar tecnología nueva (equipo de TI, presupuesto, tiempos).
- Exigencias de seguridad, privacidad, cumplimiento y control.
Incluye perfiles conservadores, innovadores, escépticos, exigentes, y empresas que ya tengan soluciones alternativas (software de postventa de mercado, call center externo, CRM, desarrollo propio).`;

const ELENCO = join(PERFILES, "elenco.json");

async function elenco() {
  if (existsSync(ELENCO)) return JSON.parse(readFileSync(ELENCO, "utf8"));
  const r = await llamarAislado({
    modelo: "opus",
    system: CONTEXTO,
    mensaje: `Propón un elenco de ${CANTIDAD} inmobiliarias chilenas ficticias, lo más diverso posible en las dimensiones indicadas, sin repetir combinaciones. Responde SOLO con JSON válido, sin texto adicional ni bloque de código, con esta forma:
[{"id": "slug-corto-sin-tildes", "empresa": "Nombre ficticio", "resumen": "Una o dos frases: tamaño, segmento, regiones, cómo opera su postventa, madurez tecnológica, actitud frente al cambio y lo que la hace distinta de las demás."}]`,
  });
  const texto = r.texto.replace(/^```(json)?|```$/gm, "").trim();
  const lista = JSON.parse(texto);
  writeFileSync(ELENCO, JSON.stringify(lista, null, 2) + "\n");
  return lista;
}

const PLANTILLA = `Desarrolla el perfil completo de la inmobiliaria indicada, en español de Chile, en Markdown, con estas secciones:

# <Empresa>
## Ficha de la empresa
Tamaño, años en el mercado, proyectos en curso y entregados, unidades por año, segmento, regiones, dueños o grupo económico, constructora (propia, relacionada o externa).
## La postventa hoy
Personas y roles, cómo llegan los requerimientos (canales, horarios), herramientas y sistemas, cómo se asignan, plazos reales, qué miden, qué tercerizan, cómo se coordinan con la constructora, los subcontratistas y las administraciones de edificios.
## Problemas que viven
Los dolores concretos, con 3 a 5 situaciones reales recientes contadas con detalle (fechas aproximadas, edificios ficticios, qué salió mal, quién se enojó, qué costó).
## Tecnología, seguridad y cumplimiento
Madurez tecnológica, equipo de TI, sistemas actuales y contratos vigentes, políticas de datos, nube, proveedores, auditorías, exigencias del directorio o de inversionistas.
## Cultura y toma de decisiones
Cultura, resistencia al cambio, quién decide, quién influye, cómo se aprueban proyectos, experiencias pasadas con tecnología (buenas y malas).
## Quién asiste a la reunión
Nombre ficticio, cargo, trayectoria, personalidad, estilo de conversación (directo, desconfiado, técnico, entusiasta…), qué le importa personalmente y qué le preocupa.
## Lo que la empresa busca y lo que no tolera
Prioridades, restricciones, requisitos indispensables, líneas rojas.
## Información privada
Cosas que la persona sabe y no dice salvo que se lo pregunten bien o venga al caso: problemas internos, presiones, una agenda oculta, conflictos con la constructora, métricas malas, un proveedor actual del que no está contento, etc.

Que sea concreto y creíble; nada genérico. Entre 900 y 1.400 palabras. Responde solo con el Markdown del perfil.`;

async function desarrollar(item) {
  const archivo = join(PERFILES, `${item.id}.md`);
  if (existsSync(archivo)) return "ya existía";
  const r = await llamarAislado({
    modelo: "opus",
    system: CONTEXTO,
    mensaje: `Inmobiliaria: ${item.empresa} (${item.id}).\nResumen: ${item.resumen}\n\n${PLANTILLA}`,
  });
  writeFileSync(archivo, r.texto.replace(/^```(markdown|md)?\n?|```$/gm, "").trim() + "\n");
  return `${Math.round(r.ms / 1000)} s`;
}

const lista = await elenco();
console.log(`Elenco: ${lista.length} inmobiliarias`);
const cola = [...lista];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let item = cola.shift(); item; item = cola.shift()) {
      try {
        console.log(`${item.id}: ${await desarrollar(item)}`);
      } catch (e) {
        console.error(`${item.id}: FALLÓ ${e.message}`);
      }
    }
  }),
);
