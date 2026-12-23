import type { StatusLevel } from "@/components/ui";
import type { Translator } from "@/i18n";
import type { PlatformStatus } from "@/models";

// Correspondance entre l'état de la plateforme et le niveau visuel de la pastille.
// « unknown » n'a pas de pastille : rien n'est affiché pour un utilisateur sans droit de supervision.
export const PLATFORM_TONE: Record<
  Exclude<PlatformStatus["level"], "unknown">,
  StatusLevel
> = {
  healthy: "ok",
  warning: "warning",
  critical: "critical",
};

// Libellé de la pastille globale, avec le décompte quand il est connu.
// Pourquoi le décompte : « 2/9 en défaut » donne l'ampleur sans ouvrir la supervision.
export function platformLabel(
  platform: PlatformStatus,
  t: Translator["t"],
): string {
  if (platform.level === "healthy") {
    return t("platform.healthy");
  }
  const label = t(
    platform.level === "warning" ? "platform.warning" : "platform.critical",
  );
  return platform.total > 0
    ? t("platform.counts", {
        label,
        unhealthy: platform.unhealthyCount,
        total: platform.total,
      })
    : label;
}
