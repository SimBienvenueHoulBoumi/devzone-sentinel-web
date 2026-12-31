import { describe, expect, it, vi } from "vitest";
import type { ClusterBootstrap } from "@/models";
import type { ApiClient } from "@/services/http";
import {
  getClusterBootstrap,
  requestClusterBootstrap,
  requestModuleRemoval,
  requestModuleStandby,
  requestModuleVersion,
} from "./bootstrap.service";

function fakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    ...overrides,
  };
}

describe("bootstrap.service", () => {
  it("reads the catalog of an encoded cluster identifier", async () => {
    const body: ClusterBootstrap = {
      catalog: [{ name: "traefik", memoryBytes: 1 }],
      argocdMemoryBytes: 2,
      request: null,
    };
    const api = fakeApi({ get: vi.fn().mockResolvedValue(body) });

    await expect(getClusterBootstrap("a/b", api)).resolves.toEqual(body);
    expect(api.get).toHaveBeenCalledWith("/api/clusters/a%2Fb/bootstrap");
  });

  it("posts the chosen modules and converts the expiration", async () => {
    const api = fakeApi({
      post: vi.fn().mockResolvedValue({
        instructionId: "i1",
        expiresAt: "2026-12-20T12:01:00Z",
      }),
    });

    const request = await requestClusterBootstrap("c1", ["traefik"], {}, api);

    expect(api.post).toHaveBeenCalledWith("/api/clusters/c1/bootstrap", {
      modules: ["traefik"],
    });
    expect(request.expiresAt).toEqual(new Date("2026-12-20T12:01:00Z"));
  });

  it("sends the domain and the issuer when chosen", async () => {
    const api = fakeApi({
      post: vi.fn().mockResolvedValue({
        instructionId: "i1",
        expiresAt: "2026-12-20T12:01:00Z",
      }),
    });
    await requestClusterBootstrap(
      "c1",
      ["cert-manager", "zitadel"],
      { domain: "lab.example.org", issuer: "selfsigned" },
      api,
    );
    expect(api.post).toHaveBeenCalledWith("/api/clusters/c1/bootstrap", {
      modules: ["cert-manager", "zitadel"],
      domain: "lab.example.org",
      issuer: "selfsigned",
    });
  });

  it("deletes an encoded module of an encoded cluster", async () => {
    const api = fakeApi({
      patch: vi.fn(),
      delete: vi.fn().mockResolvedValue({
        instructionId: "r1",
        expiresAt: "2026-12-20T12:01:00Z",
      }),
    });

    const request = await requestModuleRemoval(
      "a/b",
      "cert-manager",
      false,
      api,
    );

    expect(api.delete).toHaveBeenCalledWith(
      "/api/clusters/a%2Fb/bootstrap/modules/cert-manager",
    );
    expect(request.instructionId).toBe("r1");
  });

  it.each([true, false])("asks for a standby (asleep: %s)", async (asleep) => {
    const api = fakeApi({
      put: vi.fn().mockResolvedValue({
        instructionId: "s1",
        expiresAt: "2026-12-20T12:01:00Z",
      }),
    });

    const request = await requestModuleStandby("a/b", "gitlab", asleep, api);

    expect(api.put).toHaveBeenCalledWith(
      "/api/clusters/a%2Fb/bootstrap/modules/gitlab/standby",
      { asleep },
    );
    expect(request.instructionId).toBe("s1");
  });

  it("asks for a version without ever naming it", async () => {
    const api = fakeApi({
      put: vi.fn().mockResolvedValue({
        instructionId: "v1",
        expiresAt: "2026-12-20T12:01:00Z",
      }),
    });
    await requestModuleVersion("a/b", "gitlab", "previous", api);
    expect(api.put).toHaveBeenCalledWith(
      "/api/clusters/a%2Fb/bootstrap/modules/gitlab/version",
      { to: "previous" },
    );
  });
});
