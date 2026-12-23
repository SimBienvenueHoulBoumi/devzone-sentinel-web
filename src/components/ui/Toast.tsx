"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "@/i18n/provider";
import { TONE_META, type StatusLevel } from "./tones";

// Niveaux possibles d'une notification ; les mêmes que pour les alertes, sans « inconnu ».
export type ToastTone = Exclude<StatusLevel, "unknown">;

// Contenu d'une notification demandée par le code appelant.
export interface ToastOptions {
  tone: ToastTone;
  title: string;
  message?: string;
}

// Notification affichée : contenu plus identifiant interne pour la fermer.
interface ToastItem extends ToastOptions {
  id: number;
}

// Contrat du contexte : demander une notification, ou la fermer.
interface ToastContextValue {
  notify: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

// Contexte interne ; l'accès passe par useToast pour garantir la présence du fournisseur.
const ToastContext = createContext<ToastContextValue | null>(null);

// Délai avant disparition des notifications de succès et d'information.
export const AUTO_DISMISS_MS = 5000;

// Seuls les succès et les informations disparaissent seuls ; avertissements et erreurs restent jusqu'à fermeture.
// Pourquoi : un message d'erreur qui disparaît peut être manqué, et l'utilisateur doit pouvoir le lire et le signaler.
export function autoDismisses(tone: ToastTone): boolean {
  return tone === "ok" || tone === "info";
}

// Fournisseur des notifications : gère la pile et rend la zone annoncée aux lecteurs d'écran.
// Pourquoi une zone aria-live toujours présente : une région ajoutée au même moment que le message n'est pas toujours annoncée.
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  // Pourquoi useCallback : les notifications ne se rafraîchissent pas à chaque rendu du fournisseur.
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((current) => [...current, { ...options, id }]);
    return id;
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label={t("common.notifications")}
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Props d'une carte de notification : son contenu et la fonction de fermeture.
interface ToastCardProps {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}

// Carte d'une notification : disparaît seule pour les succès et infos, reste sinon.
// Pourquoi le minuteur est dans un effet : il est annulé dès que la carte se démonte, pour éviter une fermeture fantôme.
function ToastCard({ toast, onDismiss }: ToastCardProps) {
  const { t } = useI18n();
  const { id, tone, title, message } = toast;

  useEffect(() => {
    if (!autoDismisses(tone)) {
      return;
    }
    const timer = setTimeout(() => onDismiss(id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [id, tone, onDismiss]);

  const meta = TONE_META[tone];
  const Icon = meta.icon;
  return (
    <div
      role={tone === "critical" || tone === "warning" ? "alert" : "status"}
      className={`border-line bg-paper text-graphite motion-safe:animate-toast-in pointer-events-auto flex items-start gap-3 rounded-md border border-l-4 p-4 shadow-lg ${meta.accentClass}`}
    >
      <Icon
        aria-hidden="true"
        size={20}
        className={`mt-0.5 shrink-0 ${meta.iconClass}`}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          <span className="sr-only">
            {t("tone.prefix", { tone: t(meta.labelKey) })}
          </span>
          {title}
        </p>
        {message ? <p className="mt-1 text-sm">{message}</p> : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label={t("common.closeNotification")}
        className="text-muted hover:bg-mist hover:text-graphite focus-visible:outline-signal rounded-md p-1 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <X aria-hidden="true" size={16} />
      </button>
    </div>
  );
}

// Accès au système de notifications depuis un composant client ; erreur explicite hors du fournisseur.
// Pourquoi lever une erreur : sans fournisseur, une notification disparaîtrait en silence.
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider.");
  }
  return context;
}
