import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// connection() n'a de sens que dans une vraie requête : il est neutralisé pour les tests unitaires.
vi.mock("next/server", () => ({
  connection: async () => undefined,
}));
import type { Link } from "@/models";

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

import { ForbiddenError } from "@/services/http";
import { getLinkGroups, groupLinks, UNGROUPED_LABEL } from "./links.service";

// Lien de test avec un nom, un groupe et une URL dérivés du nom.
function link(name: string, group: string): Link {
  return {
    name,
    description: `Desc ${name}`,
    group,
    url: `https://${name.toLowerCase()}.example.com`,
  };
}

describe("groupLinks", () => {
  it("regroupe par group et trie groupes et liens par nom", () => {
    const groups = groupLinks([
      link("Zeta", "Tools"),
      link("Alpha", "Tools"),
      link("Beta", "Apps"),
    ]);

    expect(groups.map((g) => g.name)).toEqual(["Apps", "Tools"]);
    expect(groups[1].links.map((l) => l.name)).toEqual(["Alpha", "Zeta"]);
  });

  it("place les liens sans group dans « Autres »", () => {
    const groups = groupLinks([link("Sans", ""), link("Avec", "Tools")]);

    expect(groups.map((g) => g.name)).toEqual([UNGROUPED_LABEL, "Tools"]);
    expect(groups[0].links[0].name).toBe("Sans");
  });

  it("renvoie une liste vide sans lien", () => {
    expect(groupLinks([])).toEqual([]);
  });

  it("ne modifie pas le tableau d'entrée", () => {
    const input = [link("Zeta", "A"), link("Alpha", "A")];
    groupLinks(input);

    expect(input.map((l) => l.name)).toEqual(["Zeta", "Alpha"]);
  });
});

describe("getLinkGroups", () => {
  beforeEach(() => {
    process.env.SENTINEL_API_URL = "http://sentinel:8080";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("récupère GET /api/links et renvoie les groupes triés", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([link("B", "Tools"), link("A", "Apps")]), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const groups = await getLinkGroups();

    expect(fetchMock.mock.calls[0][0]).toBe("http://sentinel:8080/api/links");
    expect(groups.map((g) => g.name)).toEqual(["Apps", "Tools"]);
  });

  it("propage ForbiddenError sur une 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }),
        ),
    );

    await expect(getLinkGroups()).rejects.toBeInstanceOf(ForbiddenError);
  });
});
