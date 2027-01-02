"use client";

import { X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Sélecteur des éléments atteignables au clavier, utilisé pour piéger le focus dans la boîte.
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

// Liste les éléments atteignables dans un conteneur, dans l'ordre de tabulation.
// Pourquoi exclure tabindex="-1" : ces éléments sont volontairement hors de la séquence de tabulation.
function getFocusables(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  );
}

// Props de la boîte de dialogue commune : position, titre annoncé et fermeture.
export interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  variant: "center" | "side";
  // Boîte plus large, pour des commandes ou des adresses à lire sans coupure.
  wide?: boolean;
  children: ReactNode;
}

// Boîte de dialogue accessible, base commune de la modale et du panneau latéral.
// Pourquoi un dialogue maison plutôt que <dialog> : le focus doit être piégé et rendu de façon identique
// sur tous les navigateurs ; le contrat ARIA reste celui d'une modale (aria-modal, aria-labelledby).
export function Dialog({
  open,
  title,
  onClose,
  variant,
  wide = false,
  children,
}: DialogProps) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Pourquoi une référence : l'écouteur clavier reste installé pendant toute l'ouverture sans être recréé à chaque rendu.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    // Pourquoi mémoriser l'élément actif : à la fermeture, le focus revient exactement là où l'utilisateur l'avait.
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const firstFocusable = panel ? getFocusables(panel)[0] : undefined;
    (firstFocusable ?? panel)?.focus();

    // Pourquoi intercepter Tab sur le document : le focus ne doit jamais sortir de la boîte tant qu'elle est ouverte.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) {
        return;
      }
      const items = getFocusables(panel);
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      // Pourquoi « outside » : si le focus a quitté la boîte (clic externe), on le ramène au bord voulu.
      const outside = !active || !panel.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [open]);

  // Pourquoi « document » : une boîte ne s'ouvre qu'après une action, donc jamais au rendu serveur.
  if (!open || typeof document === "undefined") {
    return null;
  }

  const placement =
    variant === "center"
      ? "items-center justify-center p-4"
      : "items-stretch justify-end";
  const panelSize =
    variant === "center"
      ? `max-h-[90vh] w-full rounded-xl motion-safe:animate-dialog-in ${wide ? "max-w-4xl" : "max-w-xl"}`
      : "h-full w-full max-w-md";

  // Pourquoi un portail vers body : rendue dans un panneau, la boîte resterait prise dans sa couche et passerait
  // sous la barre du haut quand ce panneau monte au premier plan (survol).
  return createPortal(
    <div className={`fixed inset-0 z-50 flex ${placement}`}>
      {/* Le fond est décoratif : il ne reçoit pas le focus et n'est pas annoncé. */}
      <div aria-hidden="true" className="bg-graphite/60 absolute inset-0" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-paper relative flex flex-col shadow-xl focus:outline-none ${panelSize}`}
      >
        <div className="bg-lagoon text-paper flex items-center justify-between gap-4 px-6 py-4">
          <h2 id={titleId} className="font-display text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label={t("common.close")}
            className="text-lagoon-ink hover:bg-lagoon-hover hover:text-paper focus-visible:outline-beacon p-1 focus-visible:outline-2"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
