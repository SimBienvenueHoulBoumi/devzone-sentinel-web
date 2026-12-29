"use client";

import Link from "next/link";
import { AccessDenied, Loading } from "@/components/common";
import {
  attentionItems,
  formatExactDate,
  formatMetricValue,
  formatRelativeTime,
  gaugeLevel,
  healthCounts,
  HOME_ANOMALY_ROWS,
  latestValue,
  PANEL_LINK_CLASS,
  type AttentionItem,
} from "@/components/supervision";
import { Alert, Panel, Stat, StatusBadge } from "@/components/ui";
import { PLATFORM_TONE } from "@/components/layout";
import { useEventStream, useMetrics, useSupervision } from "@/hooks";
import { useI18n } from "@/i18n/provider";
import type { PlatformStatus } from "@/models";
import { computePlatformStatus } from "@/models/platform-level";
import { getApps } from "@/services/apps.service";

// Chargement des applications : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadApps() {
  return getApps();
}

// Mémoire des nœuds : la dernière heure suffit, seule la valeur la plus récente est montrée.
const NODE_MEMORY = {
  metric: "memory",
  scope: "node",
  range: "1h",
  step: "30s",
} as const;

// Colonnes communes de l'Accueil : chiffres, problèmes et services s'alignent sur les mêmes quatre colonnes.
const GRID = "grid grid-cols-2 gap-4 lg:grid-cols-4";

// Aperçu de la plateforme : son état en quatre chiffres, puis ce qui demande une action.
// Pourquoi un composant client : il porte les rafraîchissements ; il n'est monté que pour un superadmin.
export function HomeSupervision({ platform }: { platform: PlatformStatus }) {
  const { t, locale } = useI18n();
  const apps = useSupervision(loadApps);
  const memory = useMetrics(NODE_MEMORY);
  const stream = useEventStream();

  if (apps.forbidden || stream.forbidden) {
    return <AccessDenied />;
  }

  // L'état lu par le serveur sert au premier affichage ; ensuite la liste rafraîchie fait foi.
  const { level } = apps.data ? computePlatformStatus(apps.data) : platform;
  const counts = apps.data ? healthCounts(apps.data) : null;
  const items = attentionItems(apps.data ?? [], stream.events);
  // Nœud le plus chargé : une moyenne cacherait celui qui sature.
  const used = (memory.data?.series ?? [])
    .map(latestValue)
    .filter((value) => value !== null);
  const percent = used.length > 0 ? Math.max(...used) : null;

  return (
    <>
      <section aria-label={t("home.platformState")} className={GRID}>
        <Stat
          label={t("home.platformState")}
          value={level === "unknown" ? "—" : t(`home.state.${level}`)}
          level={level === "unknown" ? "unknown" : PLATFORM_TONE[level]}
          link={{ href: "/sante", label: t("nav.health") }}
        />
        <Stat
          label={t("home.healthyLabel")}
          value={counts ? `${counts.healthy}/${counts.total}` : "—"}
          srDescription={counts ? t("home.healthyApps") : undefined}
          level={
            counts ? (counts.unhealthy > 0 ? "critical" : "ok") : "unknown"
          }
          link={{ href: "/applications", label: t("nav.applications") }}
        />
        <Stat
          label={t("home.toHandle")}
          value={counts ? items.length : "—"}
          level={counts ? (items[0]?.severity ?? "ok") : "unknown"}
          link={{ href: "/activite", label: t("nav.activity") }}
        />
        <Stat
          label={t("home.memory")}
          value={
            percent === null
              ? "—"
              : formatMetricValue(Math.round(percent), "percent", locale)
          }
          level={gaugeLevel(percent)}
          link={{ href: "/ressources", label: t("nav.resources") }}
        />
      </section>

      <Panel
        bare
        title={t("home.toHandle")}
        actions={
          items.length > HOME_ANOMALY_ROWS ? (
            <Link href="/sante" className={PANEL_LINK_CLASS}>
              {t("home.allProblems", { count: items.length })}
            </Link>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {apps.error ? (
            <Alert level="critical" title={t("supervision.unavailable")}>
              {t("supervision.unavailableText")}
            </Alert>
          ) : null}
          {/* Pourquoi le dire : sans le flux, une liste courte ou vide ne prouve pas que tout va bien. */}
          {stream.status === "disconnected" ? (
            <Alert level="warning" title={t("events.disconnected")}>
              {t("home.feedLost")}
            </Alert>
          ) : null}
          {items.length > 0 ? (
            <ul className="bg-paper divide-line divide-y">
              {items.slice(0, HOME_ANOMALY_ROWS).map((item) => (
                <li key={item.subject}>
                  <AttentionRow item={item} />
                </li>
              ))}
            </ul>
          ) : apps.data ? (
            stream.status === "disconnected" ? null : (
              <p className="bg-paper flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 text-sm">
                <StatusBadge level="ok" label={t("home.nothing")} />
                <span className="text-muted">{t("home.nothingText")}</span>
              </p>
            )
          ) : apps.error ? null : (
            <Loading label={t("supervision.loadingNow")} />
          )}
        </div>
      </Panel>
    </>
  );
}

// Ligne d'un problème : gravité, sujet et cause, ancienneté ; mêmes colonnes que les chiffres du dessus.
function AttentionRow({ item }: { item: AttentionItem }) {
  const { locale } = useI18n();
  return (
    <div className="grid items-center gap-x-4 gap-y-1 py-3.5 text-sm lg:grid-cols-4">
      <div className="px-5">
        <StatusBadge level={item.severity} />
      </div>
      <div className="min-w-0 px-5 lg:col-span-2">
        <p className="font-semibold break-words">
          {item.path ? (
            <Link
              href={item.path}
              className="focus-visible:outline-signal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {item.subject}
            </Link>
          ) : (
            item.subject
          )}
        </p>
        <p className="text-muted break-words">{item.detail}</p>
      </div>
      <time
        dateTime={item.since.toISOString()}
        title={formatExactDate(item.since, locale)}
        className="text-muted px-5"
      >
        {formatRelativeTime(item.since, new Date(), locale)}
      </time>
    </div>
  );
}
