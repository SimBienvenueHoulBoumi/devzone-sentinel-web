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
  // Redirections permanentes (308) : les anciens liens de la supervision continuent de mener au bon endroit.
  async redirects() {
    return [
      { source: "/supervision", destination: "/", permanent: true },
      {
        source: "/supervision/applications",
        destination: "/applications",
        permanent: true,
      },
      {
        source: "/supervision/applications/:path*",
        destination: "/applications/:path*",
        permanent: true,
      },
      {
        source: "/supervision/ressources",
        destination: "/ressources",
        permanent: true,
      },
      {
        source: "/supervision/evenements",
        destination: "/activite",
        permanent: true,
      },
      {
        source: "/supervision/historique",
        destination: "/activite",
        permanent: true,
      },
    ];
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
