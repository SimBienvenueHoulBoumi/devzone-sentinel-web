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

## Architecture : composants et services

Projet créé avec la CLI officielle (`create-next-app` 16.5.2 : TypeScript, Tailwind, ESLint, App Router, `src/`),
puis organisé en **couches**, chacune avec une seule responsabilité et ses tests :

```
src/
  app/                          routes Next.js, FINES : assemblent services et composants, aucune logique
    layout.tsx                  mise en page (en-tête, navigation selon les droits)
    page.tsx                    portail
    supervision/page.tsx        supervision
  models/                       types du domaine (contrat de l'API de sentinel) : Me, Link, AppState, HistoryEntry
  services/                     accès aux données et logique, un service par domaine
    http/                       client HTTP commun : base (serveur : SENTINEL_API_URL + en-tête des groupes
                                relayé ; navigateur : /api), erreurs typées (ForbiddenError, ApiError)
    access.service.ts           droits (/api/me) : canPortal, canSupervise
    links.service.ts            liens (/api/links) et leur regroupement / tri
    apps.service.ts             état des applications (/api/apps)
    history.service.ts          historique des réparations (/api/history)
  hooks/                        état côté client (useSupervision : rafraîchissement 15 s, arrêt au démontage)
  components/                   affichage seulement : props typées, aucun appel réseau, aucune logique métier
    layout/                     Header, Navigation
    portal/                     LinkGroup, LinkCard
    supervision/                AppsTable, HistoryList, HealthBadge
    common/                     AccessDenied, ErrorMessage, Loading
```

**Règles de dépendance** (vérifiées en relecture) :
- `components` n'importe que `models` (et d'autres `components`) : jamais `services` ni `fetch`.
- `services` n'importe que `models` et `services/http` : jamais de JSX.
- `hooks` utilisent les `services` côté client ; `app/` utilise `services` (serveur) et `components`/`hooks`.
- Un appel réseau n'existe que dans `services/http`.

**Tests** : services (réponses simulées : formes, erreurs 401/403/404, regroupement des liens), composants (Testing
Library : rendu à partir de props, accessibilité de base), hooks (rafraîchissement avec horloge simulée).

## Image et déploiement

- `Dockerfile` multi-étapes : construction (`node:24-alpine`, `npm ci`, `npm run build`) puis exécution
  **distroless Node, utilisateur non root**, système de fichiers en lecture seule, sortie `standalone`, port 3000.
- Construite dans devzone (runner GitLab du cluster, construction d'images sans démon) à chaque tag, publiée dans Nexus,
  déployée par Argo CD avec sentinel (phase 2, `infra-ansible`).
