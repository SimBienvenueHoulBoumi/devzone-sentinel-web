import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { ConfigurationView } from "./ConfigurationView";

export const metadata: Metadata = {
  title: "Configuration",
};

// Configuration de la plateforme (superadmin). Les droits sont lus côté serveur : sans canSupervise, aucun appel aux données n'est fait.
// Pourquoi ce contrôle ici alors que l'API refuse déjà : la page ne doit ni charger ni afficher de données sans le droit.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function ConfigurationPage() {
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
        <h1 className="text-2xl font-semibold">Configuration</h1>
        <Alert level="critical" title="Droits indisponibles">
          Les droits ne peuvent pas être lus pour le moment. Réessayez plus
          tard.
        </Alert>
      </section>
    );
  }

  if (!access.canSupervise) {
    return <AccessDenied />;
  }
  return <ConfigurationView />;
}
