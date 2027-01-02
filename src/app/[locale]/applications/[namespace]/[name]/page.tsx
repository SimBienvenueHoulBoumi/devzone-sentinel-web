import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import type { SupervisedApp } from "@/models";
import { getAccess, type Access } from "@/services/access.service";
import { getApp } from "@/services/apps.service";
import { readChosenCluster } from "@/services/chosen-cluster.server";
import { ForbiddenError, NotFoundError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import { translatorFor } from "@/i18n/server";
import { AppDetailView } from "./AppDetailView";

// Segments dynamiques de la route : Next 16 les fournit dans une Promise, à attendre avant usage.
// Pourquoi une interface locale : la page n'a que ces deux segments, et le typage généré reste optionnel.
interface AppDetailPageProps {
  params: Promise<{ locale: string; namespace: string; name: string }>;
}

// Titre de la page : le nom de l'application, puis « devzone » par le gabarit de la mise en page.
export async function generateMetadata({
  params,
}: AppDetailPageProps): Promise<Metadata> {
  const { name } = await params;
  return { title: name };
}

// Lit l'application du cluster choisi ; s'il n'est plus enregistré, celle du cluster de la console, comme partout.
async function readApp(
  namespace: string,
  name: string,
): Promise<SupervisedApp | undefined> {
  const api = await createServerApiClient();
  const cluster = await readChosenCluster();
  try {
    return await getApp(namespace, name, api, cluster);
  } catch (error) {
    if (cluster && error instanceof NotFoundError) {
      return getApp(namespace, name, api);
    }
    throw error;
  }
}

// Détail d'une application : droits lus côté serveur, puis existence vérifiée avant tout rendu.
// Pourquoi vérifier l'existence ici : une application inconnue doit renvoyer une vraie 404, pas une page vide en 200.
// Pourquoi unstable_rethrow : il laisse remonter notFound() et les erreurs internes de Next au lieu de les transformer en message.
export default async function AppDetailPage({ params }: AppDetailPageProps) {
  const { namespace, name } = await params;
  const { t } = await translatorFor(params);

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
        <h1 className="font-display text-3xl font-semibold">
          {t("appDetail.application")}
        </h1>
        <Alert level="critical" title={t("common.rightsUnavailable")}>
          {t("common.rightsUnavailableText")}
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
    app = await readApp(namespace, name);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    return (
      <section className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-semibold">
          {t("appDetail.application")}
        </h1>
        <Alert level="critical" title={t("appDetail.unavailable")}>
          {t("appDetail.unavailableText")}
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
