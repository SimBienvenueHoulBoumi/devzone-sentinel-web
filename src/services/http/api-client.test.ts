import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "./api-client";
import {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "./errors";

// Réponse JSON minimale pour simuler fetch.
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

describe("createApiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renvoie le JSON parsé pour une réponse 200", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { canPortal: true }));
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient({ baseUrl: "http://sentinel" });
    const result = await client.get<{ canPortal: boolean }>("/api/me");

    expect(result).toEqual({ canPortal: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://sentinel/api/me",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
  });

  it("utilise une base vide pour un chemin relatif à la même origine", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, []));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({ baseUrl: "" }).get("/api/links");

    expect(fetchMock.mock.calls[0][0]).toBe("/api/links");
  });

  it("relaie l'en-tête des groupes quand il est fourni", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({
      baseUrl: "http://sentinel",
      groupsHeader: "X-Forwarded-Groups",
      groups: "portail,superadmin",
    }).get("/api/me");

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).toEqual({
      "X-Forwarded-Groups": "portail,superadmin",
    });
  });

  it("n'ajoute aucun en-tête sans groupes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({
      baseUrl: "",
      groupsHeader: "X-Forwarded-Groups",
      groups: null,
    }).get("/api/me");

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).toEqual({});
  });

  it("lève ForbiddenError pour une 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(403, { error: "forbidden" })),
    );

    const error = await createApiClient({ baseUrl: "" })
      .get("/api/links")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
  });

  it("lève ForbiddenError pour une 401", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, {})));

    await expect(
      createApiClient({ baseUrl: "" }).get("/api/links"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("lève NotFoundError pour une 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(404, { error: "not_found" })),
    );

    await expect(
      createApiClient({ baseUrl: "" }).get("/api/x"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lève ApiError avec le statut pour une 500", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(500, {})));

    const error = await createApiClient({ baseUrl: "" })
      .get("/api/links")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(ForbiddenError);
    expect((error as ApiError).status).toBe(500);
  });

  it("transforme un échec réseau en ApiError de statut 0", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    const error = await createApiClient({ baseUrl: "" })
      .get("/api/links")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
  });

  it("envoie un POST avec un corps JSON et renvoie la réponse parsée", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(201, { registrationId: "r1" }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApiClient({ baseUrl: "" }).post<{
      registrationId: string;
    }>("/api/clusters/registrations", { name: "devzone", environment: "dev" });

    expect(result).toEqual({ registrationId: "r1" });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBe(
      JSON.stringify({ name: "devzone", environment: "dev" }),
    );
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
  });

  it("lève ForbiddenError pour un POST refusé (403)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(403, { error: "forbidden" })),
    );

    await expect(
      createApiClient({ baseUrl: "" }).post("/api/clusters/registrations", {}),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("createApiClient put", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a JSON body with PUT and returns the parsed response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: 1 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApiClient({ baseUrl: "" }).put("/api/settings", {
      a: 1,
    });

    expect(result).toEqual({ ok: 1 });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
  });

  it("throws ValidationError with the field errors on a 422", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(422, {
          error: "validation",
          fields: [{ field: "activity.retentionDays", message: "invalide" }],
        }),
      ),
    );

    const error = await createApiClient({ baseUrl: "" })
      .put("/api/settings", {})
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fields).toEqual([
      { field: "activity.retentionDays", message: "invalide" },
    ]);
  });
});
