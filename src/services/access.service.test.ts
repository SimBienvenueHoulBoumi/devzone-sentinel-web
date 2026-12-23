import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// connection() n'a de sens que dans une vraie requête : il est neutralisé pour les tests unitaires.
vi.mock("next/server", () => ({
  connection: async () => undefined,
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

import { getAccess } from "./access.service";

describe("getAccess", () => {
  beforeEach(() => {
    process.env.SENTINEL_API_URL = "http://sentinel:8080";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns only canPortal and canSupervise from /api/me", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            groups: ["superadmin"],
            canPortal: true,
            canSupervise: true,
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(getAccess()).resolves.toEqual({
      canPortal: true,
      canSupervise: true,
    });
  });

  it("returns no rights when the caller has no group", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            groups: [],
            canPortal: false,
            canSupervise: false,
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(getAccess()).resolves.toEqual({
      canPortal: false,
      canSupervise: false,
    });
  });
});
