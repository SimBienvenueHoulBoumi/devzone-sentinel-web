import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // La console n'affiche aucune image à redimensionner : sans sharp (code natif), le même build sert à amd64 et arm64.
  images: { unoptimized: true },
  outputFileTracingExcludes: {
    "*": ["node_modules/sharp/**", "node_modules/@img/**"],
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
