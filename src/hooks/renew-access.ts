// Adresse qui refait la connexion avec les droits du moment, puis revient ici. Sans mot de passe tant que la session
// d'identité est ouverte. null hors https : pas de connexion unique devant la console (développement).
export function renewalUrl(here: string): string | null {
  const url = new URL(here);
  return url.protocol === "https:"
    ? `https://auth.${url.host}/oauth2/start?rd=${encodeURIComponent(here)}`
    : null;
}

// Relit les droits de l'utilisateur. Pourquoi : la session garde ceux du jour de la connexion ; un accès donné depuis
// ne s'y voit pas, et la porte des services lit cette même session.
export function renewAccess(): void {
  const url = renewalUrl(window.location.href);
  if (url) {
    window.location.assign(url);
  } else {
    window.location.reload();
  }
}
