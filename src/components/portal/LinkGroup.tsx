import type { Link } from "@/models";
import { LinkCard } from "./LinkCard";

// Props d'un groupe de liens : son nom et ses liens déjà triés par le service.
export interface LinkGroupProps {
  name: string;
  links: Link[];
}

// Section d'un groupe du portail ; le titre de groupe est un h2 sous le h1 de la page.
export function LinkGroup({ name, links }: LinkGroupProps) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">{name}</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <li key={`${link.name}-${link.url}`}>
            <LinkCard link={link} />
          </li>
        ))}
      </ul>
    </section>
  );
}
