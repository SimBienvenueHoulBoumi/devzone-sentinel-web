import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert } from "@/components/ui";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { HistoryView } from "./HistoryView";

// Historique des réparations. Même règle que les applications : sans canSupervise, aucun appel aux données.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function HistoryPage() {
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
        <h1 className="text-2xl font-semibold">Historique</h1>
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
  return <HistoryView />;
}
