// Service du socle prêt à l'emploi sur un cluster connecté, pour la page Services.
export interface BaseService {
  clusterId: string;
  clusterName: string;
  module: string;
  // Adresse interne au cluster ; absente pour un contrôleur sans point d'entrée.
  entry?: string;
}

// Point d'entrée de chaque module du catalogue, tel que ses valeurs Helm l'exposent (devzone-agent).
// Pourquoi en dur : ce sont des adresses de services Kubernetes, pas des textes d'interface.
export const BASE_ENTRY_POINTS: Readonly<Record<string, string>> = {
  traefik: "http://traefik.traefik.svc",
  harbor: "http://harbor.harbor.svc",
};
