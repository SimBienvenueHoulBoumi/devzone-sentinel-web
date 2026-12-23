import { NextResponse, type NextRequest } from "next/server";
import {
  isLocale,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  resolveLocale,
} from "@/i18n/config";

// Nom d'en-tête par défaut des groupes, comme dans services/http/server.ts.
const DEFAULT_GROUPS_HEADER = "X-Auth-Request-Groups";

// En-tête posé sur la requête réécrite : il porte la langue choisie par le proxy.
// Pourquoi : en production, Next rappelle le proxy sur le chemin interne (« /fr/… ») ; sans ce marqueur,
// ce passage serait pris pour une adresse préfixée et redirigé vers lui-même, en boucle.
export const LOCALE_HEADER = "x-devzone-locale";

// Groupes de test du mode développement (#90), ou null : en production, aucun en-tête n'est jamais inventé.
// Pourquoi NODE_ENV : `next build` le fige à "production", la branche disparaît de l'image.
export function devGroups(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.NODE_ENV !== "development") return null;
  return env.DEV_GROUPS?.trim() || null;
}

// Chemin interne d'une page dans une langue (« /applications » → « /fr/applications »), ou null hors pages.
// Pourquoi un segment interne : l'adresse visible ne change pas, mais chaque langue a sa coque statique et son attribut lang.
// Pourquoi « /_kit » ici : un dossier préfixé par « _ » est privé pour Next, la page du kit vit sous /kit.
export function localizedPath(pathname: string, locale: string): string | null {
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    /\.[^/]+$/.test(pathname)
  ) {
    return null;
  }
  const page = pathname === "/_kit" ? "/kit" : pathname;
  return `/${locale}${page === "/" ? "" : page}`;
}

// Langue en tête d'adresse (« /en/applications ») : renvoie la langue et le chemin sans elle, ou null.
function leadingLocale(
  pathname: string,
): { locale: string; rest: string } | null {
  const [, first, ...rest] = pathname.split("/");
  return isLocale(first) ? { locale: first, rest: `/${rest.join("/")}` } : null;
}

// Rôle du proxy, à chaque requête :
// - langue : la page est rendue dans la langue du cookie (français par défaut), sous la même adresse ;
//   une adresse préfixée (« /en/… ») enregistre cette langue puis redirige vers l'adresse sans préfixe ;
// - en local (npm run dev), sans SSO, DEV_GROUPS remplace l'en-tête des groupes, et /api est relayé vers SENTINEL_API_URL.
export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  const prefixed = leadingLocale(pathname);
  if (prefixed && request.headers.get(LOCALE_HEADER) === prefixed.locale) {
    return NextResponse.next();
  }
  if (prefixed) {
    const target = new URL(prefixed.rest + search, request.url);
    const response = NextResponse.redirect(target);
    response.cookies.set(LOCALE_COOKIE, prefixed.locale, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
    return response;
  }

  const groups = devGroups();
  const headers = new Headers(request.headers);
  if (groups) {
    const name = process.env.GROUPS_HEADER || DEFAULT_GROUPS_HEADER;
    // Un en-tête déjà présent (proxy SSO local, test) garde la priorité.
    if (!headers.has(name)) headers.set(name, groups);
  }
  const forward = groups ? { request: { headers } } : undefined;

  const api = process.env.SENTINEL_API_URL;
  if (groups && api && pathname.startsWith("/api/")) {
    return NextResponse.rewrite(new URL(pathname + search, api), forward);
  }

  const locale = resolveLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  const internal = localizedPath(pathname, locale);
  if (internal === null) {
    return NextResponse.next(forward);
  }
  headers.set(LOCALE_HEADER, locale);
  return NextResponse.rewrite(new URL(internal + search, request.url), {
    request: { headers },
  });
}

export const config = {
  // Pourquoi tout « _next/ » : fichiers, images et rechargement à chaud (HMR) ne sont pas des pages à traduire.
  matcher: ["/((?!_next/|favicon.ico).*)"],
};
