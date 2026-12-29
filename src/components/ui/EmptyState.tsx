import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// Props de l'état vide : un titre, une explication facultative, une action facultative et une icône décorative.
export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}

// État vide : dit ce qui manque et, si possible, comment en sortir.
// Pourquoi une icône décorative : le titre porte seul le sens, l'icône ne doit pas être annoncée.
export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {Icon ? (
        <span className="bg-signal-soft flex size-12 items-center justify-center rounded-full">
          <Icon aria-hidden="true" size={24} className="text-signal-strong" />
        </span>
      ) : null}
      <p className="text-base font-semibold">{title}</p>
      {description ? (
        <p className="text-muted max-w-md text-sm">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
