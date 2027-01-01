"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/i18n";
import type {
  BootstrapOptions,
  ClusterBootstrap,
  ClusterBootstrapState,
  MemoryPolicy,
  ServiceSettings,
  VersionTarget,
} from "@/models";
import {
  getClusterBootstrap,
  requestClusterBootstrap,
  requestMemoryPolicy,
  requestModuleRemoval,
  requestModuleSettings,
  requestModuleStandby,
  requestModuleVersion,
} from "@/services/bootstrap.service";
import {
  bootstrapLaunchMessage,
  bootstrapLoadMessage,
  moduleRemovalMessage,
  moduleSettingsMessage,
  moduleStandbyMessage,
  moduleVersionMessage,
} from "./cluster-bootstrap-errors";

// Polling interval while waiting for the agent's answer to a bootstrap request.
export const BOOTSTRAP_POLL_INTERVAL_MS = 2_000;

// What is being set when it is not one service.
export const MEMORY_POLICY = "memory";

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
  // Service whose version change is being sent or awaits the agent's answer; its steps then come with the heartbeat.
  moving: string | null;
  versionError: MessageKey | null;
  setVersion: (module: string, to: VersionTarget) => void;
  // Service whose settings are being sent or await the agent's answer.
  tuning: string | null;
  settingsError: MessageKey | null;
  setSettings: (module: string, settings: ServiceSettings) => void;
  // The automatic memory management of the cluster; tuning is then MEMORY_POLICY.
  setMemoryPolicy: (policy: MemoryPolicy) => void;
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
  moving: string | null;
  // True once the version instruction is sent, like removalSent.
  versionSent: boolean;
  versionError: MessageKey | null;
  tuning: string | null;
  // True once the settings instruction is sent, like removalSent.
  settingsSent: boolean;
  settingsError: MessageKey | null;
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
    moving: null,
    versionSent: false,
    versionError: null,
    tuning: null,
    settingsSent: false,
    settingsError: null,
  };
}

// What ends each wait, where its failure is shown, and how it reads.
const POLLS: Record<
  "request" | "removal" | "standby" | "version" | "settings",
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
  version: {
    done: { moving: null, versionSent: false },
    failed: (versionError) => ({ versionError }),
    message: moduleVersionMessage,
  },
  settings: {
    done: { tuning: null, settingsSent: false },
    failed: (settingsError) => ({ settingsError }),
    message: moduleSettingsMessage,
  },
};

// Loads the base catalog of the selected cluster, sends a bootstrap request, a module removal, a standby request, a version change or service settings, and polls until the agent answers.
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

  const { launching, waiting, removing, switching, moving, tuning } = current;
  // One action at a time: the agent answers them one by one.
  const busy =
    launching ||
    waiting ||
    removing !== null ||
    switching !== null ||
    moving !== null ||
    tuning !== null;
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

  const setVersion = useCallback(
    (module: string, to: VersionTarget) => {
      if (clusterId === null || busy) {
        return;
      }
      update(key, { moving: module, versionSent: false, versionError: null });
      requestModuleVersion(clusterId, module, to)
        .then((request) => {
          deadline.current = request.expiresAt.getTime();
          update(key, { versionSent: true });
        })
        .catch((error: unknown) =>
          update(key, {
            moving: null,
            versionError: moduleVersionMessage(error),
          }),
        );
    },
    [busy, clusterId, key, update],
  );

  const tune = useCallback(
    (
      target: string,
      send: (clusterId: string) => ReturnType<typeof requestModuleSettings>,
    ) => {
      if (clusterId === null || busy) {
        return;
      }
      update(key, { tuning: target, settingsSent: false, settingsError: null });
      send(clusterId)
        .then((request) => {
          deadline.current = request.expiresAt.getTime();
          update(key, { settingsSent: true });
        })
        .catch((error: unknown) =>
          update(key, {
            tuning: null,
            settingsError: moduleSettingsMessage(error),
          }),
        );
    },
    [busy, clusterId, key, update],
  );
  const setSettings = useCallback(
    (module: string, settings: ServiceSettings) =>
      tune(module, (id) => requestModuleSettings(id, module, settings)),
    [tune],
  );
  const setMemoryPolicy = useCallback(
    (policy: MemoryPolicy) =>
      tune(MEMORY_POLICY, (id) => requestMemoryPolicy(id, policy)),
    [tune],
  );

  // What the poll waits for, one at a time.
  const pollFor: keyof typeof POLLS | null = waiting
    ? "request"
    : current.removalSent
      ? "removal"
      : current.standbySent
        ? "standby"
        : current.versionSent
          ? "version"
          : current.settingsSent
            ? "settings"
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
      moving: null,
      versionError: null,
      setVersion,
      tuning: null,
      settingsError: null,
      setSettings,
      setMemoryPolicy,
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
    moving: current.moving,
    versionError: current.versionError,
    setVersion,
    tuning: current.tuning,
    settingsError: current.settingsError,
    setSettings,
    setMemoryPolicy,
  };
}
