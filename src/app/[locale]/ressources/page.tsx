import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { titleMetadata, translatorFor, type LocaleParams } from "@/i18n/server";
import { ResourcesView } from "./ResourcesView";

export const generateMetadata = titleMetadata("nav.resources");

// Ressources de la plateforme. Les droits sont lus côté serveur : sans canSupervise, aucun appel aux métriques n'est fait.
// Pourquoi ce contrôle ici alors que l'API refuse déjà : la page ne doit ni charger ni afficher de données sans le droit.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function ResourcesPage({
  params,
}: {
  params: LocaleParams;
}) {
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
          {t("nav.resources")}
        </h1>
        <Alert level="critical" title={t("common.rightsUnavailable")}>
          {t("common.rightsUnavailableText")}
        </Alert>
      </section>
    );
  }

  if (!access.canSupervise) {
    return <AccessDenied />;
  }
  return <ResourcesView />;
}
