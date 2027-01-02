// Ajoute le cluster à lire au chemin d'une route de supervision ; sans lui, l'API montre celui de la console.
export function clusterPath(path: string, cluster: string): string {
  if (!cluster) {
    return path;
  }
  return `${path}${path.includes("?") ? "&" : "?"}cluster=${encodeURIComponent(cluster)}`;
}
