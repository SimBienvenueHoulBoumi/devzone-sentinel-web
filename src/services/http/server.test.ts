import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// connection() n'a de sens que dans une vraie requête : il est neutralisé pour les tests unitaires.
vi.mock("next/server", () => ({
  connection: async () => undefined,
}));

// Les en-têtes de la requête entrante sont simulés ; le test fixe leur contenu.
const headersMock = vi.fn();
vi.mock("next/headers", () => ({
  headers: () => headersMock(),
}));

import { createServerApiClient } from "./server";

describe("createServerApiClient", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.SENTINEL_API_URL = "http://sentinel:8080";
    delete process.env.GROUPS_HEADER;
    headersMock.mockResolvedValue(
      new Headers({ "X-Auth-Request-Groups": "portail" }),
    );
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ canPortal: true }), { status: 200 }),
        ),
    );
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("lève une erreur explicite si SENTINEL_API_URL manque", async () => {
    delete process.env.SENTINEL_API_URL;

    await expect(createServerApiClient()).rejects.toThrow("SENTINEL_API_URL");
  });

  it("relaie l'en-tête par défaut X-Auth-Request-Groups vers l'API", async () => {
    const client = await createServerApiClient();
    await client.get("/api/me");

    const fetchMock = vi.mocked(fetch);
    expect(fetchMock.mock.calls[0][0]).toBe("http://sentinel:8080/api/me");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toEqual({
      "X-Auth-Request-Groups": "portail",
    });
  });

  it("utilise le nom d'en-tête configuré par GROUPS_HEADER", async () => {
    process.env.GROUPS_HEADER = "X-Custom-Groups";
    headersMock.mockResolvedValue(
      new Headers({ "X-Custom-Groups": "superadmin" }),
    );

    const client = await createServerApiClient();
    await client.get("/api/me");

    expect((vi.mocked(fetch).mock.calls[0][1] as RequestInit).headers).toEqual({
      "X-Custom-Groups": "superadmin",
    });
  });
});
