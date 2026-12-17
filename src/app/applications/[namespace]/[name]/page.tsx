import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import type { SupervisedApp } from "@/models";
import { getAccess, type Access } from "@/services/access.service";
import { getApp } from "@/services/apps.service";
import { ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import { AppDetailView } from "./AppDetailView";

// Segments dynamiques de la route : Next 16 les fournit dans une Promise, à attendre avant usage.
// Pourquoi une interface locale : la page n'a que ces deux segments, et le typage généré reste optionnel.
interface AppDetailPageProps {
  params: Promise<{ namespace: string; name: string }>;
}

// Titre de la page : le nom de l'application, puis « devzone » par le gabarit de la mise en page.
export async function generateMetadata({
  params,
}: AppDetailPageProps): Promise<Metadata> {
  const { name } = await params;
  return { title: name };
}

// Détail d'une application : droits lus côté serveur, puis existence vérifiée avant tout rendu.
// Pourquoi vérifier l'existence ici : une application inconnue doit renvoyer une vraie 404, pas une page vide en 200.
// Pourquoi unstable_rethrow : il laisse remonter notFound() et les erreurs internes de Next au lieu de les transformer en message.
export default async function AppDetailPage({ params }: AppDetailPageProps) {
  const { namespace, name } = await params;

  let access: Access;
  try {
    access = await getAccess();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Application</h1>
        <Alert level="critical" title="Droits indisponibles">
          Les droits ne peuvent pas être lus pour le moment. Réessayez plus
          tard.
        </Alert>
      </section>
    );
  }

  // Pourquoi avant toute lecture : sans le droit, aucun appel aux données n'est fait.
  if (!access.canSupervise) {
    return <AccessDenied />;
  }

  let app: SupervisedApp | undefined;
  try {
    app = await getApp(namespace, name, await createServerApiClient());
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Application</h1>
        <Alert level="critical" title="Application indisponible">
          L&apos;état de l&apos;application ne peut pas être lu pour le moment.
          Réessayez plus tard.
        </Alert>
      </section>
    );
  }

  // Pourquoi notFound() : il interrompt le rendu et renvoie la page 404 de Next, avec la balise noindex.
  if (app === undefined) {
    notFound();
  }

  return <AppDetailView namespace={namespace} name={name} />;
}
