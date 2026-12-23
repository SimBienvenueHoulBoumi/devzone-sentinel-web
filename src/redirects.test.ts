import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("redirects", () => {
  it("declares the permanent redirects of the old paths", async () => {
    const redirects = await nextConfig.redirects?.();

    expect(redirects).toEqual([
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
    ]);
  });
});
