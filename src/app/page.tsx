import { AccessDenied, ErrorMessage } from "@/components/common";
import { LinkGroup } from "@/components/portal";
import { ForbiddenError } from "@/services/http";
import { getLinkGroups, type GroupedLinks } from "@/services/links.service";
import { unstable_rethrow } from "next/navigation";

// Portail : affiche les liens regroupés ; un refus de l'API montre l'accès refusé, toute autre erreur un message.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function PortalPage() {
  let groups: GroupedLinks[];
  try {
    groups = await getLinkGroups();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    return (
      <ErrorMessage message="Les liens du portail sont indisponibles pour le moment." />
    );
  }

  return (
    <main className="p-8">
      <h1 className="text-3xl font-semibold">Portail</h1>
      {groups.length === 0 ? (
        <p className="mt-4 text-neutral-600">Aucun service disponible.</p>
      ) : (
        groups.map((group) => (
          <LinkGroup key={group.name} name={group.name} links={group.links} />
        ))
      )}
    </main>
  );
}
