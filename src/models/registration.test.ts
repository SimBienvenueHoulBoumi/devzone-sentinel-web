import { describe, expect, it } from "vitest";
import {
  ownerPrefix,
  validateRegistration,
  validRepoUrl,
  type ClusterEnvironment,
} from "./index";

const REPO = { url: "https://github.com/team/config.git" };

describe("validateRegistration", () => {
  it("accepts a lowercase name with hyphens, without error", () => {
    expect(
      validateRegistration({
        name: "devzone-dev",
        environment: "dev",
        configRepo: REPO,
      }),
    ).toEqual({});
  });

  it("ignores spaces around the name", () => {
    expect(
      validateRegistration({
        name: "  devzone  ",
        environment: "recette",
        configRepo: REPO,
      }),
    ).toEqual({});
  });

  it("refuses an empty or blank name", () => {
    expect(
      validateRegistration({ name: "   ", environment: "dev" }).name,
    ).toBeDefined();
  });

  it.each(["Dev Zone", "devZone", "-dev", "dev-", "dev_zone", "dév"])(
    "refuses the name “%s”",
    (name) => {
      expect(validateRegistration({ name, environment: "prod" }).name).toBe(
        "registration.errors.nameFormat",
      );
    },
  );

  it("accepts exactly 63 characters and refuses 64", () => {
    expect(
      validateRegistration({
        name: "a".repeat(63),
        environment: "dev",
        configRepo: REPO,
      }),
    ).toEqual({});
    expect(
      validateRegistration({ name: "a".repeat(64), environment: "dev" }).name,
    ).toBeDefined();
  });

  it("refuses an environment outside the three contract values", () => {
    const errors = validateRegistration({
      name: "devzone",
      environment: "staging" as ClusterEnvironment,
    });
    expect(errors.environment).toBe("registration.errors.environmentRequired");
    expect(errors.name).toBeUndefined();
  });

  it("requires the configuration repository", () => {
    expect(
      validateRegistration({ name: "devzone", environment: "dev" }).repoUrl,
    ).toBe("registration.errors.repoUrlRequired");
  });

  it.each([
    "https://github.com/team/config.git",
    "ssh://git@gitlab.example:2222/team/config.git",
    "git@github.com:team/config.git",
  ])("accepts the repository %s", (url) => {
    expect(validRepoUrl(url)).toBe(true);
  });

  it.each([
    "http://github.com/team/config.git",
    "https://github.com",
    "https://github.com/a/b;rm -rf",
    "file:///tmp/repo",
    "github.com/team/config",
  ])("refuses the repository %s", (url) => {
    expect(validRepoUrl(url)).toBe(false);
  });

  it("checks the branch and keeps the path inside the repository", () => {
    const check = (branch: string, path: string) =>
      validateRegistration({
        name: "devzone",
        environment: "dev",
        configRepo: { ...REPO, branch, path },
      });
    expect(check("release/1.0", "envs/dev")).toEqual({});
    expect(check("a..b", "").repoBranch).toBe(
      "registration.errors.repoBranchFormat",
    );
    expect(check("", "../x").repoPath).toBe(
      "registration.errors.repoPathFormat",
    );
    expect(check("", "a/../../x").repoPath).toBe(
      "registration.errors.repoPathFormat",
    );
    expect(check("", "/etc").repoPath).toBe(
      "registration.errors.repoPathFormat",
    );
    expect(check("", "a/../b")).toEqual({});
  });
});

describe("ownerPrefix", () => {
  it("keeps the host and the owner of the repository", () => {
    expect(ownerPrefix("https://github.com/team/config.git")).toBe(
      "https://github.com/team/",
    );
    expect(ownerPrefix(" git@github.com:team/config.git ")).toBe(
      "git@github.com:team/",
    );
    expect(ownerPrefix("ssh://git@gitlab.example/group/sub/config.git")).toBe(
      "ssh://git@gitlab.example/group/",
    );
  });

  it("gives nothing without an owner segment", () => {
    expect(ownerPrefix("https://github.com/config.git")).toBeNull();
    expect(ownerPrefix("git@github.com:config.git")).toBeNull();
    expect(ownerPrefix("not a url")).toBeNull();
  });
});
