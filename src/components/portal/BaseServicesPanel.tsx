"use client";

import { LINK_CLASS, PagedList, Panel, StatusBadge } from "@/components/ui";
import { MODULE_PROGRESS_VIEW } from "@/components/configuration/base-plan";
import { useI18n } from "@/i18n/provider";
import type { BaseService } from "@/models";
import { ServiceSymbol } from "./ServiceSymbol";

// Trois rangées de deux.
const PAGE_SIZE = 6;

// Props du panneau : services du socle déjà filtrés.
export interface BaseServicesPanelProps {
  services: BaseService[];
}

// Panneau des services du socle : un module par carte, avec son état, son cluster et son adresse : le lien https
// rapporté par l'agent, sinon l'adresse interne au cluster.
export function BaseServicesPanel({ services }: BaseServicesPanelProps) {
  const { t, locale } = useI18n();
  return (
    <Panel bare title={t("services.base.title")}>
      <p className="text-muted mb-4 text-sm">{t("services.base.text")}</p>
      <PagedList
        label={t("services.base.title")}
        items={services}
        pageSize={PAGE_SIZE}
        className="grid gap-2 lg:grid-cols-2"
        keyOf={(service) => `${service.clusterId}-${service.module}`}
        render={(service) => {
          const { title, about, entry } = service.about ?? {};
          const view = MODULE_PROGRESS_VIEW[service.progress];
          return (
            <article className="bg-paper flex h-full items-start gap-3 p-4">
              <ServiceSymbol name={service.module} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold">
                    {title?.[locale] ?? service.module}
                  </h3>
                  <StatusBadge level={view.level} label={t(view.key)} />
                </div>
                {about ? (
                  <p className="text-muted text-sm">{about[locale]}</p>
                ) : null}
                <p className="text-sm">
                  <span className="text-muted">
                    {t("services.base.cluster", {
                      name: service.clusterName,
                    })}
                  </span>
                  {" · "}
                  {service.progress === "asleep" ? (
                    <span className="text-muted">
                      {t("services.base.asleep")}
                    </span>
                  ) : service.url ? (
                    <a
                      href={service.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`break-all ${LINK_CLASS}`}
                    >
                      {service.url}
                      {/* Espace en nœud texte explicite, comme LinkCard : sinon perdu dans le nom accessible. */}{" "}
                      <span className="sr-only">{t("common.newTab")}</span>
                    </a>
                  ) : entry ? (
                    <code>{entry}</code>
                  ) : (
                    <span className="text-muted">
                      {t("services.base.noEntry")}
                    </span>
                  )}
                </p>
              </div>
            </article>
          );
        }}
      />
    </Panel>
  );
}
