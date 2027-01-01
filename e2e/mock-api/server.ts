// Faux serveur de l'API sentinel pour les tests de bout en bout : mêmes routes, mêmes formats et mêmes règles de
// rôles que l'API réelle (docs/api.md de devzone-sentinel), avec des données fixes (data.ts).
// Routes de contrôle /__mock/* : scénario du test (cluster connecté ou non, routes en panne), appels reçus,
// événement poussé dans le flux en direct.
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import * as data from "./data.ts";

const PORT = Number(process.env.MOCK_API_PORT ?? 4010);
const GROUPS_HEADER = "x-auth-request-groups";

interface Scenario {
  clusterConnected: boolean;
  // Chemins (sans requête) qui répondent 500 : panne simulée.
  failing: string[];
}

interface Call {
  method: string;
  path: string;
  groups: string[];
  body: unknown;
}

const initial = (): Scenario => ({ clusterConnected: true, failing: [] });
let scenario = initial();
let calls: Call[] = [];
let retentionDays = 7;
// Clusters enregistrés pendant le test, avec l'étape atteinte par leur agent (/__mock/connect), comme l'API réelle :
// absent de la liste tant que le jeton n'est pas utilisé, « pending » après l'échange, puis connecté, puis inventaire.
type AgentStage = "registered" | "tokenUsed" | "connected" | "inventory";
interface Registered {
  name: string;
  environment: string;
  stage: AgentStage;
}
let registered: Registered[] = [];
// État du socle de lab-1 rapporté par son agent (/__mock/base) et dernière demande de bootstrap.
interface BaseState {
  allowed: boolean;
  phase?: string;
  error?: string;
  domain?: string;
  memory?: { automatic: boolean; limit: number; used?: number; total?: number };
  modules: {
    name: string;
    sync?: string;
    health?: string;
    message?: string;
    url?: string;
    asleep?: boolean;
    wakesOnVisit?: boolean;
    canSleep?: boolean;
    memory?: number;
    idleSince?: string;
    idleAfter?: number;
    automatic?: boolean;
    economy?: boolean;
    canEconomize?: boolean;
    version?: string;
    available?: string;
    choices?: string[];
    security?: boolean;
    previous?: string;
    update?: Record<string, unknown>;
  }[];
}
let base: BaseState = { allowed: false, modules: [] };
let bootstrapRequest: Record<string, unknown> | null = null;
let removalRequest: Record<string, unknown> | null = null;
let standbyRequest: Record<string, unknown> | null = null;
let settingsRequest: Record<string, unknown> | null = null;
let versionRequest: Record<string, unknown> | null = null;
// Membres de la plateforme, modifiés par les écritures de la page Membres.
let memberList = data.members();
// Versions (GET/POST /api/updates) : en service, et disponibles une fois déposées par le test (/__mock/release).
const RUNNING = { agent: "v0.30.0", sentinel: "v0.26.0", web: "v0.31.0" };
let running = { ...RUNNING };
let release: Partial<typeof RUNNING> = {};

// Vrai si a est une version vX.Y.Z plus récente que b, comme la sentinelle.
function newer(a: string | undefined, b: string): boolean {
  const parse = (v: string | undefined) =>
    /^v\d+\.\d+\.\d+$/.test(v ?? "")
      ? (v as string).slice(1).split(".").map(Number)
      : null;
  const va = parse(a);
  const vb = parse(b);
  if (!va || !vb) return false;
  for (let i = 0; i < 3; i++) {
    if (va[i] !== vb[i]) return (va[i] ?? 0) > (vb[i] ?? 0);
  }
  return false;
}

function updatesStatus() {
  const part = (key: keyof typeof RUNNING) => ({
    current: running[key],
    available: release[key] ?? "",
    update: newer(release[key], running[key]),
  });
  const agent = part("agent");
  const agents = [
    { clusterId: "c1", cluster: "lab-1", connected: true, ...agent },
  ];
  const consolePart = part("sentinel");
  const web = part("web");
  return {
    console: consolePart,
    web,
    agents,
    available: consolePart.update || web.update || agent.update,
  };
}

// Socle tel que la plateforme le renvoie : avec le catalogue de l'agent.
function reportedBase() {
  return { ...base, catalog: data.bootstrapCatalog().catalog };
}

function clusterList() {
  const known = scenario.clusterConnected
    ? data.clusters().map((c) => ({
        ...c,
        agentVersion: running.agent,
        base: reportedBase(),
      }))
    : [];
  return [
    ...known,
    ...registered
      .filter((r) => r.stage !== "registered")
      .map((r, i) => {
        const seen = r.stage === "connected" || r.stage === "inventory";
        const inventory = r.stage === "inventory";
        return {
          id: `r${i + 1}`,
          name: r.name,
          environment: r.environment,
          status: seen ? "connected" : "pending",
          lastSeen: seen ? new Date().toISOString() : null,
          kubeVersion: inventory ? "v1.34.1" : "",
          agentVersion: inventory ? running.agent : "",
          nodes: inventory ? [{ name: `${r.name}-node`, ready: true }] : [],
          // Premier inventaire reçu : profil détecté et socle rapporté, comme lab-1 (parcours complet).
          ...(inventory
            ? { profile: data.clusters()[0].profile, base: reportedBase() }
            : {}),
        };
      }),
  ];
}
// Réparations (GET /api/repairs) : mode, incidents déposés par le test (/__mock/repairs), actions acceptées.
interface Problem {
  id: string;
  action?: string;
  attempt?: Record<string, unknown>;
}
const noRepairs = () => ({
  mode: "dry-run",
  agentConnected: true,
  generalFailure: null as Record<string, unknown> | null,
  problems: [] as Problem[],
});
let repairs = noRepairs();
let extraHistory: Record<string, unknown>[] = [];
const streams = new Set<ServerResponse>();

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

function groupsOf(req: IncomingMessage): string[] {
  const raw = req.headers[GROUPS_HEADER];
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  return value
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);
}

// Contrôle du scénario par les tests : jamais exposé à l'interface.
async function control(
  req: IncomingMessage,
  res: ServerResponse,
  path: string,
) {
  if (path === "/__mock/reset") {
    scenario = initial();
    calls = [];
    retentionDays = 7;
    registered = [];
    base = { allowed: false, modules: [] };
    bootstrapRequest = null;
    removalRequest = null;
    standbyRequest = null;
    settingsRequest = null;
    versionRequest = null;
    memberList = data.members();
    running = { ...RUNNING };
    release = {};
    repairs = noRepairs();
    extraHistory = [];
    return send(res, 200, { ok: true });
  }
  if (path === "/__mock/scenario") {
    scenario = { ...scenario, ...((await readBody(req)) as Partial<Scenario>) };
    return send(res, 200, scenario);
  }
  if (path === "/__mock/release") {
    release = (await readBody(req)) as Partial<typeof RUNNING>;
    return send(res, 200, release);
  }
  if (path === "/__mock/repairs") {
    const { history, ...change } = (await readBody(req)) as Partial<
      typeof repairs
    > & { history?: Record<string, unknown>[] };
    repairs = { ...repairs, ...change };
    extraHistory = history ?? extraHistory;
    return send(res, 200, repairs);
  }
  if (path === "/__mock/calls") return send(res, 200, calls);
  if (path === "/__mock/streams") return send(res, 200, { open: streams.size });
  if (path === "/__mock/connect") {
    const { name, stage = "inventory" } = (await readBody(req)) as {
      name: string;
      stage?: AgentStage;
    };
    const cluster = registered.find((r) => r.name === name);
    if (!cluster) return send(res, 404, { error: "not_found" });
    cluster.stage = stage;
    return send(res, 200, cluster);
  }
  if (path === "/__mock/base") {
    base = { ...base, ...((await readBody(req)) as Partial<BaseState>) };
    return send(res, 200, base);
  }
  if (path === "/__mock/event") {
    const event = (await readBody(req)) as { id: string };
    for (const stream of streams)
      stream.write(`id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`);
    return send(res, 200, { delivered: streams.size });
  }
  return send(res, 404, { error: "not_found" });
}

function stream(req: IncomingMessage, res: ServerResponse) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",
  });
  res.write(": heartbeat\n\n");
  streams.add(res);
  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 5_000);
  req.on("close", () => {
    clearInterval(heartbeat);
    streams.delete(res);
  });
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname;
  const method = req.method ?? "GET";
  const groups = groupsOf(req);
  const body = method === "GET" ? undefined : await readBody(req);
  calls.push({ method, path, groups, body });

  const portal = groups.includes("portal") || groups.includes("superadmin");
  const supervise = groups.includes("superadmin");

  // /api/me répond toujours 200, même sans groupe (comme l'API réelle).
  if (path === "/api/me") {
    return send(res, 200, {
      groups,
      canPortal: groups.includes("portal"),
      canSupervise: supervise,
    });
  }
  if (scenario.failing.includes(path))
    return send(res, 500, { error: "internal" });

  const portalRoutes = ["/api/links", "/api/setup", "/api/clusters"];
  if (portalRoutes.includes(path) && method === "GET") {
    if (!portal) return send(res, 403, { error: "forbidden" });
    if (path === "/api/links") return send(res, 200, data.links);
    if (path === "/api/setup") {
      const connected = clusterList().some(
        (cluster) => cluster.status === "connected",
      );
      // lab-1 (scénario par défaut) est déjà configuré ; un cluster enregistré l'est quand son socle est installé.
      const ready =
        scenario.clusterConnected ||
        clusterList().some(
          (cluster) =>
            cluster.status === "connected" &&
            "base" in cluster &&
            cluster.base !== undefined &&
            (cluster.base.phase === "done" ||
              cluster.base.phase === undefined) &&
            cluster.base.modules.length > 0 &&
            cluster.base.modules.every(
              (m) =>
                m.health === "Healthy" &&
                (m.sync === "Synced" || m.sync === "External"),
            ),
        );
      return send(res, 200, { clusterConnected: connected, baseReady: ready });
    }
    // Comme la vraie console : pour un superadmin, le cluster courant d'abord, sans id ni état.
    const current = supervise
      ? [{ name: "console", version: "v1.33.1", connected: true, nodes: [] }]
      : [];
    return send(res, 200, [...current, ...clusterList()]);
  }

  if (!supervise) return send(res, 403, { error: "forbidden" });
  if (path === "/api/apps") return send(res, 200, data.apps());
  if (path === "/api/history") {
    return send(res, 200, [...extraHistory, ...data.history()]);
  }
  if (path === "/api/repairs") return send(res, 200, repairs);
  const applied = path.match(/^\/api\/repairs\/([^/]+)\/apply$/);
  if (applied && method === "POST") {
    const problem = repairs.problems.find((p) => p.id === applied[1]);
    if (repairs.mode === "off") return send(res, 409, { error: "repairs_off" });
    if (!problem) return send(res, 409, { error: "expired" });
    if (problem.attempt) return send(res, 409, { error: "already_applied" });
    problem.attempt = {
      action: problem.action,
      author: "e2e",
      at: new Date().toISOString(),
      state: "running",
    };
    return send(res, 202, { id: problem.id });
  }
  if (path === "/api/events/stream") return stream(req, res);
  if (path === "/api/events") return send(res, 200, data.events());
  if (path === "/api/metrics") {
    const q = url.searchParams;
    return send(
      res,
      200,
      data.metrics(
        q.get("metric") ?? "cpu",
        q.get("scope") ?? "node",
        q.get("name"),
        q.get("range") ?? "1h",
      ),
    );
  }
  if (path === "/api/updates") {
    const status = updatesStatus();
    if (method === "POST") {
      if (!status.available) return send(res, 409, { error: "no_update" });
      // Mise à jour simulée : tout passe aussitôt à la version disponible.
      running = {
        agent: status.agents[0]?.update
          ? (release.agent ?? running.agent)
          : running.agent,
        sentinel: status.console.update
          ? (release.sentinel ?? running.sentinel)
          : running.sentinel,
        web: status.web.update ? (release.web ?? running.web) : running.web,
      };
      return send(res, 202, {
        agents: status.agents.filter((a) => a.update).length,
        web: status.web.update,
        console: status.console.update,
      });
    }
    return send(res, 200, status);
  }
  if (path === "/api/settings") {
    if (method === "PUT") {
      const mode = (body as { repair?: { mode?: string } } | null)?.repair
        ?.mode;
      const days = (body as { activity?: { retentionDays?: unknown } } | null)
        ?.activity?.retentionDays;
      if (mode !== undefined) {
        if (!["off", "dry-run", "active"].includes(mode))
          return send(res, 422, {
            error: "validation",
            fields: [{ field: "repair.mode", message: "invalid" }],
          });
        repairs.mode = mode;
      } else if (
        typeof days !== "number" ||
        !Number.isInteger(days) ||
        days < 0 ||
        days > 3650
      ) {
        return send(res, 400, { error: "bad_request" });
      } else {
        retentionDays = days;
      }
    }
    // Même forme que la sentinelle (vérifiée par les tests de contrat) ; la console ne lit que activity.
    return send(res, 200, {
      gitops: { url: "", branch: "main", project: "" },
      registry: { url: "https://harbor.devzone.internal", project: "" },
      repair: { mode: repairs.mode },
      activity: { retentionDays },
      secrets: { gitlabToken: { present: false, expiresAt: null } },
    });
  }
  if (path === "/api/clusters/registrations" && method === "POST") {
    const request = body as {
      name: string;
      environment: string;
      configRepo?: {
        url: string;
        branch?: string;
        path?: string;
        appNamespaces?: string[];
        access?: string;
        credentialFile?: string;
        credsPrefix?: string;
      };
    };
    // Même forme que la commande de l'API : opt-in toujours présent, options du dépôt quand il est donné.
    const repo = request.configRepo;
    const repoFlags = repo
      ? ` --config-repo ${repo.url}` +
        (repo.branch ? ` --config-branch ${repo.branch}` : "") +
        (repo.path ? ` --config-path ${repo.path}` : "") +
        (repo.appNamespaces?.length
          ? ` --config-app-namespaces ${repo.appNamespaces.join(",")}`
          : "") +
        (repo.access === "token"
          ? ` --config-repo-token-file ${repo.credentialFile}`
          : repo.access === "ssh"
            ? ` --config-repo-ssh-key ${repo.credentialFile}`
            : "") +
        (repo.credsPrefix
          ? ` --config-repo-creds-prefix ${repo.credsPrefix}`
          : "")
      : "";
    registered.push({
      name: request.name,
      environment: request.environment,
      stage: "registered",
    });
    return send(res, 201, {
      registrationId: "f9a3768d0367175f9d5ff11c",
      token: "e2e-token",
      expiresAt: new Date(data.NOW() + 3_600_000).toISOString(),
      command: `devzonectl agent install --platform https://devzone.internal --token e2e-token --allow-bootstrap${repoFlags}`,
    });
  }
  const audit = path.match(/^\/api\/clusters\/([^/]+)\/audit$/);
  if (audit) {
    const id = decodeURIComponent(audit[1]);
    if (method === "POST") {
      return send(res, 202, {
        instructionId: "0123456789abcdef0123456789abcdef",
        expiresAt: new Date(data.NOW() + 60_000).toISOString(),
      });
    }
    return send(res, 200, data.audit(id));
  }
  // Changement de version : l'agent accepte, puis annonce ses étapes dans l'état du socle.
  const moduleVersion = path.match(
    /^\/api\/clusters\/([^/]+)\/bootstrap\/modules\/([^/]+)\/version$/,
  );
  if (moduleVersion && method === "PUT") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const { to } = body as { to?: string };
    if (
      to !== "new" &&
      to !== "previous" &&
      !/^\d+\.\d+\.\d+$/.test(to ?? "")
    ) {
      return send(res, 400, { error: "bad_request" });
    }
    const target = base.modules.find((m) => m.name === moduleVersion[2]);
    if (!target) return send(res, 409, { error: "module_not_installed" });
    const version =
      to === "new"
        ? target.available
        : to === "previous"
          ? target.previous
          : target.choices?.find((v) => v === to);
    if (!version) return send(res, 409, { error: "no_version" });
    versionRequest = {
      module: target.name,
      to,
      version,
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    target.update = {
      step: "stopping",
      back: to === "previous",
      from: target.version,
      to: version,
    };
    return send(res, 202, {
      instructionId: "v1",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  const moduleRemoval = path.match(
    /^\/api\/clusters\/([^/]+)\/bootstrap\/modules\/([^/]+)$/,
  );
  if (moduleRemoval && method === "DELETE") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const name = decodeURIComponent(moduleRemoval[2]);
    if (!data.bootstrapCatalog().catalog.some((m) => m.name === name)) {
      return send(res, 400, { error: "invalid_modules" });
    }
    if (!base.allowed) {
      return send(res, 409, { error: "bootstrap_not_allowed" });
    }
    if (!base.modules.some((m) => m.name === name)) {
      return send(res, 409, { error: "module_not_installed" });
    }
    const eraseData = url.searchParams.get("data") === "erase";
    // L'agent accepte aussitôt. Un module dont les données s'effacent reste visible, en cours de retrait ; sinon il
    // disparaît du socle.
    removalRequest = {
      module: name,
      eraseData,
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    base = {
      ...base,
      modules: eraseData
        ? base.modules.map((m) =>
            m.name === name ? { ...m, removing: true } : m,
          )
        : base.modules.filter((m) => m.name !== name),
    };
    return send(res, 202, {
      instructionId: "0123456789abcdef0123456789abcdef",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  const moduleSettings = path.match(
    /^\/api\/clusters\/([^/]+)\/bootstrap\/modules\/([^/]+)\/settings$/,
  );
  if (moduleSettings && method === "PUT") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const {
      idleAfter = 1800,
      economy = false,
      automatic,
    } = body as {
      idleAfter?: number;
      economy?: boolean;
      automatic?: boolean;
    };
    const target = base.modules.find((m) => m.name === moduleSettings[2]);
    if (!target) return send(res, 409, { error: "module_not_installed" });
    if (
      target.idleAfter === undefined ||
      (economy && target.canEconomize !== true) ||
      (automatic && !base.memory)
    ) {
      return send(res, 409, { error: "settings_unsupported" });
    }
    Object.assign(target, { idleAfter, economy, automatic });
    settingsRequest = {
      module: target.name,
      idleAfter,
      economy,
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    return send(res, 202, {
      instructionId: "s1",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  const clusterMemory = path.match(/^\/api\/clusters\/([^/]+)\/memory$/);
  if (clusterMemory && method === "PUT") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    if (!base.memory) return send(res, 409, { error: "settings_unsupported" });
    const policy = body as { automatic: boolean; limit: number };
    base = { ...base, memory: { ...base.memory, ...policy } };
    settingsRequest = {
      module: "",
      memory: policy,
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    return send(res, 202, {
      instructionId: "m1",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  const moduleStandby = path.match(
    /^\/api\/clusters\/([^/]+)\/bootstrap\/modules\/([^/]+)\/standby$/,
  );
  if (moduleStandby && method === "PUT") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const name = decodeURIComponent(moduleStandby[2]);
    const { asleep } = body as { asleep: boolean };
    if (!base.modules.some((m) => m.name === name && m.canSleep)) {
      return send(res, 409, { error: "standby_unsupported" });
    }
    standbyRequest = {
      module: name,
      asleep,
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    base = {
      ...base,
      modules: base.modules.map((m) =>
        m.name === name ? { ...m, asleep } : m,
      ),
    };
    return send(res, 202, {
      instructionId: "0123456789abcdef0123456789abcdef",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  // Membres : mêmes règles que l'API (rôles connus, au moins un, pas d'auto-verrouillage pour m1).
  if (path === "/api/members") {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    if (method === "GET") {
      return send(res, 200, { roles: data.memberRoles(), members: memberList });
    }
    const inv = (body ?? {}) as {
      email?: string;
      givenName?: string;
      familyName?: string;
      roles?: string[];
    };
    const known = data.memberRoles().map((role) => role.key);
    const fields = [
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inv.email ?? "") && "email",
      !inv.givenName && "givenName",
      !inv.familyName && "familyName",
      (!inv.roles?.length || inv.roles.some((r) => !known.includes(r))) &&
        "roles",
    ].filter((field): field is string => Boolean(field));
    if (fields.length > 0) {
      return send(res, 422, {
        error: "validation",
        fields: fields.map((field) => ({ field, message: "invalid" })),
      });
    }
    if (memberList.some((m) => m.email === inv.email)) {
      return send(res, 409, { error: "member_exists" });
    }
    const created = {
      id: `m${memberList.length + 10}`,
      userName: inv.email!,
      email: inv.email!,
      displayName: `${inv.givenName} ${inv.familyName}`,
      roles: [...inv.roles!].sort(),
      state: "invited",
    };
    memberList = [...memberList, created];
    return send(res, 201, created);
  }
  const memberItem = path.match(/^\/api\/members\/([^/]+)$/);
  if (memberItem) {
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const id = decodeURIComponent(memberItem[1]);
    const member = memberList.find((m) => m.id === id);
    if (!member) return send(res, 404, { error: "not_found" });
    const self = id === data.SELF_MEMBER_ID;
    if (method === "DELETE") {
      if (self) return send(res, 409, { error: "self_lockout" });
      memberList = memberList.filter((m) => m.id !== id);
      res.writeHead(204);
      return res.end();
    }
    const change = (body ?? {}) as { roles?: string[]; active?: boolean };
    if (change.roles) {
      if (self && !change.roles.includes("superadmin")) {
        return send(res, 409, { error: "self_lockout" });
      }
      member.roles = [...change.roles].sort();
    }
    if (change.active !== undefined) {
      if (self && !change.active) {
        return send(res, 409, { error: "self_lockout" });
      }
      member.state = change.active ? "active" : "inactive";
    }
    return send(res, 200, member);
  }
  const bootstrap = path.match(/^\/api\/clusters\/([^/]+)\/bootstrap$/);
  if (bootstrap) {
    if (method === "GET") {
      return send(res, 200, {
        ...data.bootstrapCatalog(),
        request: bootstrapRequest,
        removal: removalRequest,
        standby: standbyRequest,
        settings: settingsRequest,
        version: versionRequest,
      });
    }
    if (!groups.includes("superadmin")) {
      return send(res, 403, { error: "forbidden" });
    }
    const { catalog, argocdMemoryBytes } = data.bootstrapCatalog();
    const modules = ((body as { modules?: string[] })?.modules ?? []).filter(
      (name) => typeof name === "string",
    );
    if (
      modules.length === 0 ||
      modules.some((name) => !catalog.some((m) => m.name === name))
    ) {
      return send(res, 400, { error: "invalid_modules" });
    }
    const chosen = catalog.filter((m) => modules.includes(m.name));
    if (chosen.some((m) => m.requires.some((dep) => !modules.includes(dep)))) {
      return send(res, 400, { error: "invalid_modules" });
    }
    const { domain, issuer } = (body ?? {}) as {
      domain?: string;
      issuer?: string;
    };
    const domainRe =
      /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
    if (
      (chosen.some((m) => m.needsDomain) && !domain) ||
      (domain !== undefined && !domainRe.test(domain)) ||
      (issuer !== undefined &&
        (issuer !== "selfsigned" || !modules.includes("cert-manager")))
    ) {
      return send(res, 400, { error: "invalid_domain" });
    }
    if (!base.allowed) {
      return send(res, 409, { error: "bootstrap_not_allowed" });
    }
    const needed = catalog
      .filter((m) => modules.includes(m.name))
      .reduce((total, m) => total + m.memoryBytes, argocdMemoryBytes);
    if (needed > data.clusters()[0].profile.allocatable.memoryBytes) {
      return send(res, 409, { error: "insufficient_memory" });
    }
    // L'agent répond aussitôt et commence : Argo CD puis une Application par module, encore sans état.
    bootstrapRequest = {
      modules,
      ...(domain ? { domain } : {}),
      ...(issuer ? { issuer } : {}),
      actor: "e2e",
      requestedAt: new Date(data.NOW()).toISOString(),
      answered: true,
      accepted: true,
    };
    base = {
      allowed: true,
      phase: "applying",
      modules: modules.map((name) => ({ name })),
    };
    return send(res, 202, {
      instructionId: "fedcba9876543210fedcba9876543210",
      expiresAt: new Date(data.NOW() + 60_000).toISOString(),
    });
  }
  return send(res, 404, { error: "not_found" });
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const handle = url.pathname.startsWith("/__mock/")
    ? control(req, res, url.pathname)
    : api(req, res, url);
  handle.catch((error: unknown) => send(res, 500, { error: String(error) }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock sentinel API on http://127.0.0.1:${PORT}`);
});
