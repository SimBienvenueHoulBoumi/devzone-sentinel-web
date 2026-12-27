// Versions de la plateforme (GET /api/updates, superadmin) : en service, disponible, mise à jour possible.
export interface UpdateComponent {
  current: string;
  available: string;
  update: boolean;
}

// Agent d'un cluster enregistré ; une mise à jour n'est proposée que s'il est connecté.
export interface AgentUpdate extends UpdateComponent {
  clusterId: string;
  cluster: string;
  connected: boolean;
}

// État des versions ; available est vrai si au moins une pièce a une version plus récente.
export interface UpdatesStatus {
  console: UpdateComponent;
  web: UpdateComponent;
  agents: AgentUpdate[];
  available: boolean;
}

// Résumé d'une mise à jour lancée (POST /api/updates).
export interface UpdateResult {
  agents: number;
  web: boolean;
  console: boolean;
}
