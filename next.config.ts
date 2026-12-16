import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Pourquoi une réécriture : un dossier préfixé par « _ » est privé pour Next ; la page du kit vit sous /kit et répond à /_kit.
  async rewrites() {
    return [{ source: "/_kit", destination: "/kit" }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
