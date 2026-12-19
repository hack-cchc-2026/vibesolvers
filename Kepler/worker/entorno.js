// Se importa ANTES que src/: copia las variables y secretos del Worker a process.env, porque
// algunos módulos leen process.env al importarse. Con nodejs_compat y compatibility_date
// >= 2025-04-01 Cloudflare ya puebla process.env; esto lo asegura sin depender de eso.

import { env } from 'cloudflare:workers';

for (const [k, v] of Object.entries(env ?? {})) if (typeof v === 'string' && process.env[k] === undefined) process.env[k] = v;
