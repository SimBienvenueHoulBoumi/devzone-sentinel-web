import { notFound } from "next/navigation";

// Toute adresse inconnue répond la page introuvable de la langue courante, dans la coque de la console.
export default function UnknownPage() {
  notFound();
}
