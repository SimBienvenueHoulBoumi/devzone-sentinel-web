"use client";

import { Panel } from "@/components/ui";
import { MODULE_DESCRIPTIONS } from "@/components/configuration/base-plan";
import { useI18n } from "@/i18n/provider";
import type { BaseService } from "@/models";

// Props du panneau : services du socle déjà filtrés.
export interface BaseServicesPanelProps {
  services: BaseService[];
}

// Panneau des services du socle : un module opérationnel par carte, avec son cluster et son point d'entrée interne.
export function BaseServicesPanel({ services }: BaseServicesPanelProps) {
  const { t } = useI18n();
  return (
    <Panel title={t("services.base.title")}>
      <p className="text-muted mb-4 text-sm">{t("services.base.text")}</p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => {
          const description = MODULE_DESCRIPTIONS[service.module];
          return (
            <li key={`${service.clusterId}-${service.module}`}>
              <article className="border-line h-full rounded-md border p-4">
                <h3 className="font-semibold">{service.module}</h3>
                <p className="text-muted text-xs">
                  {t("services.base.cluster", { name: service.clusterName })}
                </p>
                {description ? (
                  <p className="text-muted mt-1 text-sm">{t(description)}</p>
                ) : null}
                <p className="mt-2 text-sm">
                  {service.entry ? (
                    <code>{service.entry}</code>
                  ) : (
                    <span className="text-muted">
                      {t("services.base.noEntry")}
                    </span>
                  )}
                </p>
              </article>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
