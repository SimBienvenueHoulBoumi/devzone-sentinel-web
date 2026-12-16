# Conception de devzone-sentinel-web

## Rôle

Interface de devzone-sentinel, séparée du serveur Go (règle du projet : aucun HTML dans la logique serveur). Elle ne
détient aucune donnée ni aucun droit : tout vient de l'**API JSON de sentinel**, qui vérifie les droits côté serveur.

## Pile

- **Next.js 16** (App Router), **React 19**, **TypeScript** `strict`, **Tailwind 4** (seul style : aucun CSS écrit à
  la main hors des directives Tailwind), `output: "standalone"` pour l'image.
- Qualité : ESLint (configuration Next), Prettier, `tsc --noEmit` (`typecheck`), **Vitest + Testing Library** pour les
  composants et le client API.
- Identifiants en anglais, commentaires en français (le pourquoi).

## Accès et routage (même origine)

- Traefik sert un seul nom d'hôte (`portal_host`) : `/api/*` → service sentinel ; tout le reste → cette application.
  Même origine : pas de CORS.
- Le middleware SSO (oauth2-proxy + Zitadel) protège les deux routes et ajoute l'en-tête des groupes
  (`X-Auth-Request-Groups`), effacé à l'entrée (strip) pour qu'un client ne puisse pas le forger.
- **Rendu côté serveur** : les pages appellent l'API de sentinel **dans le cluster** (`SENTINEL_API_URL`, ex.
  `http://devzone-sentinel.devzone-sentinel.svc.cluster.local`) en **relayant l'en-tête des groupes** reçu de Traefik.
- **Côté navigateur** : la supervision se rafraîchit (15 s) par `fetch('/api/...')` sur la même origine (Traefik ajoute
  l'en-tête).
- `/supervision` : affichée seulement si `/api/me` dit `canSupervise` ; sinon page « accès refusé ». L'API refuse de
  toute façon : l'interface n'est pas une barrière de sécurité.

## Structure

```
src/
  app/
    layout.tsx            mise en page commune (en-tête, navigation selon les droits)
    page.tsx              portail
    supervision/page.tsx  supervision
  lib/api/
    types.ts              interfaces TypeScript du contrat (docs/api.md de sentinel)
    client.ts             appels typés (serveur : SENTINEL_API_URL + en-tête relayé ; navigateur : /api), erreurs 401/403
  components/             LinkGroup, AppsTable, HistoryList, AccessDenied, RefreshingSupervision (client)
```

## Image et déploiement

- `Dockerfile` multi-étapes : construction (`node:24-alpine`, `npm ci`, `npm run build`) puis exécution
  **distroless Node, utilisateur non root**, système de fichiers en lecture seule, sortie `standalone`, port 3000.
- Construite dans devzone (runner GitLab du cluster, construction d'images sans démon) à chaque tag, publiée dans Nexus,
  déployée par Argo CD avec sentinel (phase 2, `infra-ansible`).
