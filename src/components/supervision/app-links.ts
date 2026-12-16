// Liens vers la page de détail d'une application : fonctions pures, sans réseau ni React.

// Chemin de la page de détail d'une application ; chaque segment est encodé pour rester une seule portion d'URL.
// Pourquoi encodeURIComponent : un nom inattendu ne doit jamais casser le chemin ni changer de route.
export function appDetailPath(namespace: string, name: string): string {
  return `/supervision/applications/${encodeURIComponent(namespace)}/${encodeURIComponent(name)}`;
}

// Chemin de la page de détail quand un sujet désigne une application (« namespace/nom »), sinon null.
// Pourquoi le « / » comme critère : un nœud ou le sujet d'une sonde n'en contient jamais, seule une application en a un.
export function appSubjectPath(subject: string): string | null {
  const separator = subject.indexOf("/");
  if (separator <= 0 || separator === subject.length - 1) {
    return null;
  }
  return appDetailPath(
    subject.slice(0, separator),
    subject.slice(separator + 1),
  );
}
