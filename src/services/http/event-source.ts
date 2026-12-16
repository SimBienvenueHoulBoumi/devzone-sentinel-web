// Callbacks d'un flux SSE : ouverture, coupure et message brut (chaîne JSON non parsée).
export interface EventSourceHandlers {
  onOpen: () => void;
  onError: () => void;
  onMessage: (data: string) => void;
}

// Ouvre un flux Server-Sent Events sur le même origine et renvoie la fonction qui le ferme.
// Pourquoi ici : EventSource est un accès réseau, et la règle du projet veut que tout accès réseau reste dans services/http.
// Pourquoi pas de reconnexion manuelle : EventSource retente seul et renvoie Last-Event-ID, la reprise reste donc côté navigateur.
export function openEventSource(
  path: string,
  handlers: EventSourceHandlers,
): () => void {
  const source = new EventSource(path);
  source.onopen = () => handlers.onOpen();
  source.onerror = () => handlers.onError();
  source.onmessage = (event: MessageEvent<string>) =>
    handlers.onMessage(event.data);
  return () => source.close();
}
