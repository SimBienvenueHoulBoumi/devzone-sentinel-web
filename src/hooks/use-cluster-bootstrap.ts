"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/i18n";
import type {
  BootstrapOptions,
  ClusterBootstrap,
  ClusterBootstrapState,
} from "@/models";
import {
  getClusterBootstrap,
  requestClusterBootstrap,
  requestModuleRemoval,
  requestModuleStandby,
} from "@/services/bootstrap.service";
import {
  bootstrapLaunchMessage,
  bootstrapLoadMessage,
  moduleRemovalMessage,
  moduleStandbyMessage,
} from "./cluster-bootstrap-errors";

// Polling interval while waiting for the agent's answer to a bootstrap request.
export const BOOTSTRAP_POLL_INTERVAL_MS = 2_000;

// State and actions exposed to the configuration container and base section.
export interface ClusterBootstrapController {
  bootstrap: ClusterBootstrapState;
  launching: boolean;
  waiting: boolean;
  launchError: MessageKey | null;
  launch: (modules: string[], options?: BootstrapOptions) => void;
  // Module whose removal is being sent or awaits the agent's answer.
  removing: string | null;
  removeError: MessageKey | null;
  remove: (module: string, eraseData?: boolean) => void;
  // Module going to sleep or waking up, until the agent answers.
  switching: string | null;
  standbyError: MessageKey | null;
  setAsleep: (module: string, asleep: boolean) => void;
}

// Everything the hook holds for one drawer selection; a new selection starts from scratch.
interface Snapshot {
  key: string;
  bootstrap: ClusterBootstrapState;
  launching: boolean;
  waiting: boolean;
  launchError: MessageKey | null;
  removing: string | null;
  // True once the removal instruction is sent: polling then waits for the agent's answer.
  removalSent: boolean;
  removeError: MessageKey | null;
  switching: string | null;
  // True once the standby instruction is sent, like removalSent.
  standbySent: boolean;
  standbyError: MessageKey | null;
}

function emptySnapshot(key: string): Snapshot {
  return {
    key,
    bootstrap: { status: "loading" },
    launching: false,
    waiting: false,
    launchError: null,
    removing: null,
    removalSent: false,
    removeError: null,
    switching: null,
    standbySent: false,
    standbyError: null,
  };
}

// What ends each wait, where its failure is shown, and how it reads.
const POLLS: Record<
  "request" | "removal" | "standby",
  {
    done: Partial<Snapshot>;
    failed: (message: MessageKey) => Partial<Snapshot>;
    message: (error: unknown) => MessageKey;
  }
> = {
  request: {
    done: { waiting: false },
    failed: (launchError) => ({ launchError }),
    message: bootstrapLaunchMessage,
  },
  removal: {
    done: { removing: null, removalSent: false },
    failed: (removeError) => ({ removeError }),
    message: moduleRemovalMessage,
  },
  standby: {
    done: { switching: null, standbySent: false },
    failed: (standbyError) => ({ standbyError }),
    message: moduleStandbyMessage,
  },
};

// Loads the base catalog of the selected cluster, sends a bootstrap request, a module removal or a standby request, and polls until the agent answers.
// Why only until the answer: the progress itself travels in the cluster's heartbeat (base), refreshed with the list.
// onAnswered lets the container refresh the cluster list as soon as the agent has answered.
export function useClusterBootstrap(
  clusterId: string | null,
  selectionKey: string | number = clusterId ?? "",
  onAnswered?: () => void,
): ClusterBootstrapController {
  const key = clusterId === null ? "" : `${clusterId}#${selectionKey}`;
  const [snapshot, setSnapshot] = useState<Snapshot>(() => emptySnapshot(key));
  const deadline = useRef(0);
  const answeredRef = useRef(onAnswered);
  useEffect(() => {
    answeredRef.current = onAnswered;
  }, [onAnswered]);
  const current = snapshot.key === key ? snapshot : emptySnapshot(key);

  // Updates the snapshot only while it still belongs to the same selection.
  const update = useCallback(
    (forKey: string, change: Partial<Snapshot>) =>
      setSnapshot((previous) =>
        previous.key === forKey
          ? { ...previous, ...change }
          : { ...emptySnapshot(forKey), ...change },
      ),
    [],
  );

  useEffect(() => {
    if (clusterId === null) {
      return;
    }
    let active = true;
    getClusterBootstrap(clusterId)
      .then((bootstrap) => {
        if (active) {
          update(key, { bootstrap: { status: "ready", bootstrap } });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          update(key, {
            bootstrap: {
              status: "error",
              message: bootstrapLoadMessage(error),
            },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [clusterId, key, update]);

  const { launching, waiting, removing, switching } = current;
  // One action at a time: the agent answers them one by one.
  const busy = launching || waiting || removing !== null || switching !== null;
  const launch = useCallback(
    (modules: string[], options: BootstrapOptions = {}) => {
      if (clusterId === null || busy) {
        return;
      }
      update(key, { launching: true, launchError: null });
      requestClusterBootstrap(clusterId, modules, options)
        .then((request) => {
          deadline.current = request.expiresAt.getTime();
          update(key, { launching: false, waiting: true });
        })
        .catch((error: unknown) =>
          update(key, {
            launching: false,
            launchError: bootstrapLaunchMessage(error),
          }),
        );
    },
    [busy, clusterId, key, update],
  );

  const remove = useCallback(
    (module: string, eraseData = false) => {
      if (clusterId === null || busy) {
        return;
      }
      update(key, { removing: module, removalSent: false, removeError: null });
      requestModuleRemoval(clusterId, module, eraseData)
        .then((request) => {
          deadline.current = request.expiresAt.getTime();
          update(key, { removalSent: true });
        })
        .catch((error: unknown) =>
          update(key, {
            removing: null,
            removeError: moduleRemovalMessage(error),
          }),
        );
    },
    [busy, clusterId, key, update],
  );

  const setAsleep = useCallback(
    (module: string, asleep: boolean) => {
      if (clusterId === null || busy) {
        return;
      }
      update(key, {
        switching: module,
        standbySent: false,
        standbyError: null,
      });
      requestModuleStandby(clusterId, module, asleep)
        .then((request) => {
          deadline.current = request.expiresAt.getTime();
          update(key, { standbySent: true });
        })
        .catch((error: unknown) =>
          update(key, {
            switching: null,
            standbyError: moduleStandbyMessage(error),
          }),
        );
    },
    [busy, clusterId, key, update],
  );

  // What the poll waits for, one at a time.
  const pollFor: keyof typeof POLLS | null = waiting
    ? "request"
    : current.removalSent
      ? "removal"
      : current.standbySent
        ? "standby"
        : null;

  // Poll the latest request until the agent answers it, the instruction expires, or the API fails.
  useEffect(() => {
    if (pollFor === null || clusterId === null) {
      return;
    }
    const kind = pollFor;
    const { done, failed, message } = POLLS[kind];
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll(): Promise<void> {
      if (!active) {
        return;
      }
      if (Date.now() >= deadline.current) {
        update(key, { ...done, ...failed("base.errors.timeout") });
        return;
      }
      let bootstrap: ClusterBootstrap;
      try {
        bootstrap = await getClusterBootstrap(clusterId as string);
      } catch (error) {
        if (active) {
          update(key, {
            ...done,
            ...failed(message(error)),
          });
        }
        return;
      }
      if (!active) {
        return;
      }
      if (bootstrap[kind]?.answered) {
        update(key, { ...done, bootstrap: { status: "ready", bootstrap } });
        answeredRef.current?.();
        return;
      }
      timer = setTimeout(() => void poll(), BOOTSTRAP_POLL_INTERVAL_MS);
    }

    timer = setTimeout(() => void poll(), BOOTSTRAP_POLL_INTERVAL_MS);
    return () => {
      active = false;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [clusterId, key, pollFor, update]);

  if (clusterId === null) {
    return {
      bootstrap: { status: "idle" },
      launching: false,
      waiting: false,
      launchError: null,
      launch,
      removing: null,
      removeError: null,
      remove,
      switching: null,
      standbyError: null,
      setAsleep,
    };
  }
  return {
    bootstrap: current.bootstrap,
    launching: current.launching,
    waiting: current.waiting,
    launchError: current.launchError,
    launch,
    removing: current.removing,
    removeError: current.removeError,
    remove,
    switching: current.switching,
    standbyError: current.standbyError,
    setAsleep,
  };
}
