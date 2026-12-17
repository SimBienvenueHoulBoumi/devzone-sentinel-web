import type { StatusLevel } from "@/components/ui";
import type { ClusterNode, ClusterStatus } from "@/models";

// Seuil sous lequel le dernier contact est dit « à l'instant » : un agent qui vient de répondre n'a pas besoin d'un compte.
const INSTANT_THRESHOLD_SECONDS = 5;

// Présentation d'un état de cluster : niveau de la pastille, libellé et rang de tri (les états à risque d'abord).
export interface ClusterStatusView {
  level: StatusLevel;
  label: string;
  rank: number;
}

// Présentation des trois états d'un cluster, selon le contrat de l'API.
// Pourquoi « En attente » est informatif et non en alerte : le cluster n'a pas encore eu le temps de se connecter.
const STATUS_VIEWS: Record<ClusterStatus, ClusterStatusView> = {
  unreachable: { level: "critical", label: "Injoignable", rank: 0 },
  pending: { level: "info", label: "En attente", rank: 1 },
  connected: { level: "ok", label: "Connecté", rank: 2 },
};

// Présentation d'un état de cluster (pastille et tri).
export function clusterStatusView(status: ClusterStatus): ClusterStatusView {
  return STATUS_VIEWS[status];
}

// Date du dernier contact en millisecondes, ou null s'il est absent ou illisible.
// Pourquoi une valeur nulle plutôt qu'un zéro : « jamais vu » ne doit pas ressembler à « 1970 ».
export function parseLastSeen(lastSeen: string | null): number | null {
  if (lastSeen === null) {
    return null;
  }
  const time = Date.parse(lastSeen);
  return Number.isNaN(time) ? null : time;
}

// Durée depuis le dernier contact, en français court (« il y a 12 s », « il y a 3 min »).
// Pourquoi ce format court et non Intl : le tableau doit tenir dans une cellule et se lire d'un coup d'œil.
// Pourquoi « jamais » : un cluster sans contact n'a pas de durée à afficher.
// Pourquoi « à l'instant » sous 5 s ou dans le futur : un léger décalage d'horloge ne doit pas produire une durée négative.
export function formatLastSeen(lastSeen: string | null, now: Date): string {
  const seen = parseLastSeen(lastSeen);
  if (seen === null) {
    return "jamais";
  }
  const seconds = Math.floor((now.getTime() - seen) / 1000);
  if (seconds < INSTANT_THRESHOLD_SECONDS) {
    return "à l'instant";
  }
  if (seconds < 60) {
    return `il y a ${seconds} s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `il y a ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `il y a ${hours} h`;
  }
  return `il y a ${Math.floor(hours / 24)} j`;
}

// Nombre de nœuds prêts sur le total remonté par l'agent.
// Pourquoi ici : le tableau et le panneau de détail doivent compter de la même façon.
export function countReadyNodes(nodes: ClusterNode[]): {
  ready: number;
  total: number;
} {
  return {
    ready: nodes.filter((node) => node.ready).length,
    total: nodes.length,
  };
}
