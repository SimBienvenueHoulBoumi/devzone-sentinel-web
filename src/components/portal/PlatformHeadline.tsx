import { PLATFORM_TONE, platformLabel } from "@/components/layout";
import { TONE_META } from "@/components/ui";
import type { Translator } from "@/i18n";
import type { PlatformStatus } from "@/models";

// Props du constat d'accueil : état global connu et traducteur (composant serveur, sans hook).
export interface PlatformHeadlineProps {
  platform: PlatformStatus & {
    level: Exclude<PlatformStatus["level"], "unknown">;
  };
  t: Translator["t"];
}

// Constat de l'accueil : l'état de la plateforme dit en grand, avec son icône, sous un filet de la couleur de son niveau.
// Pourquoi une région titrée : les lecteurs d'écran retrouvent « État de la plateforme » comme avant.
export function PlatformHeadline({ platform, t }: PlatformHeadlineProps) {
  const meta = TONE_META[PLATFORM_TONE[platform.level]];
  const Icon = meta.icon;
  return (
    <section
      aria-labelledby="platform-state"
      className={`bg-paper flex flex-col gap-1 border-t-4 px-5 py-4 ${meta.ruleClass}`}
    >
      <h2 id="platform-state" className="text-muted text-sm font-medium">
        {t("home.platformState")}
      </h2>
      <p className="font-display flex items-center gap-3 text-2xl font-bold">
        <Icon
          aria-hidden="true"
          size={28}
          className={`${meta.iconClass} shrink-0`}
        />
        {platformLabel(platform, t)}
      </p>
    </section>
  );
}
