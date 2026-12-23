import { NextResponse, type NextRequest } from "next/server";

// Nom d'en-tête par défaut des groupes, comme dans services/http/server.ts.
const DEFAULT_GROUPS_HEADER = "X-Auth-Request-Groups";

// Groupes de test du mode développement (#90), ou null : en production, aucun en-tête n'est jamais inventé.
// Pourquoi NODE_ENV : `next build` le fige à "production", la branche disparaît de l'image.
export function devGroups(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.NODE_ENV !== "development") return null;
  return env.DEV_GROUPS?.trim() || null;
}

// En local (npm run dev), aucun SSO ne pose l'en-tête des groupes : DEV_GROUPS le remplace pour les pages, et les
// appels /api du navigateur sont relayés vers SENTINEL_API_URL avec lui. Sans DEV_GROUPS, rien ne change.
export function proxy(request: NextRequest): NextResponse {
  const groups = devGroups();
  if (!groups) return NextResponse.next();

  const name = process.env.GROUPS_HEADER || DEFAULT_GROUPS_HEADER;
  const headers = new Headers(request.headers);
  // Un en-tête déjà présent (proxy SSO local, test) garde la priorité.
  if (!headers.has(name)) headers.set(name, groups);

  const api = process.env.SENTINEL_API_URL;
  const { pathname, search } = request.nextUrl;
  if (api && pathname.startsWith("/api/")) {
    return NextResponse.rewrite(new URL(pathname + search, api), {
      request: { headers },
    });
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
