import { TEXT_LINK_CLASS } from "@/components/ui";
import Link from "next/link";
import { appSubjectPath } from "./app-links";

// Sujet d'un événement : un lien vers la page de l'application quand il en désigne une, un texte sinon.
// Pourquoi un lien seulement pour une application : un nœud ou une sonde n'a pas de page de détail.
export function EventSubject({ subject }: { subject: string }) {
  const path = appSubjectPath(subject);
  if (path === null) {
    return <>{subject}</>;
  }
  return (
    <Link href={path} className={TEXT_LINK_CLASS}>
      {subject}
    </Link>
  );
}
