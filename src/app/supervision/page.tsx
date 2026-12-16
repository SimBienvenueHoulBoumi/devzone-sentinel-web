import { redirect } from "next/navigation";

// Racine de la supervision : renvoie vers la première rubrique plutôt que de dupliquer une page.
// Pourquoi une redirection et non une page vide : l'URL /supervision reste valide pour les anciens liens.
export default function SupervisionPage() {
  redirect("/supervision/applications");
}
