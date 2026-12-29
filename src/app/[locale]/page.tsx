import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { Alert, EmptyState } from "@/components/ui";
import type { PlatformStatus } from "@/models";
import { getAccess, type Access } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { getLinkGroups, type GroupedLinks } from "@/services/links.service";
import {
  getPlatformStatus,
  UNKNOWN_PLATFORM_STATUS,
} from "@/services/platform-status.service";
import { titleMetadata, translatorFor, type LocaleParams } from "@/i18n/server";
import { HomeServices } from "./HomeServices";
import { HomeSupervision } from "./HomeSupervision";

export const generateMetadata = titleMetadata("nav.home");

// Accueil : un aperçu, pas un inventaire. Un superadmin y lit l'état et ce qu'il doit traiter ; chacun y ouvre ses services.
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function HomePage({ params }: { params: LocaleParams }) {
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
        <h1 className="font-display text-3xl font-semibold">{t("nav.home")}</h1>
        <Alert level="critical" title={t("common.rightsUnavailable")}>
          {t("common.rightsUnavailableText")}
        </Alert>
      </section>
    );
  }

  if (!access.canPortal) {
    return <AccessDenied />;
  }

  let groups: GroupedLinks[] = [];
  let linksError = false;
  try {
    groups = await getLinkGroups();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ForbiddenError) {
      return <AccessDenied />;
    }
    linksError = true;
  }

  // État global : sans droit de supervision, le service renvoie « unknown » et le panneau reste masqué.
  let platform: PlatformStatus = UNKNOWN_PLATFORM_STATUS;
  try {
    platform = await getPlatformStatus();
  } catch (error) {
    unstable_rethrow(error);
  }

  const links = groups.flatMap((group) => group.links);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">{t("nav.home")}</h1>
        <p className="text-muted mt-1 text-sm">{t("home.subtitle")}</p>
      </div>

      {access.canSupervise ? <HomeSupervision platform={platform} /> : null}

      {linksError ? (
        <Alert level="critical" title={t("services.unavailable")}>
          {t("services.unavailableText")}
        </Alert>
      ) : links.length === 0 ? (
        <EmptyState
          title={t("services.none")}
          description={t("services.noneText")}
        />
      ) : (
        <HomeServices links={links} />
      )}
    </section>
  );
}
