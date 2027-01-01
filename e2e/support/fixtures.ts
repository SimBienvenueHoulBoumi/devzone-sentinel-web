// Socle commun des tests : rôle de l'utilisateur, pilotage du faux serveur, et garde des erreurs du navigateur.
import { test as base, expect, type APIRequestContext } from "@playwright/test";

const MOCK_URL = `http://127.0.0.1:${process.env.MOCK_API_PORT ?? 4010}`;

export type Role = "portal" | "superadmin" | "portal,superadmin" | "none";

export interface MockCall {
  method: string;
  path: string;
  groups: string[];
  body: unknown;
}

// Pilotage du faux serveur sentinel (routes /__mock/*).
export class MockApi {
  private readonly request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  async reset() {
    await this.request.post(`${MOCK_URL}/__mock/reset`);
  }

  async scenario(change: { clusterConnected?: boolean; failing?: string[] }) {
    await this.request.post(`${MOCK_URL}/__mock/scenario`, { data: change });
  }

  async calls(): Promise<MockCall[]> {
    return (await this.request.get(`${MOCK_URL}/__mock/calls`)).json();
  }

  // L'agent du cluster enregistré sous ce nom atteint une étape (par défaut : connecté avec son inventaire).
  async connectAgent(
    name: string,
    stage: "tokenUsed" | "connected" | "inventory" = "inventory",
  ) {
    await this.request.post(`${MOCK_URL}/__mock/connect`, {
      data: { name, stage },
    });
  }

  // État du socle que l'agent de lab-1 rapporte dans ses battements (accord, phase, modules).
  async setBase(change: {
    allowed?: boolean;
    phase?: string;
    error?: string;
    domain?: string;
    memory?: {
      automatic: boolean;
      limit: number;
      used?: number;
      total?: number;
    };
    modules?: {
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
      removing?: boolean;
      erasable?: boolean;
      attention?: boolean;
      version?: string;
      available?: string;
      choices?: string[];
      security?: boolean;
      previous?: string;
      update?: Record<string, unknown>;
    }[];
  }) {
    await this.request.post(`${MOCK_URL}/__mock/base`, { data: change });
  }

  // Dépose des versions disponibles, comme l'installeur (ConfigMap devzone-release).
  async release(versions: { agent?: string; sentinel?: string; web?: string }) {
    await this.request.post(`${MOCK_URL}/__mock/release`, { data: versions });
  }

  // Incidents en cours et historique que la console rapporte.
  async setRepairs(change: Record<string, unknown>) {
    await this.request.post(`${MOCK_URL}/__mock/repairs`, { data: change });
  }

  // Nombre de flux d'événements en direct ouverts par l'interface.
  async openStreams(): Promise<number> {
    return (await (await this.request.get(`${MOCK_URL}/__mock/streams`)).json())
      .open;
  }

  // Pousse un événement dans les flux en direct ouverts ; renvoie le nombre de flux atteints.
  async pushEvent(event: Record<string, unknown>): Promise<number> {
    const res = await this.request.post(`${MOCK_URL}/__mock/event`, {
      data: event,
    });
    return (await res.json()).delivered;
  }
}

interface Fixtures {
  role: Role;
  mock: MockApi;
  // Erreurs du navigateur attendues par le test (expressions régulières sur le texte) ; les autres font échouer.
  allowedConsoleErrors: RegExp[];
  consoleGuard: void;
}

export const test = base.extend<Fixtures>({
  role: ["portal,superadmin", { option: true }],
  allowedConsoleErrors: [[], { option: true }],

  // Remis à zéro avant chaque test, même s'il ne le pilote pas : aucun scénario ne fuit d'un test à l'autre.
  mock: [
    async ({ request }, use) => {
      const mock = new MockApi(request);
      await mock.reset();
      await use(mock);
    },
    { auto: true },
  ],

  // Le rôle passe par le cookie lu par le relais d'entrée, comme une session SSO.
  context: async ({ context, role, baseURL }, use) => {
    if (role !== "none") {
      await context.addCookies([
        { name: "e2e-groups", value: encodeURIComponent(role), url: baseURL! },
      ]);
    }
    await use(context);
  },

  consoleGuard: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) =>
        errors.push(`uncaught: ${error.message}`),
      );
      await use();
      const unexpected = errors.filter(
        (text) => !allowedConsoleErrors.some((allowed) => allowed.test(text)),
      );
      expect(unexpected, "browser console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

// Ouvre le menu du compte, une fois le rendu stabilisé : pendant le flux du rendu, l'en-tête provisoire et
// l'en-tête final coexistent un instant.
export async function openAccountMenu(page: import("@playwright/test").Page) {
  const summary = page.locator("header details summary");
  await expect(summary).toHaveCount(1);
  await summary.click();
}
