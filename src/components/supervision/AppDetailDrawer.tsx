"use client";

import Link from "next/link";
import { Drawer, EmptyState } from "@/components/ui";
import {
  filterHistoryForApp,
  type HistoryRecord,
  type SupervisedApp,
} from "@/models";
import { useI18n } from "@/i18n/provider";
import { AppFacts } from "./AppFacts";
import { appDetailPath } from "./app-links";
import { formatExactDate } from "./format";

// Props du panneau de détail : l'application ouverte (absente quand le panneau est fermé) et l'historique récent.
export interface AppDetailDrawerProps {
  app: SupervisedApp | undefined;
  history: HistoryRecord[];
  onClose: () => void;
}

// Panneau de détail d'une application : état, raison, et ses réparations tirées de l'historique.
// Pourquoi un tiroir : on garde la liste visible derrière, l'opérateur compare plusieurs applications sans perdre sa place.
export function AppDetailDrawer({
  app,
  history,
  onClose,
}: AppDetailDrawerProps) {
  const { t, locale } = useI18n();
  // Pourquoi filtrer ici : l'historique est partagé par toutes les applications, seule celle-ci nous intéresse.
  const repairs = app
    ? filterHistoryForApp(history, app.namespace, app.name)
    : [];

  return (
    <Drawer
      open={app !== undefined}
      title={app ? `${app.namespace}/${app.name}` : ""}
      onClose={onClose}
    >
      {app ? (
        <div className="flex flex-col gap-6">
          {/* Pourquoi ce lien : le détail complet (onglets, courbes, événements) vit sur sa propre page. */}
          <Link
            href={appDetailPath(app.namespace, app.name)}
            className="text-signal-strong focus-visible:outline-signal rounded-sm text-sm font-medium underline underline-offset-4 focus-visible:outline-2"
          >
            {t("apps.drawer.open")}
          </Link>
          <AppFacts app={app} />

          <section className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">
              {t("apps.drawer.recentRepairs")}
            </h3>
            {repairs.length === 0 ? (
              <EmptyState
                title={t("apps.drawer.noRepair")}
                description={t("apps.drawer.noRepairText")}
              />
            ) : (
              <ul className="divide-line flex flex-col divide-y text-sm">
                {repairs.map((record, index) => (
                  <li
                    key={`${record.time.getTime()}-${index}`}
                    className="flex flex-col gap-1 py-3"
                  >
                    <time dateTime={record.time.toISOString()}>
                      {formatExactDate(record.time, locale)}
                    </time>
                    <span>
                      {t("apps.drawer.repairLine", {
                        action: record.action,
                        dryRun: record.dryRun ? t("activity.dryRun") : "",
                        result: record.result,
                      })}
                    </span>
                    <span className="text-muted">
                      {record.reason || t("activity.noReason")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}
