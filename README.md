# devzone-sentinel-web

Interface web de la plateforme **devzone** : le **portail** des services (pour tous) et la **supervision** des
applications (réservée au superadmin). Application **Next.js** (TypeScript, Tailwind) avec sa propre image ; les données
viennent de l'API JSON de la plateforme (`SENTINEL_API_URL`).

| Page            | Qui               | Contenu                                                         |
| --------------- | ----------------- | --------------------------------------------------------------- |
| `/`             | rôle `portail`    | état global, raccourcis vers les services, alertes et anomalies |
| `/services`     | rôle `portail`    | liens vers les services, groupés                                |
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

| Dossier                   | Rôle                                                                                                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/specs/`              | un fichier par fonctionnalité : droits, écran sans cluster, accueil, services, applications, ressources, activité, configuration, navigation, pannes de l'API, kit, mobile |
| `e2e/support/fixtures.ts` | rôle de l'utilisateur, pilotage du faux serveur, garde des erreurs du navigateur                                                                                           |
| `e2e/mock-api/`           | faux serveur sentinel : mêmes routes, formats et rôles que l'API (`/__mock/*` pour les tests)                                                                              |
| `e2e/edge/server.ts`      | relais d'entrée : `/api` vers le faux serveur, le reste vers la console, groupes posés depuis un cookie                                                                    |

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
