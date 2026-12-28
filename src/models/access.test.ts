import { describe, expect, it } from "vitest";
import { accessLevel, rolesWithAccess, serviceAccess } from "./access";
import type { Member, MemberRole } from "./members";

const roles: MemberRole[] = [
  { key: "nexus", displayName: "", service: "nexus", level: "administer" },
  { key: "nexus-read", displayName: "", service: "nexus", level: "read" },
  { key: "gitlab-user", displayName: "", service: "gitlab", level: "use" },
  {
    key: "superadmin",
    displayName: "",
    service: "console",
    level: "administer",
  },
  { key: "portal", displayName: "", service: "console", level: "use" },
  { key: "custom", displayName: "Custom" },
];

function member(...held: string[]): Member {
  return {
    id: "u1",
    userName: "ada",
    email: "ada@example.org",
    displayName: "Ada",
    roles: held,
    state: "active",
  };
}

describe("access", () => {
  const [consoleAccess, gitlab, nexus] = serviceAccess(roles);

  it("lists the console first, then services by name, weakest level first", () => {
    expect(serviceAccess(roles).map((s) => s.name)).toEqual([
      "Console",
      "GitLab",
      "Nexus",
    ]);
    expect(nexus.levels.map((l) => l.role)).toEqual(["nexus-read", "nexus"]);
  });

  it("offers nothing when the platform does not describe its roles", () => {
    expect(serviceAccess([{ key: "portal", displayName: "Portal" }])).toEqual(
      [],
    );
  });

  it("reads the strongest level held", () => {
    expect(accessLevel(member("nexus", "nexus-read"), nexus)).toBe(
      "administer",
    );
    expect(accessLevel(member("nexus-read"), nexus)).toBe("read");
    expect(accessLevel(member("portal"), nexus)).toBeNull();
  });

  it("changes one service and leaves the others", () => {
    const ada = member("custom", "portal", "nexus");
    expect(rolesWithAccess(ada, nexus, "read")).toEqual([
      "custom",
      "portal",
      "nexus-read",
    ]);
    expect(rolesWithAccess(ada, nexus, null)).toEqual(["custom", "portal"]);
    expect(rolesWithAccess(ada, gitlab, "use")).toEqual([
      "custom",
      "portal",
      "nexus",
      "gitlab-user",
    ]);
  });

  it("keeps the console open for a member who administers it", () => {
    expect(
      rolesWithAccess(member("gitlab-user"), consoleAccess, "administer"),
    ).toEqual(["gitlab-user", "portal", "superadmin"]);
  });
});
