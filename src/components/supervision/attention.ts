import type { PlatformEventRecord, SupervisedApp } from "@/models";
import { activeAlerts } from "./active-alerts";
import { unhealthyApps } from "./app-health";
import { appSubjectPath } from "./app-links";
import type { AlertSeverity } from "./service-criticality";

// Problème en cours montré à l'Accueil : une ligne par sujet, quelle que soit la source qui le signale.
export interface AttentionItem {
  subject: string;
  severity: AlertSeverity;
  detail: string;
  since: Date;
  // Page de l'application ; null pour un nœud ou un cluster, qui n'en ont pas.
  path: string | null;
}

// Problèmes à traiter, du plus grave au moins grave, puis du plus récent au plus ancien.
// Pourquoi réunir alertes et applications en erreur : la même panne arrive par les deux, deux lignes en feraient deux.
// Pourquoi garder les deux sources : une application déjà en panne avant la fenêtre du flux n'a plus d'alerte à lire.
export function attentionItems(
  apps: SupervisedApp[],
  events: PlatformEventRecord[],
): AttentionItem[] {
  const items = new Map<string, AttentionItem>();
  // Du plus récent au plus ancien : le premier message lu pour un sujet est le dernier en date.
  for (const alert of activeAlerts(events, Number.POSITIVE_INFINITY)) {
    const severity = alert.severity === "critical" ? "critical" : "warning";
    const known = items.get(alert.subject);
    if (!known) {
      items.set(alert.subject, {
        subject: alert.subject,
        severity,
        detail: alert.message,
        since: alert.time,
        path: appSubjectPath(alert.subject),
      });
      continue;
    }
    known.severity = severity === "critical" ? severity : known.severity;
    known.since = alert.time < known.since ? alert.time : known.since;
  }
  for (const app of unhealthyApps(apps)) {
    const subject = `${app.namespace}/${app.name}`;
    if (!items.has(subject)) {
      items.set(subject, {
        subject,
        severity: "critical",
        detail: app.reason,
        since: app.since,
        path: appSubjectPath(subject),
      });
    }
  }
  return [...items.values()].sort(
    (a, b) =>
      Number(b.severity === "critical") - Number(a.severity === "critical") ||
      b.since.getTime() - a.since.getTime() ||
      a.subject.localeCompare(b.subject),
  );
}
