import type { BaseModule, ModuleProgress } from "./bootstrap";

// Service du socle d'un cluster connecté, pour la page Services.
export interface BaseService {
  clusterId: string;
  clusterName: string;
  module: string;
  // Description du module ; absente s'il n'est pas au catalogue de l'agent.
  about?: BaseModule;
  progress: ModuleProgress;
  // Adresse publique (https) rapportée par l'agent ; absente pour un module sans Ingress.
  url?: string;
}
