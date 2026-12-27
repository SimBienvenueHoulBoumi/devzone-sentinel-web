import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { titleMetadata, translatorFor, type LocaleParams } from "@/i18n/server";
import { ConfigurationView } from "./ConfigurationView";

export const generateMetadata = titleMetadata("nav.configuration");

// Configuration de la plateforme (superadmin). Les droits sont lus côté serveur : sans canSupervise, aucun appel aux données n'est fait.
// Pourquoi ce contrôle ici alors que l'API refuse déjà : la page ne doit ni charger ni afficher de données sans le droit.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function ConfigurationPage({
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
          {t("nav.configuration")}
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
  return <ConfigurationView />;
}
