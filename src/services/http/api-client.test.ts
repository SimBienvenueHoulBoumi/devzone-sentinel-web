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

  it("returns the parsed JSON for a 200 answer", async () => {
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

  it("keeps the error code of a refused request", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse(409, { error: "insufficient_memory" }),
        )
        .mockResolvedValueOnce(new Response("oops", { status: 500 })),
    );
    const client = createApiClient({ baseUrl: "" });

    const refused = await client.post("/api/x", {}).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused).toMatchObject({ status: 409, code: "insufficient_memory" });

    const broken = await client.get("/api/x").catch((e: unknown) => e);
    expect(broken).toMatchObject({ status: 500, code: undefined });
  });

  it("uses an empty base for a path relative to the same origin", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, []));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({ baseUrl: "" }).get("/api/links");

    expect(fetchMock.mock.calls[0][0]).toBe("/api/links");
  });

  it("relays the groups header when given", async () => {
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

  it("adds no header without groups", async () => {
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

  it("throws ForbiddenError for a 403", async () => {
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

  it("throws ForbiddenError for a 401", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, {})));

    await expect(
      createApiClient({ baseUrl: "" }).get("/api/links"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws NotFoundError for a 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(404, { error: "not_found" })),
    );

    await expect(
      createApiClient({ baseUrl: "" }).get("/api/x"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws ApiError with the status for a 500", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(500, {})));

    const error = await createApiClient({ baseUrl: "" })
      .get("/api/links")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(ForbiddenError);
    expect((error as ApiError).status).toBe(500);
  });

  it("turns a network failure into an ApiError with status 0", async () => {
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

  it("sends a POST with a JSON body and returns the parsed answer", async () => {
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

  it("throws ForbiddenError for a refused POST (403)", async () => {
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
