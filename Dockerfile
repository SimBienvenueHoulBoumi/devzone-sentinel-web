# Construction de l'application Next.js (sortie standalone), une seule fois, sur le processeur de la machine qui
# construit : le résultat est du JavaScript, copié tel quel dans chaque image.
# Pourquoi : npm sous émulateur (QEMU) est lent et peut planter puis rester bloqué (v0.32.0 et v0.34.0).
FROM --platform=$BUILDPLATFORM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app

# Dépendances reproductibles (verrouillage).
COPY package.json package-lock.json ./
RUN npm ci

# Code source puis build.
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
# Du code natif ne marcherait que sur le processeur de construction : le refuser ici plutôt qu'au démarrage.
RUN native=$(find .next/standalone -name '*.node' -o -name '*.so' -o -name '*.so.*'); \
    if [ -n "$native" ]; then echo "native code in the build: $native" >&2; exit 1; fi

# Exécution minimale sur image distroless, sans root.
FROM gcr.io/distroless/nodejs24-debian12:nonroot@sha256:14d42e2511532589a7c7e01a753667a74fcc96266e137e8125006b87b0c32d0a AS run
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Docker fixe HOSTNAME à l'identifiant du conteneur : le serveur standalone écouterait sur ce seul nom
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Copie uniquement des artefacts nécessaires au serveur standalone.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

# Utilisateur nonroot de distroless, en numérique (65532) : résolvable sans /etc/passwd de l hôte
USER 65532:65532
EXPOSE 3000
CMD ["server.js"]
