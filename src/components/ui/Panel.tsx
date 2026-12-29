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
      className="border-line bg-paper fade-in relative rounded-lg border focus-within:z-10 hover:z-10"
    >
      <div className="border-line flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5">
        <h2 id={titleId} className="font-display text-base font-semibold">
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
