import { useId, type ReactNode } from "react";

// Props d'un panneau : titre, actions alignées à droite et contenu.
export interface PanelProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

// Carte de contenu regroupé, titrée ; la section est reliée à son titre pour les lecteurs d'écran.
// Pourquoi useId : plusieurs panneaux peuvent coexister sur une page sans identifiant en double.
export function Panel({ title, actions, children }: PanelProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="border-line/80 bg-paper fade-in relative rounded-xl border shadow-[0_1px_2px_rgb(11_61_66/0.04),0_6px_20px_rgb(11_61_66/0.06)] focus-within:z-10 hover:z-10"
    >
      <div className="border-line/70 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <h2
          id={titleId}
          className="flex items-center gap-2.5 text-lg font-semibold"
        >
          {/* Repère décoratif du titre, en corail (accent de la charte). */}
          <span aria-hidden="true" className="bg-coral h-5 w-1 rounded-full" />
          {title}
        </h2>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
