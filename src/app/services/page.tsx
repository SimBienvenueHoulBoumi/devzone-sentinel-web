import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { LinkGroup } from "@/components/portal";
import { Alert, EmptyState } from "@/components/ui";
import { ForbiddenError } from "@/services/http";
import {
  filterGroups,
  getLinkGroups,
  type GroupedLinks,
} from "@/services/links.service";

export const metadata: Metadata = {
  title: "Services",
};

// Services : les outils de la plateforme regroupés par panneau, filtrés par la recherche de la barre haute (paramètre q).
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;

  let groups: GroupedLinks[];
  try {
    groups = await getLinkGroups();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Services</h1>
        <Alert level="critical" title="Services indisponibles">
          Les services sont indisponibles pour le moment. Réessayez plus tard.
        </Alert>
      </section>
    );
  }

  const visible = filterGroups(groups, q);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Services</h1>
        <p className="text-muted mt-1 text-sm">
          Les outils de la plateforme, déjà connectés à votre session.
        </p>
      </div>
      {visible.length === 0 ? (
        q ? (
          <EmptyState
            title="Aucun service ne correspond"
            description={`Aucun service ne contient « ${q} ».`}
            action={
              <Link
                href="/services"
                className="text-lagoon focus-visible:outline-signal rounded-md text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Effacer la recherche
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Aucun service disponible"
            description="Les services apparaissent ici dès qu'ils sont publiés sur le cluster."
          />
        )
      ) : (
        visible.map((group) => (
          <LinkGroup key={group.name} name={group.name} links={group.links} />
        ))
      )}
    </section>
  );
}
