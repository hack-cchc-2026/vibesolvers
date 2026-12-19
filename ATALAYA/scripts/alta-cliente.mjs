#!/usr/bin/env node
// Da de alta una inmobiliaria nueva sin tocar el código: crea clientes/<id>/ con su wrangler.jsonc
// (un Worker y un Durable Object propios: sus datos no se mezclan con los de nadie) y su .env para
// `pnpm run agente -- --cliente <id>` (su agente de ElevenLabs, con su nombre y su voz). No llama a
// ningún servicio ni sube nada: deja los archivos y dice los pasos que siguen (docs/producto.md).
//
//   pnpm run alta -- altamira "Inmobiliaria Altamira" [Javi]
//
// Los archivos creados no se suben a git (.gitignore: wrangler.jsonc, .env, .agente.json).

import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const [id = "", nombre = "", agente = "Javi"] = process.argv.slice(2).filter((a) => a !== "--");

if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(id) || !nombre.trim()) {
  console.error('Uso: pnpm run alta -- <id> "Nombre de la inmobiliaria" [nombre del agente]');
  console.error("El id va en minúsculas, con números o guiones: altamira, inmobiliaria-sur.");
  process.exit(1);
}

const carpeta = join(raiz, "clientes", id);
const wrangler = join(carpeta, "wrangler.jsonc");
const env = join(carpeta, ".env");
if (existsSync(wrangler) || existsSync(env)) {
  console.error(`clientes/${id}/ ya tiene configuración: no se sobrescribe nada.`);
  process.exit(1);
}
mkdirSync(carpeta, { recursive: true });

// La configuración del Worker sale del ejemplo, con las rutas relativas a clientes/<id>/.
const base = readFileSync(join(raiz, "wrangler.example.jsonc"), "utf8")
  .replace(
    '"node_modules/wrangler/config-schema.json"',
    '"../../node_modules/wrangler/config-schema.json"',
  )
  .replace('"name": "vibesolvers-postventa"', `"name": "postventa-${id}"`)
  .replace('"main": "src/index.ts"', '"main": "../../src/index.ts"')
  .replace(/"NOMBRE_INMOBILIARIA": "[^"]*"/, `"NOMBRE_INMOBILIARIA": ${JSON.stringify(nombre)}`)
  .replace(/"NOMBRE_AGENTE": "[^"]*"/, `"NOMBRE_AGENTE": ${JSON.stringify(agente)}`);
writeFileSync(wrangler, base);

// El secreto de las tools se genera aquí y queda solo en clientes/<id>/.env.
const secreto = randomBytes(24).toString("hex");
const ejemplo = readFileSync(join(raiz, ".env.example"), "utf8")
  .replace(/^TOOLS_URL=.*$/m, `TOOLS_URL=https://postventa-${id}.<tu-subdominio>.workers.dev`)
  .replace(/^TOOLS_SECRET=.*$/m, `TOOLS_SECRET=${secreto}`)
  .replace(/^NOMBRE_INMOBILIARIA=.*$/m, `NOMBRE_INMOBILIARIA=${JSON.stringify(nombre)}`)
  .replace(/^NOMBRE_AGENTE=.*$/m, `NOMBRE_AGENTE=${agente}`);
writeFileSync(env, ejemplo);

const cfg = `--config clientes/${id}/wrangler.jsonc`;
console.log(`Listo: clientes/${id}/wrangler.jsonc y clientes/${id}/.env (no se suben a git).

Pasos que siguen (docs/producto.md, «Instalación por inmobiliaria»):
  1. En clientes/${id}/wrangler.jsonc agrega "account_id" si tienes varias cuentas de Cloudflare.
  2. Guarda el secreto de las tools en el Worker (lo lee de clientes/${id}/.env, sin mostrarlo):
       grep '^TOOLS_SECRET=' clientes/${id}/.env | cut -d= -f2 | pnpm exec wrangler secret put TOOLS_SECRET ${cfg}
  3. Despliega:  pnpm exec wrangler deploy ${cfg}
     y copia la URL en TOOLS_URL de clientes/${id}/.env.
  4. Completa ELEVENLABS_API_KEY y ELEVENLABS_VOICE_ID en clientes/${id}/.env y crea su agente:
       pnpm run agente -- --cliente ${id}
     Copia AGENT_ID y TECNICO_AGENT_ID (clientes/${id}/.agente.json) en su wrangler.jsonc y despliega de nuevo.
  5. Entra a /activacion: importa proyectos, equipo, subcontratos y unidades; pasa a observación en /gobernanza.`);
