import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";
import prettierConfig from "eslint-config-prettier";
import globals from "globals";

// Mismo tope que Plazip: un archivo que pasa de 750 líneas se parte.
const maxLinesRule = ["error", { max: 750, skipBlankLines: true, skipComments: true }];

export default defineConfig([
  globalIgnores(["node_modules", ".wrangler", "worker-configuration.d.ts"]),
  {
    files: ["**/*.{js,mjs,ts}"],
    extends: [js.configs.recommended],
    rules: {
      "max-lines": maxLinesRule,
      // `== null` cubre null y undefined a la vez; el resto debe ser estricto.
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": "error",
      "prefer-const": "error",
      "no-var": "error",
    },
  },
  {
    // El script que crea los agentes y esta config corren en Node.
    files: ["**/*.{js,mjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // Sin aserciones `!` en código de producción: los nulos se manejan explícitamente.
      "@typescript-eslint/no-non-null-assertion": "error",
      // Los textos para el agente llevan números (horas, plazos) todo el tiempo.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // El dominio no conoce el runtime ni los datos del demo: recibe el equipo y los proyectos
    // (src/datos/) desde quien lo usa, igual que el almacén.
    files: ["src/dominio/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["cloudflare:*", "../transporte/*", "../paginas/*", "../datos/*"],
              message:
                "El dominio es puro: sin runtime, transporte, páginas ni datos del demo (llegan por parámetro).",
            },
          ],
        },
      ],
    },
  },
  {
    // Los logs del Worker van a la observabilidad de Cloudflare; el script imprime lo que hace.
    files: ["src/index.ts", "scripts/**"],
    rules: { "no-console": "off" },
  },
  {
    files: ["test/**/*.ts"],
    rules: {
      "max-lines": "off",
      // En tests, `!` expresa una precondición del caso (el fixture existe).
      "@typescript-eslint/no-non-null-assertion": "off",
      // node:test espera cada test() aunque no se haga await de la promesa que devuelve.
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
  // Desactiva las reglas de formato que resuelve Prettier.
  prettierConfig,
]);
