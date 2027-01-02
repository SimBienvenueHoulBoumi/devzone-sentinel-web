import type { BaseModule, ServiceConnection } from "@/models";

// D'où part la connexion : une application du cluster, ou un programme sur la machine de l'utilisateur.
export type ConnectionOrigin = "cluster" | "machine";

// Adresse et port à donner selon l'origine.
export function connectionAddress(
  { host, port, localPort }: ServiceConnection,
  origin: ConnectionOrigin,
): { host: string; port: number } {
  return origin === "cluster"
    ? { host, port }
    : { host: "localhost", port: localPort };
}

// Variables d'environnement prêtes à coller ; password tient la place du mot de passe, que la console ne connaît pas.
export function connectionEnv(
  connection: ServiceConnection,
  origin: ConnectionOrigin,
  password: string,
): { name: string; value: string }[] {
  const { host, port } = connectionAddress(connection, origin);
  return connection.env.map(({ name, value }) => ({
    name,
    value: value
      .replaceAll("{host}", host)
      .replaceAll("{port}", String(port))
      .replaceAll("{password}", password),
  }));
}

// Commande qui lit le mot de passe ; elle s'exécute chez l'utilisateur, avec ses droits sur le cluster.
export function passwordCommand(
  { secret = "" }: BaseModule,
  { passwordKey }: ServiceConnection,
): string {
  const [namespace, name] = secret.split("/");
  return `kubectl -n ${namespace} get secret ${name} -o jsonpath='{.data.${passwordKey}}' | base64 -d`;
}

// Commande qui amène le service sur la machine ; elle reste ouverte le temps de s'en servir.
export function forwardCommand(
  { namespace }: BaseModule,
  { service, localPort }: ServiceConnection,
): string {
  return `kubectl -n ${namespace} port-forward svc/${service} ${localPort}:${localPort}`;
}

// Nom du Secret copié à côté de l'application.
const copiedSecret = ({ name }: BaseModule) => `${name}-access`;

// Commande qui copie le mot de passe dans le namespace de l'application.
// Pourquoi une copie : Kubernetes ne laisse pas lire un Secret d'un autre namespace.
export function shareCommand(
  module: BaseModule,
  connection: ServiceConnection,
  namespace: string,
): string {
  return `kubectl -n ${namespace} create secret generic ${copiedSecret(module)} --from-literal=password="$(${passwordCommand(module, connection)})"`;
}

// Extrait de Deployment : Kubernetes y remplace $(SERVICE_PASSWORD), le mot de passe n'est donc écrit nulle part.
export function deploymentEnv(
  module: BaseModule,
  connection: ServiceConnection,
): string {
  const lines = connectionEnv(
    connection,
    "cluster",
    "$(SERVICE_PASSWORD)",
  ).flatMap(({ name, value }) => [
    `  - name: ${name}`,
    `    value: "${value}"`,
  ]);
  return [
    "env:",
    "  - name: SERVICE_PASSWORD",
    "    valueFrom:",
    "      secretKeyRef:",
    `        name: ${copiedSecret(module)}`,
    "        key: password",
    ...lines,
  ].join("\n");
}
