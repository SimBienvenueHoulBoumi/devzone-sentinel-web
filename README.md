# devzone-sentinel-web

Interface web de **devzone-sentinel** : le **portail** des services de la plateforme devzone (pour tous) et la
**supervision** des applications du cluster (réservée au superadmin). Application **Next.js** (TypeScript, Tailwind) à
part entière, avec sa propre image et son propre déploiement ; les données viennent de l'API JSON de
[devzone-sentinel](https://github.com/SimBienvenueHoulBoumi/devzone-sentinel) (`docs/api.md` de ce dépôt-là).

| Page           | Qui               | Contenu                                                      |
| -------------- | ----------------- | ------------------------------------------------------------ |
| `/`            | rôle `portail`    | liens vers les services, groupés                             |
| `/supervision` | rôle `superadmin` | état des applications, réparations et historique, rafraîchis |

Conception : [docs/conception.md](docs/conception.md). Le code est écrit par délégation à opencode
(`repowarden agents delegate <n>`) et relu avant chaque PR.

## Développement

```bash
npm ci
npm run dev          # http://localhost:3000 (SENTINEL_API_URL vers une API sentinel)
npm run lint && npm run typecheck && npm run test && npm run build
npm run format       # formater le code (Prettier + ordre des classes Tailwind)
```

Scripts disponibles : `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `format`, `format:check`.
