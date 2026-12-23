import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import {
  getMembers,
  inviteMember,
  removeMember,
  setMemberActive,
  updateMemberRoles,
} from "./members.service";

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

describe("members service", () => {
  it("reads the overview from GET /api/members", async () => {
    const get = vi.fn().mockResolvedValue({ roles: [], members: [] });
    await expect(getMembers(fakeApi({ get }))).resolves.toEqual({
      roles: [],
      members: [],
    });
    expect(get).toHaveBeenCalledWith("/api/members");
  });

  it("sends a trimmed invitation with POST", async () => {
    const post = vi.fn().mockResolvedValue({ id: "u1" });
    await inviteMember(
      {
        email: " ada@example.org ",
        givenName: " Ada ",
        familyName: "Lovelace ",
        roles: ["portail"],
      },
      fakeApi({ post }),
    );
    expect(post).toHaveBeenCalledWith("/api/members", {
      email: "ada@example.org",
      givenName: "Ada",
      familyName: "Lovelace",
      roles: ["portail"],
    });
  });

  it("patches roles and activation, deletes access, with the id encoded", async () => {
    const patch = vi.fn().mockResolvedValue({});
    const del = vi.fn().mockResolvedValue(undefined);
    const api = fakeApi({ patch, delete: del });
    await updateMemberRoles("a/b", ["superadmin"], api);
    await setMemberActive("u1", false, api);
    await removeMember("u1", api);
    expect(patch).toHaveBeenNthCalledWith(1, "/api/members/a%2Fb", {
      roles: ["superadmin"],
    });
    expect(patch).toHaveBeenNthCalledWith(2, "/api/members/u1", {
      active: false,
    });
    expect(del).toHaveBeenCalledWith("/api/members/u1");
  });
});
