import { useId, type ReactNode } from "react";

// Props d'un panneau : titre, actions alignées à droite et contenu.
export interface PanelProps {
  title: string;
  actions?: ReactNode;
  // Sans fond : le contenu porte ses propres blocs, posés sur la page (cartes de services).
  bare?: boolean;
  children: ReactNode;
}

// Bloc blanc de contenu regroupé, titré ; la section est reliée à son titre pour les lecteurs d'écran.
// Pourquoi useId : plusieurs panneaux peuvent coexister sur une page sans identifiant en double.
export function Panel({ title, actions, bare = false, children }: PanelProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`fade-in relative focus-within:z-10 hover:z-10 ${bare ? "" : "bg-paper p-5"}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="font-display text-lg font-bold">
          {title}
        </h2>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {children}
    </section>
  );
}
