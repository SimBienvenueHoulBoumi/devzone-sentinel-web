// Contrat de l'API : chaque route GET lue par la console répond, sur la sentinelle réelle, avec la même forme que
// sur le faux serveur des tests de bout en bout. Un écart fait échouer : soit le faux serveur ment (les tests de
// bout en bout passent pour de mauvaises raisons), soit la sentinelle a changé sans la console.
import { expect, test, type APIRequestContext } from "@playwright/test";
import { shapeDiff } from "../shape.ts";

const FAKE = `http://127.0.0.1:${process.env.MOCK_API_PORT ?? 4010}`;
const REAL = `http://127.0.0.1:${process.env.SENTINEL_PORT ?? 4020}`;
const GROUPS_HEADER = "X-Auth-Request-Groups";

async function read(
  request: APIRequestContext,
  base: string,
  path: string,
  groups: string,
) {
  const res = await request.get(`${base}${path}`, {
    headers: { [GROUPS_HEADER]: groups },
  });
  return { status: res.status(), body: await res.json() };
}

// Premier cluster enregistré (celui qui porte un id) : les routes par cluster en dépendent, l'id diffère d'un côté
// à l'autre.
async function registeredId(request: APIRequestContext, base: string) {
  const { body } = await read(request, base, "/api/clusters", "superadmin");
  const entry = (body as { id?: string }[]).find((c) => c.id);
  expect(entry, `${base}: no registered cluster`).toBeTruthy();
  return entry!.id!;
}

// Écarts admis, chacun avec sa raison : un champ facultatif présent d'un seul côté parce que l'état diffère.
const expectedDiffs: Record<string, string[]> = {
  // phase est absente avant toute installation (faux serveur par défaut) ; l'agent de test rapporte un socle installé.
  "/api/clusters": ["$[].base.phase: only in the real sentinel"],
};

const ROUTES: { path: string; groups: string }[] = [
  { path: "/api/me", groups: "portal,superadmin" },
  { path: "/api/me", groups: "portal" },
  { path: "/api/setup", groups: "portal" },
  { path: "/api/links", groups: "portal" },
  { path: "/api/clusters", groups: "portal,superadmin" },
  { path: "/api/clusters", groups: "portal" },
  { path: "/api/apps", groups: "superadmin" },
  { path: "/api/history?limit=50", groups: "superadmin" },
  { path: "/api/events?limit=50", groups: "superadmin" },
  { path: "/api/metrics?metric=cpu&scope=node&range=1h", groups: "superadmin" },
  {
    path: "/api/metrics?metric=memory&scope=namespace&range=1h",
    groups: "superadmin",
  },
  { path: "/api/settings", groups: "superadmin" },
  { path: "/api/updates", groups: "superadmin" },
];

for (const { path, groups } of ROUTES) {
  test(`GET ${path} as ${groups} has the same shape on the real sentinel`, async ({
    request,
  }) => {
    const fake = await read(request, FAKE, path, groups);
    const real = await read(request, REAL, path, groups);
    expect(real.status, JSON.stringify(real.body)).toBe(fake.status);
    expect(shapeDiff(fake.body, real.body)).toEqual(expectedDiffs[path] ?? []);
  });
}

// Le catalogue du socle est une constante de la plateforme : les modules et leur ordre doivent être les mêmes,
// sans quoi les tests de bout en bout ne voient pas un module proposé par la vraie console.
test("the fake base catalog lists the modules of the real sentinel", async ({
  request,
}) => {
  const names = async (base: string) => {
    const id = await registeredId(request, base);
    const { body } = await read(
      request,
      base,
      `/api/clusters/${id}/bootstrap`,
      "superadmin",
    );
    return (body as { catalog: { name: string }[] }).catalog.map((m) => m.name);
  };
  expect(await names(FAKE)).toEqual(await names(REAL));
});

// Le rapport d'audit n'existe qu'après une demande : l'agent de test répond à l'instruction par un inventaire fixe.
test.beforeAll(async ({ request }) => {
  const id = await registeredId(request, REAL);
  const path = `/api/clusters/${id}/audit`;
  const asked = await request.post(`${REAL}${path}`, {
    headers: { [GROUPS_HEADER]: "superadmin" },
    data: {},
  });
  expect(asked.status(), await asked.text()).toBe(202);
  await expect
    .poll(async () => (await read(request, REAL, path, "superadmin")).status)
    .toBe(200);
});

for (const route of ["bootstrap", "audit"]) {
  test(`GET /api/clusters/{id}/${route} has the same shape on the real sentinel`, async ({
    request,
  }) => {
    const fakePath = `/api/clusters/${await registeredId(request, FAKE)}/${route}`;
    const realPath = `/api/clusters/${await registeredId(request, REAL)}/${route}`;
    const fake = await read(request, FAKE, fakePath, "superadmin");
    const real = await read(request, REAL, realPath, "superadmin");
    expect(real.status, JSON.stringify(real.body)).toBe(fake.status);
    expect(shapeDiff(fake.body, real.body)).toEqual([]);
  });
}
