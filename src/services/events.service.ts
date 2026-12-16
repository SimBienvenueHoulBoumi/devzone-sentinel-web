import {
  appRef,
  type PlatformEvent,
  type PlatformEventRecord,
  type StreamStatus,
} from "@/models";
import {
  createBrowserApiClient,
  openEventSource,
  type ApiClient,
} from "@/services/http";

// Nombre d'événements demandés à l'ouverture : de quoi remplir le fil sans charger tout l'historique.
export const DEFAULT_EVENTS_LIMIT = 200;

// Chemin du flux temps réel, sur la même origine : le proxy amont authentifie la requête.
const EVENTS_STREAM_PATH = "/api/events/stream";

// Convertit la date RFC 3339 d'un événement en Date ; l'ordre reçu (du plus récent au plus ancien) est conservé.
// Pourquoi garder l'ordre : l'API le fournit déjà, le retrier ici dupliquerait une règle.
export function toPlatformEventRecord(
  event: PlatformEvent,
): PlatformEventRecord {
  return { ...event, time: new Date(event.time) };
}

// Lit GET /api/events?limit=N et convertit les dates.
// Pourquoi un client injectable : même choix que getHistory (navigateur par défaut, serveur si besoin).
export async function getEvents(
  limit: number = DEFAULT_EVENTS_LIMIT,
  api: ApiClient = createBrowserApiClient(),
): Promise<PlatformEventRecord[]> {
  const events = await api.get<PlatformEvent[]>(`/api/events?limit=${limit}`);
  return events.map(toPlatformEventRecord);
}

// Ne garde que les événements dont le sujet est cette application (« namespace/nom »), ordre conservé.
// Pourquoi filtrer côté client : l'API ne propose pas de filtre par sujet, et le fil est déjà en mémoire.
export function filterEventsForApp(
  events: PlatformEventRecord[],
  namespace: string,
  name: string,
): PlatformEventRecord[] {
  const subject = appRef(namespace, name);
  return events.filter((event) => event.subject === subject);
}

// Ouvre le flux SSE et renvoie la fonction qui le ferme.
// Pourquoi onStatus séparé de onEvent : l'interface affiche l'état de la connexion sans deviner à partir des messages.
// Pourquoi ignorer un message mal formé : un seul événement illisible ne doit pas couper le fil.
export function openEventStream(
  onEvent: (event: PlatformEventRecord) => void,
  onStatus: (status: StreamStatus) => void,
): () => void {
  return openEventSource(EVENTS_STREAM_PATH, {
    onOpen: () => onStatus("connected"),
    onError: () => onStatus("disconnected"),
    onMessage: (data) => {
      let event: PlatformEvent;
      try {
        event = JSON.parse(data) as PlatformEvent;
      } catch {
        return;
      }
      onEvent(toPlatformEventRecord(event));
    },
  });
}
