import {
  BadgeCheck,
  Box,
  Building2,
  ChartSpline,
  CodeXml,
  Container,
  Database,
  Fingerprint,
  GitBranch,
  LogIn,
  Package,
  ShieldCheck,
  Signpost,
  type LucideIcon,
} from "lucide-react";

// Symbole d'un service d'après ce qu'il fait, jamais d'après son logo : ces logos appartiennent à leurs éditeurs.
const SYMBOLS: readonly [string, LucideIcon][] = [
  ["gitlab", CodeXml],
  ["nexus", Package],
  ["grafana", ChartSpline],
  ["monitoring", ChartSpline],
  ["argo", GitBranch],
  ["harbor", Container],
  ["zitadel", Fingerprint],
  ["sso", LogIn],
  ["cert-manager", BadgeCheck],
  ["cloudnative-pg", Database],
  ["traefik", Signpost],
  ["kyverno", ShieldCheck],
  ["operator", Building2],
];

// Symbole dessiné d'un service ; un service inconnu reçoit une boîte. Décoratif : le nom est écrit à côté.
export function ServiceSymbol({ name }: { name: string }) {
  const key = name.toLowerCase();
  const Icon = SYMBOLS.find(([part]) => key.includes(part))?.[1] ?? Box;
  return (
    <Icon
      aria-hidden="true"
      size={28}
      strokeWidth={1.75}
      className="text-signal-strong shrink-0"
    />
  );
}
