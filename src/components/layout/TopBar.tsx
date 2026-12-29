import Link from "next/link";
import { Bell, Menu, Search, UserRound } from "lucide-react";
import { useId } from "react";
import { StatusBadge } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { Brand } from "./Brand";
import { LanguageSwitcher } from "./LanguageSwitcher";
import type { PlatformStatus } from "@/models";
import type { NavRights } from "./navigation";
import { PLATFORM_TONE, platformLabel } from "./platform-status";

// Props de la barre haute : pastille globale, requête de recherche courante, droits, ouverture du tiroir mobile.
export interface TopBarProps {
  platform: PlatformStatus;
  defaultQuery: string;
  rights: NavRights;
  // Absent : pas de bouton de menu (cas où la navigation n'est jamais en tiroir).
  onOpenNav?: () => void;
}

// Première ligne du bandeau : marque, portée, recherche des services, pastille globale, notifications et compte.
// Pourquoi pas d'état ici : la recherche passe par un formulaire GET, donc l'interface reste sans JavaScript pour cette partie.
export function TopBar({
  platform,
  defaultQuery,
  rights,
  onOpenNav,
}: TopBarProps) {
  const { t } = useI18n();
  const scopeId = useId();
  const searchId = useId();

  return (
    <div className="flex h-15 items-center gap-2 sm:gap-4">
      {onOpenNav ? (
        <button
          type="button"
          onClick={onOpenNav}
          aria-label={t("nav.open")}
          className="hover:bg-lagoon-hover focus-visible:outline-beacon p-1.5 focus-visible:outline-2 lg:hidden"
        >
          <Menu aria-hidden="true" size={20} />
        </button>
      ) : null}
      <Brand />

      <label htmlFor={scopeId} className="sr-only">
        {t("topbar.scope")}
      </label>
      <select
        id={scopeId}
        defaultValue="local"
        className="border-paper/25 bg-lagoon text-lagoon-ink focus-visible:outline-beacon hidden h-6 border-l pl-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 sm:block"
      >
        <option value="local">{t("topbar.localCluster")}</option>
      </select>

      <form
        role="search"
        action="/services"
        method="get"
        className="bg-lagoon-hover ml-auto hidden max-w-xs min-w-0 flex-1 items-center sm:flex"
      >
        <label htmlFor={searchId} className="sr-only">
          {t("topbar.search")}
        </label>
        <input
          id={searchId}
          type="search"
          name="q"
          defaultValue={defaultQuery}
          placeholder={t("topbar.search")}
          className="placeholder:text-lagoon-ink text-paper focus-visible:outline-beacon h-9 w-full min-w-0 px-3 text-sm focus-visible:outline-2"
        />
        <button
          type="submit"
          aria-label={t("topbar.searchSubmit")}
          className="text-lagoon-ink hover:text-paper focus-visible:outline-beacon flex h-9 items-center px-3 focus-visible:outline-2"
        >
          <Search aria-hidden="true" size={16} />
        </button>
      </form>

      {/* Petit écran : la barre n'a pas la place d'un champ ; l'icône mène à la recherche de la page Services. */}
      <Link
        href="/services"
        aria-label={t("topbar.search")}
        className="hover:bg-lagoon-hover focus-visible:outline-beacon ml-auto p-1.5 focus-visible:outline-2 sm:hidden"
      >
        <Search aria-hidden="true" size={20} />
      </Link>

      {platform.level !== "unknown" ? (
        <>
          {/* Élément signature : version complète sur grand écran, icône seule (mot lu par les lecteurs d'écran) ailleurs */}
          <div className="bg-paper hidden h-9 items-center px-3 lg:flex">
            <StatusBadge
              level={PLATFORM_TONE[platform.level]}
              label={platformLabel(platform, t)}
            />
          </div>
          <div className="bg-paper flex size-9 items-center justify-center lg:hidden">
            <StatusBadge
              compact
              level={PLATFORM_TONE[platform.level]}
              label={platformLabel(platform, t)}
            />
          </div>
        </>
      ) : null}

      <LanguageSwitcher />
      <button
        type="button"
        disabled
        aria-label={t("topbar.notifications")}
        className="text-lagoon-ink hidden p-1.5 opacity-60 sm:block"
      >
        <Bell aria-hidden="true" size={20} />
      </button>

      <details className="relative">
        <summary className="bg-beacon text-graphite focus-visible:outline-paper flex size-9 cursor-pointer list-none items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          <UserRound aria-hidden="true" size={18} />
          <span className="sr-only">{t("topbar.account")}</span>
        </summary>
        <div className="border-beacon bg-paper text-graphite absolute right-0 z-40 mt-2 w-64 border-t-4 p-4 text-sm shadow-lg">
          <p className="font-semibold">{t("topbar.rightsTitle")}</p>
          <ul className="mt-2 flex flex-col gap-1">
            <li>
              {t("topbar.servicesRight", {
                state: t(
                  rights.canPortal ? "topbar.grantedM" : "topbar.deniedM",
                ),
              })}
            </li>
            <li>
              {t("topbar.supervisionRight", {
                state: t(
                  rights.canSupervise ? "topbar.grantedF" : "topbar.deniedF",
                ),
              })}
            </li>
          </ul>
        </div>
      </details>
    </div>
  );
}
