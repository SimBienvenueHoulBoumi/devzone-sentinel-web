import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite } from "next/experimental/testing/server";
import { devGroups, proxy } from "./proxy";

const forwarded = (res: Response) =>
  res.headers.get("x-middleware-request-x-auth-request-groups");

describe("proxy (DEV_GROUPS, #90)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("ignores DEV_GROUPS outside development mode", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEV_GROUPS", "superadmin");
    expect(devGroups()).toBeNull();
    const res = proxy(new NextRequest("http://localhost:3000/applications"));
    expect(forwarded(res)).toBeNull();
    expect(isRewrite(res)).toBe(false);
  });

  it("changes nothing without DEV_GROUPS", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_GROUPS", "  ");
    const res = proxy(new NextRequest("http://localhost:3000/"));
    expect(forwarded(res)).toBeNull();
  });

  it("sets the groups header on pages in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_GROUPS", "superadmin");
    const res = proxy(new NextRequest("http://localhost:3000/applications"));
    expect(forwarded(res)).toBe("superadmin");
    expect(isRewrite(res)).toBe(false);
  });

  it("keeps a header already present", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_GROUPS", "superadmin");
    const req = new NextRequest("http://localhost:3000/", {
      headers: { "X-Auth-Request-Groups": "portail" },
    });
    expect(forwarded(proxy(req))).toBe("portail");
  });

  it("relays /api to SENTINEL_API_URL with the header", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_GROUPS", "superadmin");
    vi.stubEnv("SENTINEL_API_URL", "http://127.0.0.1:8090");
    const res = proxy(
      new NextRequest("http://localhost:3000/api/metrics?window=1h"),
    );
    expect(isRewrite(res)).toBe(true);
    expect(getRewrittenUrl(res)).toBe(
      "http://127.0.0.1:8090/api/metrics?window=1h",
    );
    expect(forwarded(res)).toBe("superadmin");
  });
});
