# VibeSolvers

Repositorio del equipo **VibeSolvers** en el Hack 2026 CChC (18 al 20 de diciembre de 2026).

**Track:** Agentes para la cadena de valor

## Stack

- Cloudflare Workers con TypeScript y Durable Objects
- Pruebas con el runner de Node (`node:test`)
- pnpm

## Cómo correrlo

```bash
pnpm install
cp wrangler.example.jsonc wrangler.jsonc
cp .dev.vars.example .dev.vars
pnpm run dev      # http://localhost:8787
pnpm run test
```

## Estructura

| Carpeta | Qué tiene |
|---|---|
| `src/` | El Worker y sus páginas |
| `test/` | Pruebas |
| `agent/` | Configuración de los agentes |
| `scripts/` | Scripts de apoyo |
