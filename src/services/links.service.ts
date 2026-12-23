import type { Link } from "@/models";
import { createServerApiClient } from "@/services/http/server";

// Nom vide du groupe des liens sans `group` renseigné : traduit à l'affichage, rangé en dernier.
export const UNGROUPED_LABEL = "";

// Groupe de liens prêt à être affiché : son nom et ses liens triés.
export interface GroupedLinks {
  name: string;
  links: Link[];
}

// Regroupe les liens par `group` (« Autres » si vide), puis trie groupes et liens par nom.
// Pourquoi localeCompare en "fr" : l'ordre alphabétique suit la langue de l'interface, accents compris.
export function groupLinks(links: Link[]): GroupedLinks[] {
  const byName = new Map<string, Link[]>();
  for (const link of links) {
    const name = link.group.trim() || UNGROUPED_LABEL;
    const bucket = byName.get(name);
    if (bucket) {
      bucket.push(link);
    } else {
      byName.set(name, [link]);
    }
  }

  return Array.from(byName, ([name, groupLinksList]) => ({
    name,
    links: [...groupLinksList].sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    ),
  })).sort(
    (a, b) =>
      Number(a.name === UNGROUPED_LABEL) - Number(b.name === UNGROUPED_LABEL) ||
      a.name.localeCompare(b.name, "fr"),
  );
}

// Récupère les liens via GET /api/links puis les regroupe pour le portail.
// Une 403 remonte telle quelle (ForbiddenError) pour que la page affiche l'accès refusé.
export async function getLinkGroups(): Promise<GroupedLinks[]> {
  const api = await createServerApiClient();
  const links = await api.get<Link[]>("/api/links");
  return groupLinks(links);
}

// Normalise un texte pour la recherche : minuscules et sans accents (« élea » trouve « Eléa »).
// Pourquoi ici et non dans l'interface : la recherche des liens est une règle de données, testable sans rendu.
function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr")
    .trim();
}

// Filtre les groupes de liens par texte (nom, description ou groupe) ; retire les groupes devenus vides.
// Pourquoi retirer les groupes vides : un panneau sans lien ne doit pas apparaître pendant une recherche.
export function filterGroups(
  groups: GroupedLinks[],
  query: string,
): GroupedLinks[] {
  const needle = normalizeSearch(query);
  if (!needle) {
    return groups;
  }
  return groups
    .map((group) => {
      const groupMatches = normalizeSearch(group.name).includes(needle);
      const links = group.links.filter(
        (link) =>
          groupMatches ||
          normalizeSearch(link.name).includes(needle) ||
          normalizeSearch(link.description).includes(needle),
      );
      return { name: group.name, links };
    })
    .filter((group) => group.links.length > 0);
}
