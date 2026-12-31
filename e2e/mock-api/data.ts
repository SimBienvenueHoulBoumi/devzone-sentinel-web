// Données fixes du faux serveur sentinel : dates relatives à l'instant de la requête, pour des libellés stables
// (« il y a 5 min ») quel que soit le moment du test.

import catalog from "./catalog.json" with { type: "json" };

export const NOW = () => Date.now();
const ago = (minutes: number) =>
  new Date(NOW() - minutes * 60_000).toISOString();

export function apps() {
  const healthy = Array.from({ length: 12 }, (_, i) => ({
    namespace: i < 6 ? "checkout" : "payment",
    name: `service-${String(i + 1).padStart(2, "0")}`,
    part: "application",
    kind: "Deployment",
    healthy: true,
    reason: "",
    since: ago(120 + i),
    repairsLastHour: 0,
  }));
  return [
    {
      namespace: "checkout",
      name: "cart",
      part: "application",
      kind: "Deployment",
      healthy: false,
      reason: "CrashLoopBackOff",
      since: ago(25),
      repairsLastHour: 2,
    },
    {
      namespace: "argocd",
      name: "argocd-application-controller",
      part: "platform",
      kind: "StatefulSet",
      healthy: true,
      reason: "",
      since: ago(300),
      repairsLastHour: 0,
    },
    ...healthy,
  ];
}

export const links = [
  {
    name: "Argo CD",
    description: "GitOps deployments",
    group: "Plateforme",
    url: "https://argocd.devzone.internal",
  },
  {
    name: "Harbor",
    description: "Image registry",
    group: "Plateforme",
    url: "https://harbor.devzone.internal",
  },
  {
    name: "Nexus",
    description: "Artifact repository",
    group: "Outils",
    url: "https://nexus.devzone.internal",
  },
];

export function history() {
  return [
    {
      time: ago(20),
      namespace: "checkout",
      name: "cart",
      kind: "Deployment",
      action: "Restart",
      reason: "CrashLoopBackOff",
      result: "ok",
      dryRun: false,
    },
    {
      time: ago(90),
      namespace: "payment",
      name: "service-08",
      kind: "Deployment",
      action: "Restart",
      reason: "NotReady",
      result: "ok",
      dryRun: true,
    },
  ];
}

export function events() {
  return [
    {
      id: "e3",
      time: ago(25),
      source: "watch",
      kind: "app_unhealthy",
      severity: "critical",
      subject: "checkout/cart",
      message: "Deployment failing: CrashLoopBackOff",
    },
    {
      id: "e2",
      time: ago(60),
      source: "saturation",
      kind: "saturation_start",
      severity: "warning",
      subject: "docker-desktop",
      message: "cpu > 90% (node-1)",
    },
    {
      id: "e1",
      time: ago(55),
      source: "saturation",
      kind: "saturation_end",
      severity: "info",
      subject: "docker-desktop",
      message: "cpu < 90% (node-1)",
    },
  ];
}

// Séries régulières sur la fenêtre demandée : une par nœud, ou par namespace, ou une pour l'application.
export function metrics(
  metric: string,
  scope: string,
  name: string | null,
  range: string,
) {
  const minutes = range === "24h" ? 1440 : range === "6h" ? 360 : 60;
  const step = Math.max(1, Math.floor(minutes / 30));
  // Unités de l'API : pourcentage de l'allouable pour un nœud, millicœurs ou octets sinon.
  const unit =
    scope === "node" ? "percent" : metric === "cpu" ? "millicores" : "bytes";
  const base =
    scope === "node"
      ? metric === "memory"
        ? 55
        : 40
      : metric === "memory"
        ? 512 * 1024 * 1024
        : metric === "memory_request"
          ? 384 * 1024 * 1024
          : metric === "memory_recommended"
            ? 448 * 1024 * 1024
            : 250;
  // Étiquettes au format de l'API (docs/api.md de devzone-sentinel) : { scope, name }.
  const names =
    scope === "node"
      ? ["docker-desktop"]
      : scope === "namespace"
        ? ["checkout", "payment"]
        : [name ?? "checkout/cart"];
  const labelsFor = names.map((n) => ({ scope, name: n }));
  const end = Math.floor(NOW() / 1000);
  const series = labelsFor.map((labels, k) => ({
    labels,
    points: Array.from({ length: 31 }, (_, i): [number, number] => [
      end - (30 - i) * step * 60,
      Math.round(base * (1 + 0.1 * Math.sin(i / 3 + k))),
    ]),
  }));
  return { metric, unit, series };
}

export function clusters() {
  return [
    {
      id: "c1",
      name: "lab-1",
      environment: "dev",
      status: "connected",
      lastSeen: ago(1),
      kubeVersion: "v1.34.1",
      nodes: [{ name: "docker-desktop", ready: true }],
      profile: {
        distribution: "docker-desktop",
        architectures: ["arm64"],
        allocatable: { cpuMillicores: 8000, memoryBytes: 3.5 * GIB },
        storageClasses: [
          {
            name: "hostpath",
            provisioner: "docker.io/hostpath",
            default: true,
          },
        ],
        ingressClasses: [],
        tools: { argocd: false, certManager: false, traefik: false },
      },
    },
  ];
}

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

// Catalogue du socle, tel que la plateforme le renvoie (devzone-agent, internal/bootstrap/catalog.yaml).
export function bootstrapCatalog() {
  return { catalog, argocdMemoryBytes: GIB };
}

export function audit(clusterId: string) {
  return {
    clusterId,
    generatedAt: ago(10),
    checks: [
      { id: "image-without-tag", ok: true, findings: [] },
      {
        id: "container-root",
        ok: false,
        findings: [
          {
            namespace: "checkout",
            kind: "Deployment",
            name: "cart",
            container: "app",
            message: "The container runs as root",
          },
        ],
      },
      { id: "missing-resource-limits", ok: true, findings: [] },
      { id: "ingress-without-tls", ok: true, findings: [] },
    ],
  };
}

// Membres de la plateforme (GET /api/members) : m1 est l'utilisateur connecté des tests (superadmin).
export const SELF_MEMBER_ID = "m1";

export function memberRoles() {
  return [
    {
      key: "argocd-read",
      displayName: "Argo CD read-only",
      service: "argocd",
      serviceTitle: { fr: "Argo CD", en: "Argo CD" },
      level: "read",
    },
    {
      key: "grafana-user",
      displayName: "Grafana",
      service: "monitoring",
      serviceTitle: catalog.find(({ name }) => name === "monitoring")?.title,
      level: "use",
      installed: false,
    },
    {
      key: "nexus",
      displayName: "Nexus",
      service: "nexus",
      serviceTitle: { fr: "Nexus", en: "Nexus" },
      installed: true,
      level: "administer",
    },
    {
      key: "nexus-read",
      displayName: "Nexus (read only)",
      service: "nexus",
      serviceTitle: { fr: "Nexus", en: "Nexus" },
      installed: true,
      level: "read",
    },
    {
      key: "portal",
      displayName: "Service portal",
      service: "console",
      serviceTitle: { fr: "Console", en: "Console" },
      level: "use",
    },
    {
      key: "superadmin",
      displayName: "Platform superadmin",
      service: "console",
      serviceTitle: { fr: "Console", en: "Console" },
      level: "administer",
    },
  ];
}

export function members() {
  return [
    {
      id: "m2",
      userName: "ada@devzone.internal",
      email: "ada@devzone.internal",
      displayName: "Ada Lovelace",
      roles: ["portal"],
      state: "active",
    },
    {
      id: "m3",
      userName: "bob@devzone.internal",
      email: "bob@devzone.internal",
      displayName: "Bob Martin",
      roles: ["portal"],
      state: "invited",
    },
    {
      id: SELF_MEMBER_ID,
      userName: "admin",
      email: "admin@devzone.internal",
      displayName: "Platform Admin",
      roles: ["nexus", "nexus-read", "portal", "superadmin"],
      state: "active",
      self: true,
    },
  ];
}
