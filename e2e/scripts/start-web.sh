#!/usr/bin/env bash
# Lance l'interface comme l'image Docker : build de production, serveur standalone avec ses fichiers statiques.
# E2E_SKIP_BUILD=1 réutilise le build existant (relances locales) ; API_PORT vise la sentinelle réelle (contrat).
set -euo pipefail
cd "$(dirname "$0")/../.."
if [ "${E2E_SKIP_BUILD:-}" != 1 ]; then
  npm run build
fi
rm -rf .next/standalone/.next/static .next/standalone/public
cp -R .next/static .next/standalone/.next/static
cp -R public .next/standalone/public
PORT="${WEB_PORT:-3200}" HOSTNAME=127.0.0.1 SENTINEL_API_URL="http://127.0.0.1:${API_PORT:-${MOCK_API_PORT:-4010}}" \
  exec node .next/standalone/server.js
