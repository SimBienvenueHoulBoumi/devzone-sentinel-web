import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { AccessDenied } from "@/components/common";
import { BaseServicesPanel } from "@/components/portal";
import { offeredService } from "@/components/configuration";
import { ServiceGroup } from "./ServiceGroup";
import { ServicesManager } from "./ServicesManager";
import { Alert, EmptyState } from "@/components/ui";
import type { BaseService } from "@/models";
import {
  filterBaseServices,
  getBaseServices,
  withoutLinkedServices,
} from "@/services/base-services.service";
import { getAccess } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import {
  filterGroups,
  getLinkGroups,
  type GroupedLinks,
} from "@/services/links.service";
import { titleMetadata, translatorFor, type LocaleParams } from "@/i18n/server";

export const generateMetadata = titleMetadata("nav.services");

// Services : les outils de la plateforme regroupés par panneau, puis les services du socle des clusters connectés, filtrés par la recherche de la barre haute (paramètre q).
// Pourquoi unstable_rethrow : il laisse remonter les erreurs internes de Next au lieu de les transformer en message.
export default async function ServicesPage({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: Promise<{ q?: string }>;
}) {
  const { t } = await translatorFor(params);
  const { q = "" } = await searchParams;

  // Pourquoi en parallèle et sans bloquer : les services du socle complètent les liens, leur échec ne masque rien.
  const baseRequest = getBaseServices().catch((error: unknown) => {
    unstable_rethrow(error);
    return [] as BaseService[];
  });
  // Sans lecture possible des droits, la page reste celle d'un membre : elle ouvre les services, rien de plus.
  const manageRequest = getAccess()
    .then((access) => access.canSupervise)
    .catch((error: unknown) => {
      unstable_rethrow(error);
      return false;
    });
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
        <h1 className="font-display text-3xl font-semibold">
          {t("services.title")}
        </h1>
        <Alert level="critical" title={t("services.unavailable")}>
          {t("services.unavailableText")}
        </Alert>
      </section>
    );
  }

  const visible = filterGroups(groups, q);
  const baseServices = filterBaseServices(
    withoutLinkedServices(
      await baseRequest,
      groups.flatMap((group) => group.links),
    ),
    q,
  );

  const manage = await manageRequest;
  // L'administrateur voit déjà ces services, avec leurs actions, dans les blocs du dessus.
  const technical = manage
    ? baseServices.filter(({ module }) => !offeredService(module))
    : baseServices;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">
          {t("services.title")}
        </h1>
        <p className="text-muted mt-1 text-sm">{t("services.subtitle")}</p>
      </div>
      {manage ? (
        <ServicesManager
          links={groups.flatMap((group) => group.links)}
          query={q}
        />
      ) : visible.length === 0 && baseServices.length === 0 ? (
        q ? (
          <EmptyState
            title={t("services.noMatch")}
            description={t("services.noMatchText", { query: q })}
            action={
              <Link
                href="/services"
                className="text-signal-strong focus-visible:outline-signal rounded-md text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("services.clearSearch")}
              </Link>
            }
          />
        ) : (
          <EmptyState
            title={t("services.none")}
            description={t("services.noneText")}
          />
        )
      ) : (
        visible.map((group) => (
          <ServiceGroup
            key={group.name}
            name={group.name}
            links={group.links}
          />
        ))
      )}
      {/* Après les liens : la plupart des modules du socle n'ont pas d'interface à ouvrir. */}
      {technical.length > 0 ? <BaseServicesPanel services={technical} /> : null}
    </section>
  );
}
