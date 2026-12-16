import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { OverviewView } from "./OverviewView";

// Vue d'ensemble de la supervision (page d'accueil du superadmin). Les droits sont lus côté serveur : sans canSupervise, aucun appel aux données n'est fait.
// Pourquoi ce contrôle ici alors que l'API refuse déjà : la page ne doit ni charger ni afficher de données sans le droit.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function SupervisionPage() {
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
        <h1 className="text-2xl font-semibold">Vue d&apos;ensemble</h1>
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
  return <OverviewView />;
}
