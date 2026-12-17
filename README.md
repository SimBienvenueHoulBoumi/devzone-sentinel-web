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
