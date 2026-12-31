import { describe, expect, it } from "vitest";
import {
  accessLevel,
  offeredRoles,
  rolesWithAccess,
  serviceAccess,
} from "./access";
import type { Member, MemberRole } from "./members";

const roles: MemberRole[] = [
  {
    key: "nexus",
    displayName: "",
    service: "nexus",
    serviceTitle: { fr: "Nexus", en: "Nexus" },
    level: "administer",
  },
  {
    key: "nexus-read",
    displayName: "",
    service: "nexus",
    serviceTitle: { fr: "Nexus", en: "Nexus" },
    level: "read",
  },
  {
    key: "gitlab-user",
    displayName: "",
    service: "gitlab",
    serviceTitle: { fr: "GitLab", en: "GitLab" },
    level: "use",
  },
  {
    key: "superadmin",
    displayName: "",
    service: "console",
    serviceTitle: { fr: "Console", en: "Console" },
    level: "administer",
  },
  {
    key: "portal",
    displayName: "",
    service: "console",
    serviceTitle: { fr: "Console", en: "Console" },
    level: "use",
  },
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
  const [consoleAccess, gitlab, nexus] = serviceAccess(roles, "en");

  it("lists the console first, then services by name, weakest level first", () => {
    expect(serviceAccess(roles, "en").map((s) => s.name)).toEqual([
      "Console",
      "GitLab",
      "Nexus",
    ]);
    expect(nexus.levels.map((l) => l.role)).toEqual(["nexus-read", "nexus"]);
  });

  it("does not offer a service that is not installed", () => {
    const missing: MemberRole = {
      key: "grafana-user",
      displayName: "Grafana",
      service: "monitoring",
      level: "use",
      installed: false,
    };
    const all = [...roles, missing];
    expect(serviceAccess(all, "en").map((s) => s.service)).not.toContain(
      "monitoring",
    );
    expect(offeredRoles(all)).toEqual(roles);
    // Still listed for whoever holds it, so that it can be taken away.
    expect(offeredRoles(all, ["grafana-user"])).toEqual(all);
  });

  it("offers nothing when the platform does not describe its roles", () => {
    expect(
      serviceAccess([{ key: "portal", displayName: "Portal" }], "en"),
    ).toEqual([]);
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
