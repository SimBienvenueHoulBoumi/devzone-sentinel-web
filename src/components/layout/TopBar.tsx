import { Bell, Menu, Search, UserRound } from "lucide-react";
import { useId } from "react";
import { StatusBadge, type StatusLevel } from "@/components/ui";
import type { PlatformStatus } from "@/models";
import type { NavRights } from "./navigation";

// Props de la barre haute : pastille globale, requête de recherche courante, droits, ouverture du tiroir mobile.
export interface TopBarProps {
  platform: PlatformStatus;
  defaultQuery: string;
  rights: NavRights;
  // Absent : pas de bouton de menu (cas où la navigation n'est jamais en tiroir).
  onOpenNav?: () => void;
}

// Correspondance entre l'état de la plateforme et le niveau visuel de la pastille.
// « unknown » n'a pas de pastille : rien n'est affiché pour un utilisateur sans droit de supervision.
const PLATFORM_TONE: Record<
  Exclude<PlatformStatus["level"], "unknown">,
  StatusLevel
> = {
  healthy: "ok",
  warning: "warning",
  critical: "critical",
};

// Libellé de la pastille globale, avec le décompte quand il est connu.
// Pourquoi le décompte : « 2/9 en défaut » donne l'ampleur sans ouvrir la supervision.
function platformLabel(platform: PlatformStatus): string {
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

// Barre haute commune : marque, portée, recherche des services, pastille globale, notifications et compte.
// Pourquoi pas d'état ici : la recherche passe par un formulaire GET, donc l'interface reste sans JavaScript pour cette partie.
export function TopBar({
  platform,
  defaultQuery,
  rights,
  onOpenNav,
}: TopBarProps) {
  const scopeId = useId();
  const searchId = useId();

  return (
    <header className="bg-lagoon text-paper sticky top-0 z-30 flex h-14 items-center gap-3 px-3 md:px-4">
      {onOpenNav ? (
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Ouvrir la navigation"
          className="hover:bg-paper/10 focus-visible:outline-signal rounded-md p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 md:hidden"
        >
          <Menu aria-hidden="true" size={20} />
        </button>
      ) : null}
      <span className="text-lg font-semibold tracking-tight">devzone</span>

      <label htmlFor={scopeId} className="sr-only">
        Portée
      </label>
      <select
        id={scopeId}
        defaultValue="local"
        className="bg-paper text-graphite hidden h-8 rounded-md px-2 text-sm sm:block"
      >
        <option value="local">Cluster local</option>
      </select>

      <form
        role="search"
        action="/"
        method="get"
        className="ml-auto flex max-w-md min-w-0 flex-1 items-center"
      >
        <label htmlFor={searchId} className="sr-only">
          Rechercher un service
        </label>
        <input
          id={searchId}
          type="search"
          name="q"
          defaultValue={defaultQuery}
          placeholder="Rechercher un service"
          className="bg-paper text-graphite placeholder:text-muted focus-visible:outline-signal h-8 w-full min-w-0 rounded-l-md px-3 text-sm focus-visible:outline-2"
        />
        <button
          type="submit"
          aria-label="Rechercher"
          className="bg-signal-strong text-paper focus-visible:outline-signal flex h-8 items-center rounded-r-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Search aria-hidden="true" size={16} />
        </button>
      </form>

      {platform.level !== "unknown" ? (
        <>
          {/* Élément signature : version complète sur grand écran, icône seule (mot lu par les lecteurs d'écran) ailleurs */}
          <div className="hidden lg:block">
            <StatusBadge
              level={PLATFORM_TONE[platform.level]}
              label={platformLabel(platform)}
            />
          </div>
          <div className="lg:hidden">
            <StatusBadge
              compact
              level={PLATFORM_TONE[platform.level]}
              label={platformLabel(platform)}
            />
          </div>
        </>
      ) : null}

      <button
        type="button"
        disabled
        aria-label="Notifications : aucune pour le moment"
        className="text-paper/60 rounded-md p-1.5"
      >
        <Bell aria-hidden="true" size={20} />
      </button>

      <details className="relative">
        <summary className="hover:bg-paper/10 focus-visible:outline-signal flex cursor-pointer list-none items-center gap-2 rounded-md p-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          <UserRound aria-hidden="true" size={20} />
          <span className="sr-only">Compte et droits</span>
        </summary>
        <div className="border-line bg-paper text-graphite absolute right-0 z-40 mt-2 w-64 rounded-md border p-4 text-sm shadow-lg">
          <p className="font-semibold">Droits de cette session</p>
          <ul className="mt-2 flex flex-col gap-1">
            <li>Portail : {rights.canPortal ? "accordé" : "refusé"}</li>
            <li>
              Supervision : {rights.canSupervise ? "accordée" : "refusée"}
            </li>
          </ul>
        </div>
      </details>
    </header>
  );
}
