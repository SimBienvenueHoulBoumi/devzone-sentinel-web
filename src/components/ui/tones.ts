import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Info,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { MessageKey } from "@/i18n";

// Niveaux d'état affichables : chacun a un mot, une icône et une couleur ; la couleur seule ne porte jamais l'information.
export type StatusLevel = "ok" | "warning" | "critical" | "info" | "unknown";

// Présentation d'un niveau : libellé par défaut, icône et classes de couleur (listées en entier pour que Tailwind les voie).
export interface ToneMeta {
  // Clé du nom du niveau dans les dictionnaires.
  labelKey: MessageKey;
  icon: LucideIcon;
  iconClass: string;
  accentClass: string;
  // Fond et bordure teintés de la pastille ; le texte reste graphite.
  badgeClass: string;
  // Remplissage d'une barre (jauge, mémoire), toujours accompagné d'un mot ou d'une valeur.
  barClass: string;
}

// Table des niveaux, partagée par la pastille d'état et les alertes pour rester cohérente partout.
// Pourquoi les couleurs d'icône seulement sur fond blanc : le texte reste en graphite, dont le contraste AA est garanti.
export const TONE_META: Record<StatusLevel, ToneMeta> = {
  ok: {
    labelKey: "tone.ok",
    icon: CheckCircle2,
    iconClass: "text-ok",
    accentClass: "border-l-ok",
    badgeClass: "bg-ok-soft border-ok/30",
    barClass: "bg-ok",
  },
  warning: {
    labelKey: "tone.warning",
    icon: AlertTriangle,
    iconClass: "text-warning",
    accentClass: "border-l-warning",
    badgeClass: "bg-warning-soft border-warning/30",
    barClass: "bg-warning",
  },
  critical: {
    labelKey: "tone.critical",
    icon: XCircle,
    iconClass: "text-critical",
    accentClass: "border-l-critical",
    badgeClass: "bg-critical-soft border-critical/30",
    barClass: "bg-critical",
  },
  info: {
    labelKey: "tone.info",
    icon: Info,
    iconClass: "text-info",
    accentClass: "border-l-info",
    badgeClass: "bg-info-soft border-info/30",
    barClass: "bg-info",
  },
  unknown: {
    labelKey: "tone.unknown",
    icon: CircleHelp,
    iconClass: "text-muted",
    accentClass: "border-l-muted",
    badgeClass: "bg-mist border-line",
    barClass: "bg-muted",
  },
};
