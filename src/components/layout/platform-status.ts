import type { StatusLevel } from "@/components/ui";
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
export function platformLabel(platform: PlatformStatus): string {
  const counts =
    platform.total > 0
      ? ` (${platform.unhealthyCount}/${platform.total} en défaut)`
      : "";
  if (platform.level === "healthy") {
    return "Plateforme saine";
  }
  if (platform.level === "warning") {
    return `Plateforme dégradée${counts}`;
  }
  return `Plateforme critique${counts}`;
}
