"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClusterAuditState } from "@/models";
import { getClusterAudit, requestClusterAudit } from "@/services/audit.service";
import { NotFoundError } from "@/services/http";
import {
  launchFailureMessage,
  loadFailureMessage,
} from "./cluster-audit-errors";

// Light polling interval while waiting for the fresh report after a launch.
export const AUDIT_POLL_INTERVAL_MS = 2_000;

// State and actions exposed to the configuration container and audit section.
export interface ClusterAuditController {
  audit: ClusterAuditState;
  launching: boolean;
  waiting: boolean;
  launchError: string | null;
  launch: () => void;
}

// Snapshot loaded for one drawer selection; keyed so a previous cluster is never shown for a new one.
interface LoadedSnapshot {
  clusterId: string;
  selectionKey: string | number;
  audit: ClusterAuditState;
}

// Snapshot of the launch request and polling state for one drawer selection.
interface LaunchSnapshot {
  clusterId: string | null;
  selectionKey: string | number | null;
  launching: boolean;
  waiting: boolean;
  launchError: string | null;
}

const EMPTY_LAUNCH: LaunchSnapshot = {
  clusterId: null,
  selectionKey: null,
  launching: false,
  waiting: false,
  launchError: null,
};

// Loads the latest audit of the selected cluster and polls lightly after a launch request.
// Why a dedicated hook: the drawer component only displays state, and polling stops on close or unmount.
export function useClusterAudit(
  clusterId: string | null,
  selectionKey: string | number = clusterId ?? "",
): ClusterAuditController {
  const [loaded, setLoaded] = useState<LoadedSnapshot | null>(null);
  const [launchState, setLaunchState] = useState<LaunchSnapshot>(EMPTY_LAUNCH);
  const sequence = useRef(0);
  const baseline = useRef<number | null>(null);
  const deadline = useRef(0);

  // Start one load per drawer selection; snapshots use selectionKey so stale data is hidden immediately.
  useEffect(() => {
    const current = ++sequence.current;
    baseline.current = null;
    deadline.current = 0;
    if (clusterId === null) {
      return;
    }
    let active = true;
    getClusterAudit(clusterId)
      .then((report) => {
        if (active && current === sequence.current) {
          setLoaded({
            clusterId,
            selectionKey,
            audit: { status: "ready", report },
          });
        }
      })
      .catch((error: unknown) => {
        if (!active || current !== sequence.current) {
          return;
        }
        const audit: ClusterAuditState =
          error instanceof NotFoundError
            ? { status: "empty" }
            : { status: "error", message: loadFailureMessage(error) };
        setLoaded({ clusterId, selectionKey, audit });
      });
    return () => {
      active = false;
      sequence.current += 1;
    };
  }, [clusterId, selectionKey]);

  const audit = useMemo<ClusterAuditState>(() => {
    if (clusterId === null) {
      return { status: "idle" };
    }
    if (
      loaded?.clusterId === clusterId &&
      loaded.selectionKey === selectionKey
    ) {
      return loaded.audit;
    }
    return { status: "loading" };
  }, [clusterId, loaded, selectionKey]);

  const currentLaunch =
    launchState.clusterId === clusterId &&
    launchState.selectionKey === selectionKey
      ? launchState
      : EMPTY_LAUNCH;
  const { launching, waiting, launchError } = currentLaunch;

  // Send the signed-instruction request and switch to waiting when the API accepts it.
  const launch = useCallback(() => {
    if (clusterId === null || launching || waiting) {
      return;
    }
    const current = sequence.current;
    baseline.current =
      audit.status === "ready" ? audit.report.generatedAt.getTime() : null;
    setLaunchState({
      clusterId,
      selectionKey,
      launching: true,
      waiting: false,
      launchError: null,
    });
    requestClusterAudit(clusterId)
      .then((request) => {
        if (current !== sequence.current) {
          return;
        }
        deadline.current = request.expiresAt.getTime();
        setLaunchState({
          clusterId,
          selectionKey,
          launching: false,
          waiting: true,
          launchError: null,
        });
      })
      .catch((error: unknown) => {
        if (current !== sequence.current) {
          return;
        }
        setLaunchState({
          clusterId,
          selectionKey,
          launching: false,
          waiting: false,
          launchError: launchFailureMessage(error),
        });
      });
  }, [audit, clusterId, launching, selectionKey, waiting]);

  // Poll until a newer report arrives, the instruction expires, or an API error interrupts the wait.
  useEffect(() => {
    if (!waiting || clusterId === null) {
      return;
    }
    const current = sequence.current;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Poll once for a report newer than the previous snapshot, or reschedule.
    async function poll(): Promise<void> {
      if (!active || current !== sequence.current) {
        return;
      }
      if (Date.now() >= deadline.current) {
        setLaunchState({
          clusterId: clusterId as string,
          selectionKey,
          launching: false,
          waiting: false,
          launchError:
            "L’agent n’a pas répondu avant l’expiration de la demande. Vérifiez qu’il est connecté puis réessayez.",
        });
        return;
      }
      try {
        const report = await getClusterAudit(clusterId as string);
        if (!active || current !== sequence.current) {
          return;
        }
        const previous = baseline.current;
        if (previous === null || report.generatedAt.getTime() > previous) {
          baseline.current = report.generatedAt.getTime();
          setLoaded({
            clusterId: clusterId as string,
            selectionKey,
            audit: { status: "ready", report },
          });
          setLaunchState({
            clusterId: clusterId as string,
            selectionKey,
            launching: false,
            waiting: false,
            launchError: null,
          });
          return;
        }
      } catch (error) {
        if (!active || current !== sequence.current) {
          return;
        }
        if (!(error instanceof NotFoundError)) {
          setLaunchState({
            clusterId: clusterId as string,
            selectionKey,
            launching: false,
            waiting: false,
            launchError: launchFailureMessage(error),
          });
          return;
        }
      }
      if (active && current === sequence.current) {
        timer = setTimeout(() => void poll(), AUDIT_POLL_INTERVAL_MS);
      }
    }

    timer = setTimeout(() => void poll(), AUDIT_POLL_INTERVAL_MS);
    return () => {
      active = false;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [clusterId, selectionKey, waiting]);

  return { audit, launching, waiting, launchError, launch };
}
