import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: process.cwd(),
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "./src"),
      // "server-only" n'est pas un module résolu par Vite hors Next : on le remplace par le stub vide fourni par Next.
      "server-only": path.resolve(
        process.cwd(),
        "node_modules/next/dist/compiled/server-only/empty.js",
      ),
    },
  },
  server: {
    fs: {
      // Le worktree est sous .git/ ; on autorise explicitement son accès à Vite.
      allow: [process.cwd()],
      strict: false,
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
