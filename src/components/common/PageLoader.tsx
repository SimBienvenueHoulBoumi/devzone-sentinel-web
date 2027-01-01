"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";

// Attente avant d'afficher : une page qui arrive aussitôt ne doit pas faire clignoter l'écran.
export const LOADER_DELAY_MS = 150;
// Au-delà, le départ n'a pas eu lieu (téléchargement, navigation annulée) : la page reste utilisable.
export const LOADER_LIMIT_MS = 20_000;

// Vrai si ce clic ouvre une autre page de la console dans cet onglet.
function opensPage(event: MouseEvent): boolean {
  const link =
    event.target instanceof Element ? event.target.closest("a") : null;
  return (
    link !== null &&
    link.href !== "" &&
    (link.target === "" || link.target === "_self") &&
    !link.hasAttribute("download") &&
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
    link.origin === window.location.origin &&
    link.pathname !== window.location.pathname
  );
}

// Loader plein écran pendant qu'une page s'ouvre ou se recharge (actualisation, langue, session refaite).
// Pourquoi écouter le document : tout lien et tout rechargement en profitent, sans rien ajouter à chacun.
export function PageLoader() {
  const { t } = useI18n();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let delay: ReturnType<typeof setTimeout> | undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(delay);
      clearTimeout(limit);
      setVisible(false);
    };
    const show = () => {
      clearTimeout(delay);
      clearTimeout(limit);
      delay = setTimeout(() => setVisible(true), LOADER_DELAY_MS);
      limit = setTimeout(hide, LOADER_LIMIT_MS);
    };
    const onClick = (event: MouseEvent) => {
      if (opensPage(event)) {
        show();
      }
    };
    document.addEventListener("click", onClick);
    window.addEventListener("beforeunload", show);
    // Retour arrière : le navigateur rend la page telle qu'elle était, loader compris.
    window.addEventListener("pageshow", hide);
    // La nouvelle page est là : son adresse a changé, l'effet est refait.
    return () => {
      hide();
      document.removeEventListener("click", onClick);
      window.removeEventListener("beforeunload", show);
      window.removeEventListener("pageshow", hide);
    };
  }, [pathname]);

  return visible ? (
    <div
      role="status"
      className="bg-shell/75 fade-in fixed inset-0 z-50 flex items-center justify-center"
    >
      <p className="bg-paper flex items-center gap-3 px-5 py-4 font-semibold shadow-lg">
        <Loader2
          aria-hidden="true"
          size={20}
          className="text-signal-strong motion-safe:animate-spin"
        />
        {t("common.loading")}
      </p>
    </div>
  ) : null;
}
