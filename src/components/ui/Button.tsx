import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Variantes d'action : principale, secondaire, danger (action destructive) et discrète.
export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

// Tailles disponibles : md par défaut, sm pour les barres d'outils denses.
export type ButtonSize = "sm" | "md";

// Props du bouton : celles d'un bouton HTML, plus la variante, la taille et l'état de chargement.
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: ReactNode;
}

// Classes par variante ; le fond primaire est la sarcelle foncée, qui tient le contraste AA avec du texte blanc.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-signal-strong text-paper hover:bg-lagoon",
  secondary:
    "bg-paper text-signal-strong ring-1 ring-inset ring-signal-strong hover:bg-signal-strong hover:text-paper",
  danger: "bg-critical text-paper hover:opacity-90",
  ghost: "text-graphite hover:bg-line/50",
};

// Classes de taille : la zone cliquable reste au-dessus de 32 px en taille sm.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-9 px-4 text-sm",
};

// Bouton d'action. En chargement il reste visible, désactivé, annoncé comme occupé (aria-busy) et garde son libellé.
// Pourquoi type="button" par défaut : un bouton dans un formulaire ne doit pas le soumettre par accident.
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`focus-visible:outline-signal inline-flex items-center justify-center gap-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {loading ? (
        <Loader2
          aria-hidden="true"
          size={16}
          className="motion-safe:animate-spin"
        />
      ) : null}
      {children}
    </button>
  );
}
