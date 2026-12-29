// Adresse comparable : sans barre finale ni paramètres ; une adresse illisible reste telle quelle.
export function sameAddress(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return origin + pathname.replace(/\/+$/, "");
  } catch {
    return url;
  }
}
