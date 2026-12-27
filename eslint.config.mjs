import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // Tests de bout en bout (Playwright) : pas de React, le paramètre `use` des fixtures n'est pas un hook.
    files: [
      "e2e/**/*.ts",
      "playwright.config.ts",
      "playwright.contract.config.ts",
    ],
    rules: {
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    // Les composants n'appellent pas les services ni les hooks : affichage seulement.
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/services/*", "@/services/**"],
              message:
                "Les composants ne doivent pas importer de service (affichage seulement).",
            },
            {
              group: ["@/hooks/*", "@/hooks/**"],
              message:
                "Les composants ne doivent pas importer de hook (affichage seulement).",
            },
          ],
        },
      ],
    },
  },
  {
    // Les services ne dépendent ni de l'UI ni de React : accès aux données uniquement.
    files: ["src/services/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/components/*", "@/components/**"],
              message:
                "Les services ne doivent pas importer de composant (pas de JSX/UI).",
            },
          ],
          paths: [
            {
              name: "react",
              message: "Les services ne doivent pas dépendre de React.",
            },
            {
              name: "react-dom",
              message: "Les services ne doivent pas dépendre de React.",
            },
          ],
        },
      ],
    },
  },
  {
    // `fetch` est centralisé dans services/http pour garder un seul point d'accès réseau.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "N'appeler fetch que dans src/services/http (client HTTP commun).",
        },
      ],
    },
  },
  {
    // Exception : le client HTTP est le seul endroit autorisé à appeler fetch.
    files: ["src/services/http/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-globals": "off",
    },
  },
]);

export default eslintConfig;
