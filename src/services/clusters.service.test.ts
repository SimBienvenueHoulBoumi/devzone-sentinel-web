import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import {
  createRegistration,
  getClusters,
  toClusterRegistration,
} from "./clusters.service";

// Client simulé : chaque test fixe la réponse de POST ou de GET.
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

describe("createRegistration", () => {
  it("sends the trimmed name and the environment to POST /api/clusters/registrations", async () => {
    const post = vi.fn().mockResolvedValue({
      registrationId: "r1",
      token: "jeton",
      expiresAt: "2026-12-17T11:00:00Z",
      command: "devzonectl agent install --token jeton",
    });

    await createRegistration(
      { name: "  devzone ", environment: "recette" },
      fakeApi({ post }),
    );

    expect(post).toHaveBeenCalledWith("/api/clusters/registrations", {
      name: "devzone",
      environment: "recette",
    });
  });

  it("sends the config repository without empty branch or path", async () => {
    const post = vi.fn().mockResolvedValue({
      registrationId: "r1",
      token: "jeton",
      expiresAt: "2026-12-17T11:00:00Z",
      command: "devzonectl agent install --token jeton",
    });

    await createRegistration(
      {
        name: "devzone",
        environment: "dev",
        configRepo: {
          url: " git@github.com:team/config.git ",
          branch: " ",
          path: "envs/dev",
        },
      },
      fakeApi({ post }),
    );

    expect(post).toHaveBeenCalledWith("/api/clusters/registrations", {
      name: "devzone",
      environment: "dev",
      configRepo: { url: "git@github.com:team/config.git", path: "envs/dev" },
    });
  });

  it("converts the expiry to a Date and keeps the command and the token", async () => {
    const post = vi.fn().mockResolvedValue({
      registrationId: "r1",
      token: "jeton",
      expiresAt: "2026-12-17T11:00:00Z",
      command: "devzonectl agent install --token jeton",
    });

    const registration = await createRegistration(
      { name: "devzone", environment: "dev" },
      fakeApi({ post }),
    );

    expect(registration.expiresAt).toBeInstanceOf(Date);
    expect(registration.expiresAt.toISOString()).toBe(
      "2026-12-17T11:00:00.000Z",
    );
    expect(registration.token).toBe("jeton");
    expect(registration.command).toContain("--token jeton");
  });
});

describe("toClusterRegistration", () => {
  it("does not change the received response", () => {
    const response = {
      registrationId: "r1",
      token: "t",
      expiresAt: "2026-12-17T11:00:00Z",
      command: "c",
    };

    toClusterRegistration(response);

    expect(response.expiresAt).toBe("2026-12-17T11:00:00Z");
  });
});

describe("getClusters", () => {
  it("lit GET /api/clusters", async () => {
    const get = vi.fn().mockResolvedValue([]);

    expect(await getClusters(fakeApi({ get }))).toEqual([]);
    expect(get).toHaveBeenCalledWith("/api/clusters");
  });
});

describe("getClusters", () => {
  it("keeps the registered clusters only, not the current cluster of a superadmin", async () => {
    // Real shape of GET /api/clusters for a superadmin: the current cluster comes first, without id nor status.
    const api = fakeApi({
      get: vi.fn().mockResolvedValue([
        { name: "devzone", version: "v1.33.1", connected: true, nodes: [] },
        {
          id: "7e01",
          name: "devzone",
          environment: "dev",
          status: "connected",
          lastSeen: "2026-12-27T15:37:07Z",
          kubeVersion: "v1.33.1",
          nodes: [],
        },
      ]),
    });
    const clusters = await getClusters(api);
    expect(clusters.map((c) => c.id)).toEqual(["7e01"]);
  });
});
