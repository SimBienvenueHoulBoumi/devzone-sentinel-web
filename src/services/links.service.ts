import type { Link } from "@/models";
import { createServerApiClient } from "@/services/http/server";

// Libellé du groupe des liens sans `group` renseigné.
export const UNGROUPED_LABEL = "Autres";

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
  })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

// Récupère les liens via GET /api/links puis les regroupe pour le portail.
// Une 403 remonte telle quelle (ForbiddenError) pour que la page affiche l'accès refusé.
export async function getLinkGroups(): Promise<GroupedLinks[]> {
  const api = await createServerApiClient();
  const links = await api.get<Link[]>("/api/links");
  return groupLinks(links);
}
