"use client";

import { useEffect, useState } from "react";
import type { PlatformEventRecord, StreamStatus } from "@/models";
import { getEvents, openEventStream } from "@/services/events.service";
import { ForbiddenError } from "@/services/http";
import { useClusterScope } from "./cluster-scope";

// Nombre maximal d'événements gardés à l'écran : au-delà, les plus anciens sortent du fil.
// Pourquoi 200 : assez pour relire une panne récente, sans faire grossir la mémoire d'un onglet ouvert longtemps.
export const EVENT_BUFFER_SIZE = 200;

// Fusionne des événements reçus : sans doublon (un reconnect rejoue des événements déjà vus), du plus récent au plus ancien, borné.
// Pourquoi trier par identifiant : il est croissant côté API, donc plus fiable que l'horodatage à la seconde.
export function mergeEvents(
  current: PlatformEventRecord[],
  incoming: PlatformEventRecord[],
): PlatformEventRecord[] {
  const byId = new Map<string, PlatformEventRecord>();
  for (const event of [...current, ...incoming]) {
    byId.set(event.id, event);
  }
  return [...byId.values()]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, EVENT_BUFFER_SIZE);
}

// État exposé par le hook : événements (plus récent d'abord), état du flux et accès refusé.
export interface EventStreamState {
  events: PlatformEventRecord[];
  status: StreamStatus;
  // Vrai si l'API refuse les événements : l'interface affiche l'accès refusé.
  forbidden: boolean;
}

// État étiqueté par le cluster lu : les numéros d'événement de deux clusters se recouvrent, ils ne se mélangent pas.
interface TaggedState extends EventStreamState {
  cluster: string;
}

const NO_EVENTS: PlatformEventRecord[] = [];

function startOf(cluster: string): TaggedState {
  return { cluster, events: NO_EVENTS, status: "connecting", forbidden: false };
}

// Garde les 200 derniers événements, les complète par le flux SSE et signale l'état de la connexion.
// Pourquoi amorcer par GET puis écouter : le fil affiche l'existant immédiatement, le flux ajoute la suite.
// Pourquoi pas de reconnexion ici : EventSource la gère seul et reprend avec Last-Event-ID.
export function useEventStream(): EventStreamState {
  const { id: cluster } = useClusterScope();
  const [state, setState] = useState<TaggedState>(() => startOf(cluster));

  useEffect(() => {
    // Pourquoi active : une réponse arrivée après le démontage ne doit pas modifier un état qui n'existe plus.
    let active = true;

    const update = (change: (current: TaggedState) => Partial<TaggedState>) =>
      setState((previous) => {
        const current =
          previous.cluster === cluster ? previous : startOf(cluster);
        return { ...current, ...change(current) };
      });

    getEvents(undefined, undefined, cluster)
      .then((seed) => {
        if (active) {
          update(({ events }) => ({ events: mergeEvents(events, seed) }));
        }
      })
      .catch((cause: unknown) => {
        if (active && cause instanceof ForbiddenError) {
          update(() => ({ forbidden: true }));
        }
      });

    const close = openEventStream(
      (event) => {
        if (active) {
          update(({ events }) => ({ events: mergeEvents(events, [event]) }));
        }
      },
      (next) => {
        if (active) {
          update(() => ({ status: next }));
        }
      },
      cluster,
    );

    return () => {
      active = false;
      close();
    };
  }, [cluster]);

  const { events, status, forbidden } =
    state.cluster === cluster ? state : startOf(cluster);
  return { events, status, forbidden };
}
