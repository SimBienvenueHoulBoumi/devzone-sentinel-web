import { Button } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { formatTime } from "./format";

// Props de l'en-tête : titre de la page, moment de la dernière mise à jour et action d'actualisation.
export interface SupervisionHeaderProps {
  title: string;
  updatedAt: Date | null;
  onRefresh: () => void;
}

// En-tête d'une page de supervision : titre, heure de la dernière mise à jour, bouton « Actualiser ».
// Pourquoi l'heure affichée : l'opérateur doit savoir si ce qu'il voit est récent, sans deviner.
export function SupervisionHeader({
  title,
  updatedAt,
  onRefresh,
}: SupervisionHeaderProps) {
  const { t, locale } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        <p className="text-muted mt-1 text-sm">
          {updatedAt ? (
            <>
              {t("supervision.updatedAt")}{" "}
              <time dateTime={updatedAt.toISOString()}>
                {formatTime(updatedAt, locale)}
              </time>
            </>
          ) : (
            t("supervision.loadingNow")
          )}
        </p>
      </div>
      <Button variant="secondary" onClick={onRefresh}>
        {t("supervision.refresh")}
      </Button>
    </div>
  );
}
