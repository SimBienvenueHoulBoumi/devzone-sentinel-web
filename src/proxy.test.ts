import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite } from "next/experimental/testing/server";
import { devGroups, localizedPath, proxy, LOCALE_HEADER } from "./proxy";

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
    expect(getRewrittenUrl(res)).toBe("http://localhost:3000/fr/applications");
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
    expect(getRewrittenUrl(res)).toBe("http://localhost:3000/fr/applications");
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

describe("proxy (language, #99)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("serves the internal localized path as is when the proxy marked it", () => {
    const res = proxy(
      new NextRequest("http://localhost:3000/en/services", {
        headers: { [LOCALE_HEADER]: "en" },
      }),
    );
    expect(res.headers.get("location")).toBeNull();
    expect(isRewrite(res)).toBe(false);
  });

  it("marks the rewritten request with the chosen language", () => {
    const res = proxy(new NextRequest("http://localhost:3000/services"));
    expect(res.headers.get(`x-middleware-request-${LOCALE_HEADER}`)).toBe("fr");
  });

  it("renders pages in French by default, under the same address", () => {
    const res = proxy(new NextRequest("http://localhost:3000/ressources?x=1"));
    expect(getRewrittenUrl(res)).toBe(
      "http://localhost:3000/fr/ressources?x=1",
    );
  });

  it("follows the language cookie", () => {
    const req = new NextRequest("http://localhost:3000/", {
      headers: { cookie: "devzone-locale=en" },
    });
    expect(getRewrittenUrl(proxy(req))).toBe("http://localhost:3000/en");
  });

  it("ignores an unknown language in the cookie", () => {
    const req = new NextRequest("http://localhost:3000/activite", {
      headers: { cookie: "devzone-locale=xx" },
    });
    expect(getRewrittenUrl(proxy(req))).toBe(
      "http://localhost:3000/fr/activite",
    );
  });

  it("saves a language given in the address, then drops it from the address", () => {
    const res = proxy(new NextRequest("http://localhost:3000/en/applications"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/applications",
    );
    expect(res.cookies.get("devzone-locale")?.value).toBe("en");
  });

  it("leaves the API and files alone, and maps the kit", () => {
    expect(localizedPath("/api/apps", "fr")).toBeNull();
    expect(localizedPath("/robots.txt", "fr")).toBeNull();
    expect(localizedPath("/_next/webpack-hmr", "fr")).toBeNull();
    expect(localizedPath("/_kit", "en")).toBe("/en/kit");
  });

  it("still relays /api in development without rewriting it to a language", () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = proxy(new NextRequest("http://localhost:3000/api/apps"));
    expect(isRewrite(res)).toBe(false);
  });
});
