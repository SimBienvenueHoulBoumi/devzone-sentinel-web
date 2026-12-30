# devzone-sentinel-web

Interface web de la plateforme **devzone** : le **portail** des services (pour tous) et la **supervision** des
applications (réservée au superadmin). Application **Next.js** (TypeScript, Tailwind) avec sa propre image ; les données
viennent de l'API JSON de la plateforme (`SENTINEL_API_URL`).

| Page            | Qui               | Contenu                                                         |
| --------------- | ----------------- | --------------------------------------------------------------- |
| `/`             | rôle `portail`    | état global, raccourcis vers les services, alertes et anomalies |
| `/services`     | rôle `portail`    | liens vers les services, groupés                                |
| `/sante`        | rôle `superadmin` | pannes en cours, leur cause, leur réparation ; pause et accords |
| `/applications` | rôle `superadmin` | applications du cluster, santé et réparations                   |
| `/ressources`   | rôle `superadmin` | CPU et mémoire du cluster et des applications                   |
| `/activite`     | rôle `superadmin` | événements et réparations dans une seule chronologie            |

Conception : [docs/conception.md](docs/conception.md).

## Développement

```bash
npm ci
npm run dev          # http://localhost:3000 (SENTINEL_API_URL vers une API sentinel)
npm run lint && npm run typecheck && npm run test && npm run build
npm run format       # formater le code (Prettier + ordre des classes Tailwind)
```

Scripts disponibles : `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `format`, `format:check`.

### Tests de bout en bout

```bash
npx playwright install chromium   # une fois
npm run test:e2e                  # build de production, puis toute la suite
E2E_SKIP_BUILD=1 npm run test:e2e # relance sans reconstruire
npx playwright test e2e/specs/applications.spec.ts   # un seul fichier
```

La suite pilote un vrai navigateur sur la console construite comme l'image (`next build`, serveur standalone),
devant un relais qui joue l'ingress et le SSO, branchée sur un faux serveur sentinel aux données fixes. Chaque test
échoue aussi sur une erreur de la console du navigateur.

| Dossier                   | Rôle                                                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/specs/`              | un fichier par fonctionnalité : droits, écran sans cluster, accueil, services, applications, ressources, activité, configuration, navigation, pannes de l'API, kit, mobile, langue |
| `e2e/support/fixtures.ts` | rôle de l'utilisateur, pilotage du faux serveur, garde des erreurs du navigateur                                                                                                   |
| `e2e/mock-api/`           | faux serveur sentinel : mêmes routes, formats et rôles que l'API (`/__mock/*` pour les tests)                                                                                      |
| `e2e/support/i18n.ts`     | textes attendus, lus dans les dictionnaires : aucun test ne dépend d'une langue                                                                                                    |
| `e2e/edge/server.ts`      | relais d'entrée : `/api` vers le faux serveur, le reste vers la console, groupes posés depuis un cookie                                                                            |

### Tests de contrat

```bash
npm run test:contract                  # build, cluster kwok, sentinelle réelle, puis la suite
E2E_SKIP_BUILD=1 npm run test:contract # relance sans reconstruire
```

Le faux serveur peut mentir : les tests de bout en bout restent verts quand la sentinelle répond autrement. Les tests
de contrat le vérifient face à la **sentinelle réelle**, à la version de `e2e/contract/versions.env`, sur un cluster
kwok (vraie API Kubernetes, nœuds et pods simulés, sans Docker) chargé de `e2e/contract/fixtures.yaml`. Un agent
minimal (`e2e/contract/agent.ts`) enregistre et connecte un cluster, et répond aux demandes d'audit.

- `e2e/contract/specs/api-shape.spec.ts` : chaque route GET lue par la console a la même forme (champs et types)
  sur les deux serveurs ; le catalogue du socle liste les mêmes modules.
- `e2e/contract/specs/pages.spec.ts` : chaque page s'ouvre sur la sentinelle réelle, sans erreur du navigateur.

Prérequis : Go et kubectl. Les outils sont compilés dans `.cache/contract/` au premier lancement. Une nouvelle
version de la sentinelle se monte dans `versions.env` ; un écart se corrige dans le faux serveur, ou se signale à la
sentinelle.

### Tester en local, sans SSO

1. API : dans `devzone-sentinel`, `LISTEN_ADDR=127.0.0.1:8090 go run ./cmd/sentinel` (branchée sur le cluster du
   contexte `kubectl` courant, réparations simulées).
2. Interface :

   ```bash
   SENTINEL_API_URL=http://127.0.0.1:8090 DEV_GROUPS=portail,superadmin npm run dev
   ```

`DEV_GROUPS` remplace l'en-tête des groupes du SSO (`X-Auth-Request-Groups`) : `src/proxy.ts` le pose sur chaque page et
relaie les appels `/api` du navigateur vers `SENTINEL_API_URL`. Il n'agit qu'en mode développement (`npm run dev`) :
une image construite par `next build` l'ignore.

## Langues

La console est en français par défaut ; le sélecteur FR/EN de la barre haute change la langue de toute la console
(pages, alertes, fenêtres, notifications, dates et nombres). Le choix est gardé dans le cookie `devzone-locale`
(un an) et survit au rechargement ; l'adresse ne change pas.

- Textes : `src/i18n/messages/fr.ts` est la référence, chaque autre langue a le même type (`Messages`) — une clé
  manquante ou en trop casse `npm run typecheck`.
- Composants client : `const { t, tp } = useI18n()` ; pages serveur : `translatorFor(params)` et `titleMetadata(clé)`.
- Aucun texte en dur : `src/i18n/no-hardcoded-text.test.ts` refuse tout texte affiché écrit hors des dictionnaires.
- Tests : les textes attendus viennent de `@/i18n/testing` (unitaires) et `e2e/support/i18n.ts` (bout en bout).
- Fonctionnement : `src/proxy.ts` sert chaque page sous un segment interne `/[locale]` (une coque statique par langue) ;
  une adresse préfixée (`/en/services`) enregistre la langue puis redirige vers l'adresse sans préfixe.

Ajouter une langue : copier `en.ts` en `<code>.ts` et le traduire, puis ajouter le code à `LOCALES` et `LOCALE_TAGS`
(`src/i18n/config.ts`), à `dictionaries` (`src/i18n/messages/index.ts`) et son nom à `languages` dans chaque dictionnaire.

## Licence

devzone est publié sous la [Business Source License 1.1](LICENSE). Vous pouvez l’utiliser librement, y compris en
production et en entreprise ; vous ne pouvez pas le vendre ni le proposer à des tiers comme service. Chaque version passe
sous licence Apache 2.0 quatre ans après sa publication.
