# Conception de devzone-sentinel-web

## Rôle

Interface de la plateforme, séparée de son serveur (règle du projet : aucun HTML dans la logique serveur). Elle ne
détient aucune donnée ni aucun droit : tout vient de l'**API JSON de sentinel**, qui vérifie les droits côté serveur.

## Pile

- **Next.js 16** (App Router), **React 19**, **TypeScript** `strict`, **Tailwind 4** (seul style : aucun CSS écrit à
  la main hors des directives Tailwind), `output: "standalone"` pour l'image.
- Qualité : ESLint (configuration Next), Prettier, `tsc --noEmit` (`typecheck`), **Vitest + Testing Library** pour les
  composants et le client API.
- Identifiants en anglais, commentaires en français (le pourquoi).

## Accès

- L'application et l'API de la plateforme sont servies sous la **même origine** (`/api/*` vers l'API, le reste vers
  cette application) : pas de CORS.
- L'**authentification est faite en amont** ; elle transmet les groupes de l'utilisateur dans un en-tête dont le nom est
  configurable (`GROUPS_HEADER`). L'application ne fait que le relayer : **les droits sont vérifiés par l'API**.
- **Rendu côté serveur** : les pages appellent l'API (`SENTINEL_API_URL`) en relayant cet en-tête.
- **Côté navigateur** : la supervision se rafraîchit (15 s) par `fetch('/api/...')` sur la même origine.
- `/sante`, `/applications`, `/ressources` et `/activite` : affichées seulement si `/api/me` dit `canSupervise` ; sinon page
  « accès refusé ». L'API refuse de toute façon : l'interface n'est pas une barrière de sécurité.

## Page Santé

- Elle montre et décide ; **elle ne répare rien elle-même**. Les réparations tournent dans le cluster
  (devzone-sentinel) et continuent quand la page est fermée.
- Lecture de `/api/repairs` toutes les 5 s, et aussitôt qu'un événement arrive dans le flux. Lien coupé : la page le
  dit et garde les dernières données avec leur heure.
- « Mettre en pause » agit sans confirmation, car arrêter est le choix sûr. Passer en automatique en demande une.
- Une valeur inconnue de l'API (console plus récente) a un libellé de repli ; une console sans cette route est
  annoncée comme à mettre à jour.
- Accueil, « Criticité par service » : une alerte est ouverte si son début n'a pas de fin. Un événement ponctuel
  (réparation échouée, mémoire épuisée) est un incident passé.

## Architecture : composants et services

Projet créé avec la CLI officielle (`create-next-app` 16.5.2 : TypeScript, Tailwind, ESLint, App Router, `src/`),
puis organisé en **couches**, chacune avec une seule responsabilité et ses tests :

```
src/
  app/                          routes Next.js, FINES : assemblent services et composants, aucune logique
    layout.tsx                  mise en page (en-tête, navigation selon les droits)
    page.tsx                    accueil
    services/page.tsx           services
    applications/page.tsx       applications
    ressources/page.tsx         ressources
    activite/page.tsx           activité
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
    layout/                     AppShell, TopBar, MainNav, navigation
    portal/                     LinkGroup, LinkCard
    supervision/                EventFeed, AppsTable, HistoryTable, ActivityTimeline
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
- Construite et publiée à chaque version (tag `vX.Y.Z`).
