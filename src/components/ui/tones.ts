import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Info,
  XCircle,
  type LucideIcon,
} from "lucide-react";

// Niveaux d'état affichables : chacun a un mot, une icône et une couleur ; la couleur seule ne porte jamais l'information.
export type StatusLevel = "ok" | "warning" | "critical" | "info" | "unknown";

// Présentation d'un niveau : libellé par défaut, icône et classes de couleur (listées en entier pour que Tailwind les voie).
export interface ToneMeta {
  label: string;
  icon: LucideIcon;
  iconClass: string;
  accentClass: string;
}

// Table des niveaux, partagée par la pastille d'état et les alertes pour rester cohérente partout.
// Pourquoi les couleurs d'icône seulement sur fond blanc : le texte reste en graphite, dont le contraste AA est garanti.
export const TONE_META: Record<StatusLevel, ToneMeta> = {
  ok: {
    label: "Sain",
    icon: CheckCircle2,
    iconClass: "text-ok",
    accentClass: "border-l-ok",
  },
  warning: {
    label: "Attention",
    icon: AlertTriangle,
    iconClass: "text-warning",
    accentClass: "border-l-warning",
  },
  critical: {
    label: "Critique",
    icon: XCircle,
    iconClass: "text-critical",
    accentClass: "border-l-critical",
  },
  info: {
    label: "Information",
    icon: Info,
    iconClass: "text-info",
    accentClass: "border-l-info",
  },
  unknown: {
    label: "Inconnu",
    icon: CircleHelp,
    iconClass: "text-muted",
    accentClass: "border-l-muted",
  },
};
