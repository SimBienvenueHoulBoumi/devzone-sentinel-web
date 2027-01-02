// Agent minimal des tests de contrat : il enregistre le cluster lab-1 auprès de la sentinelle réelle, puis tient la
// liaison WebSocket avec des messages de vie, en suivant le protocole de docs/api.md (devzone-sentinel).
// Pourquoi pas l'agent réel : il ne tourne que dans un cluster ; seul l'état « cluster connecté » est utile ici.
// Prêt quand GET http://127.0.0.1:<AGENT_READY_PORT>/ répond 200 (attendu par Playwright).
import { createServer } from "node:http";
import catalog from "../mock-api/catalog.json" with { type: "json" };

const SENTINEL = `http://127.0.0.1:${process.env.SENTINEL_PORT ?? 4020}`;
const READY_PORT = Number(process.env.AGENT_READY_PORT ?? 4021);
const HEARTBEAT_MS = 10_000;
const SUPERADMIN = { "X-Auth-Request-Groups": "superadmin" };

const nodes = [{ name: "lab-node", ready: true }];
const heartbeat = {
  type: "heartbeat",
  kubeVersion: "v1.33.0",
  agentVersion: "v0.30.0",
  nodes,
  profile: {
    distribution: "kwok",
    architectures: ["arm64"],
    allocatable: { cpuMillicores: 4000, memoryBytes: 8589934592 },
    storageClasses: [],
    ingressClasses: [],
    tools: { argocd: true, certManager: true, traefik: true },
  },
  // Le catalogue vient de l'agent : la sentinelle le contrôle puis le transmet, adresses de connexion comprises.
  base: {
    allowed: true,
    phase: "done",
    catalog,
    modules: [
      {
        name: "harbor",
        sync: "Synced",
        health: "Healthy",
        url: "https://harbor.example.org/",
      },
    ],
  },
};

async function post<T>(path: string, body: unknown, headers = {}): Promise<T> {
  const res = await fetch(`${SENTINEL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

const { token } = await post<{ token: string }>(
  "/api/clusters/registrations",
  { name: "lab-1", environment: "dev" },
  SUPERADMIN,
);
const { agentToken } = await post<{ agentToken: string }>(
  "/api/agents/register",
  {
    token,
    kubeVersion: heartbeat.kubeVersion,
    agentVersion: heartbeat.agentVersion,
    nodes,
  },
);

// Le WebSocket de Node (undici) accepte des en-têtes : l'agent s'authentifie par Authorization, comme l'agent réel.
const WebSocketWithHeaders = WebSocket as unknown as new (
  url: string,
  options: { headers: Record<string, string> },
) => WebSocket;
const ws = new WebSocketWithHeaders(
  `${SENTINEL.replace("http", "ws")}/api/agents/connect`,
  { headers: { Authorization: `Bearer ${agentToken}` } },
);
// Inventaire fixe renvoyé à une demande d'audit : un conteneur root sans limites et un Ingress sans TLS, pour que
// le rapport calculé par la sentinelle porte des constats. La signature n'est pas vérifiée : agent de test.
const inventory = {
  namespaces: ["shop"],
  deployments: [
    { namespace: "shop", name: "api", replicas: 1, readyReplicas: 1 },
  ],
  pods: [
    {
      namespace: "shop",
      name: "api-1",
      phase: "Running",
      securityContext: {},
      containers: [
        {
          name: "api",
          image: "registry.example/api:1.0.0",
          securityContext: {},
          resources: { limits: { cpu: "", memory: "" } },
        },
      ],
    },
  ],
  ingresses: [{ namespace: "shop", name: "api" }],
};
ws.addEventListener("message", (event) => {
  const message = JSON.parse(String(event.data)) as {
    type?: string;
    action?: string;
    nonce?: string;
  };
  if (message.type === "instruction" && message.action === "inventory") {
    ws.send(
      JSON.stringify({ type: "inventory", nonce: message.nonce, inventory }),
    );
  }
});
ws.addEventListener("close", (event) => {
  console.error(`contract agent: link closed (${event.code} ${event.reason})`);
  process.exit(1);
});
await new Promise<void>((resolve, reject) => {
  ws.addEventListener("open", () => resolve());
  ws.addEventListener("error", () => reject(new Error("link refused")));
});
ws.send(JSON.stringify(heartbeat));
setInterval(() => ws.send(JSON.stringify(heartbeat)), HEARTBEAT_MS);

createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("connected\n");
}).listen(READY_PORT, "127.0.0.1", () => {
  console.log(`contract agent connected, ready on ${READY_PORT}`);
});
