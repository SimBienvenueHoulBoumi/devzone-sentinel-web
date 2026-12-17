import { Loader2 } from "lucide-react";

// Attente de la connexion de l'agent : annoncée comme état ; l'animation n'est jouée que si l'utilisateur accepte le mouvement.
export function WaitingForAgent() {
  return (
    <div
      role="status"
      className="text-graphite flex items-center gap-3 text-sm"
    >
      <Loader2
        aria-hidden="true"
        size={18}
        className="text-signal-strong motion-safe:animate-spin"
      />
      <span>En attente de l&apos;agent…</span>
    </div>
  );
}
