#!/usr/bin/env bash
# Démarre la sentinelle réelle des tests de contrat : cluster kwok (API Kubernetes réelle, sans Docker) chargé des
# données fixes, puis la sentinelle à la version épinglée, en mode production (registre et namespace).
# Hors cluster, la sentinelle passe d'elle-même en DRY_RUN : aucune réparation n'est appliquée.
# CONTRACT_ETCD_PORT et CONTRACT_ETCD_PEER_PORT changent les ports d'etcd s'ils sont pris.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck source=versions.env
source ./versions.env
ROOT="$(cd ../.. && pwd)"
CACHE="$ROOT/.cache/contract"
export KWOK_WORKDIR="$CACHE/kwok"
KUBECONFIG_FILE="$CACHE/kubeconfig"
CLUSTER=devzone-web-contract
mkdir -p "$CACHE/bin" "$CACHE/metrics"

# Outils aux versions épinglées, compilés depuis leurs modules publics (rien d'autre n'est téléchargé à la main).
if [ ! -x "$CACHE/bin/kwokctl-$KWOK_VERSION" ]; then
  GOBIN="$CACHE/bin" go install "sigs.k8s.io/kwok/cmd/kwokctl@$KWOK_VERSION"
  mv "$CACHE/bin/kwokctl" "$CACHE/bin/kwokctl-$KWOK_VERSION"
fi
if [ ! -x "$CACHE/bin/sentinel-$SENTINEL_VERSION" ]; then
  GOBIN="$CACHE/bin" GOFLAGS=-mod=mod go install "github.com/SimBienvenueHoulBoumi/devzone-sentinel/cmd/sentinel@$SENTINEL_VERSION"
  mv "$CACHE/bin/sentinel" "$CACHE/bin/sentinel-$SENTINEL_VERSION"
fi
KWOKCTL="$CACHE/bin/kwokctl-$KWOK_VERSION"

# Cluster neuf à chaque lancement : les données de départ sont toujours les mêmes. Il disparaît à l'arrêt du
# script (fin de la suite : Playwright envoie SIGTERM), sans quoi etcd et l'apiserver resteraient lancés.
SENTINEL_PID=""
cleanup() {
  [ -n "$SENTINEL_PID" ] && kill "$SENTINEL_PID" 2>/dev/null || true
  "$KWOKCTL" delete cluster --name "$CLUSTER" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 143' TERM INT
"$KWOKCTL" delete cluster --name "$CLUSTER" >/dev/null 2>&1 || true
# Chaque composant n'écoute que sur 127.0.0.1 (kwokctl écoute sur 0.0.0.0 par défaut) ; ports etcd fixes, car ses
# adresses d'écoute sont données en entier.
LOCAL=127.0.0.1
ETCD_PORT="${CONTRACT_ETCD_PORT:-32790}"
ETCD_PEER_PORT="${CONTRACT_ETCD_PEER_PORT:-32791}"
"$KWOKCTL" create cluster --name "$CLUSTER" --runtime binary --kubeconfig "$KUBECONFIG_FILE" --wait 2m \
  --etcd-port "$ETCD_PORT" \
  --extra-args "etcd=listen-client-urls=http://$LOCAL:$ETCD_PORT" \
  --extra-args "etcd=advertise-client-urls=http://$LOCAL:$ETCD_PORT" \
  --extra-args "etcd=listen-peer-urls=http://$LOCAL:$ETCD_PEER_PORT" \
  --extra-args "etcd=initial-advertise-peer-urls=http://$LOCAL:$ETCD_PEER_PORT" \
  --extra-args "etcd=initial-cluster=node0=http://$LOCAL:$ETCD_PEER_PORT" \
  --extra-args "kube-apiserver=bind-address=$LOCAL" \
  --extra-args "kube-controller-manager=bind-address=$LOCAL" \
  --extra-args "kube-scheduler=bind-address=$LOCAL" \
  --extra-args "kwok-controller=server-address=$LOCAL:0"
export KUBECONFIG="$KUBECONFIG_FILE"
kubectl apply -f fixtures.yaml >/dev/null
# Le pod n'existe qu'une fois le contrôleur du Deployment passé : attente bornée, puis état prêt donné par kwok.
CART=""
for _ in $(seq 1 60); do
  CART="$(kubectl -n checkout get pod -l app=cart -o name)"
  [ -n "$CART" ] && break
  sleep 1
done
[ -n "$CART" ] || { echo "contract: pod checkout/cart not created" >&2; exit 1; }
kubectl -n checkout wait --for=condition=Ready "$CART" --timeout=60s >/dev/null
kubectl -n checkout patch "$CART" --subresource=status --type=merge -p '{"status":{"conditions":[{"type":"Ready","status":"False"},{"type":"ContainersReady","status":"False"}],"containerStatuses":[{"name":"cart","image":"registry.example/cart:1.0.0","imageID":"","ready":false,"restartCount":7,"started":false,"state":{"waiting":{"reason":"CrashLoopBackOff","message":"back-off restarting failed container"}},"lastState":{"terminated":{"exitCode":1,"reason":"Error"}}}]}}' >/dev/null

rm -rf "$CACHE/metrics" && mkdir -p "$CACHE/metrics"
export LISTEN_ADDR="127.0.0.1:${SENTINEL_PORT:-4020}"
export METRICS_DIR="$CACHE/metrics"
export POD_NAMESPACE=devzone-sentinel
export CLUSTERS_CONFIGMAP=sentinel-clusters
export NOT_READY_AFTER=1s
# Adresse de la plateforme, requise pour créer un enregistrement de cluster (agent des tests).
export PLATFORM_URL=https://devzone.example
# Clé de signature des instructions jetable, tirée à chaque lancement : les routes d'audit et de bootstrap
# n'existent qu'avec une clé, comme en production.
umask 077
node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))' > "$CACHE/signing-key"
export AGENT_SIGNING_KEY_FILE="$CACHE/signing-key"
"$CACHE/bin/sentinel-$SENTINEL_VERSION" &
SENTINEL_PID=$!
wait "$SENTINEL_PID"
