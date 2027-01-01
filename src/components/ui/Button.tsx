import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Variantes d'action : principale, secondaire, danger (action destructive) et lien (un nom qui ouvre son détail).
export type ButtonVariant = "primary" | "secondary" | "danger" | "link";

// Tailles disponibles : md par défaut, sm pour les barres d'outils denses.
export type ButtonSize = "sm" | "md";

// Props du bouton : celles d'un bouton HTML, plus la variante, la taille et l'état de chargement.
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: ReactNode;
}

// Le survol ne répond que si le bouton est actif : un bouton désactivé qui réagit semble cliquable.
// Classes par variante ; le fond primaire est la sarcelle foncée, qui tient le contraste AA avec du texte blanc.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-signal-strong text-paper enabled:hover:bg-lagoon",
  secondary:
    "bg-paper text-signal-strong ring-1 ring-inset ring-signal-strong enabled:hover:bg-signal-strong enabled:hover:text-paper",
  danger: "bg-critical text-paper enabled:hover:opacity-90",
  link: "text-signal-strong underline-offset-4 enabled:hover:text-lagoon enabled:hover:underline",
};

// Gris neutre d'un bouton qu'on ne peut pas utiliser, le même pour toutes les variantes. Pourquoi pas une transparence :
// la couleur de l'action restait visible, et le bouton semblait encore cliquable.
const OFF_CLASSES =
  "disabled:bg-line disabled:text-muted disabled:ring-transparent";

// Classes de taille : la zone cliquable reste au-dessus de 32 px en taille sm.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 text-sm",
  md: "h-9 text-sm",
};

// Marges par taille ; un nom cliquable n'en a pas, il reste aligné avec le texte de sa colonne.
const PADDING_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3",
  md: "px-4",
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
      className={`focus-visible:outline-signal inline-flex items-center justify-center gap-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${VARIANT_CLASSES[variant]} ${variant === "link" ? "disabled:text-muted" : OFF_CLASSES} ${SIZE_CLASSES[size]} ${variant === "link" ? "" : PADDING_CLASSES[size]} ${className}`}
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
