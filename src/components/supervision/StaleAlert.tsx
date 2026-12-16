import { Alert } from "@/components/ui";
import { formatRelativeTime } from "./format";

// Props de l'alerte de données anciennes : moment de la dernière réception réussie.
export interface StaleAlertProps {
  updatedAt: Date;
}

// Alerte affichée quand une actualisation échoue alors que des données anciennes restent à l'écran.
// Pourquoi l'âge affiché : l'opérateur sait exactement à quel point ce qu'il lit peut être dépassé.
export function StaleAlert({ updatedAt }: StaleAlertProps) {
  // Pourquoi « maintenant » ici : la date relative se recalcule à chaque rendu.
  const now = new Date();
  return (
    <Alert level="warning" title="Données non actualisées">
      Dernière mise à jour {formatRelativeTime(updatedAt, now)}. La prochaine
      tentative a lieu automatiquement.
    </Alert>
  );
}
