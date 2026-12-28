// Hooks côté client : état d'interface (navigation repliée, rafraîchissement). Les composants ne les importent jamais.
export {
  SIDENAV_STORAGE_KEY,
  useSidenavCollapsed,
} from "./use-sidenav-collapsed";
export {
  REFRESH_INTERVAL_MS,
  useSupervision,
  type SupervisionState,
} from "./use-supervision";
export { usePolling, type PollingState } from "./use-polling";
export {
  AUDIT_POLL_INTERVAL_MS,
  useClusterAudit,
  type ClusterAuditController,
} from "./use-cluster-audit";
export {
  BOOTSTRAP_POLL_INTERVAL_MS,
  useClusterBootstrap,
  type ClusterBootstrapController,
} from "./use-cluster-bootstrap";
export { METRICS_REFRESH_INTERVAL_MS, useMetrics } from "./use-metrics";
export {
  UPDATES_APPLYING_INTERVAL_MS,
  UPDATES_NOTICE_INTERVAL_MS,
  UPDATES_REFRESH_INTERVAL_MS,
  useUpdateNotice,
  useUpdates,
  type UpdatesState,
} from "./use-updates";
export {
  EVENT_BUFFER_SIZE,
  mergeEvents,
  useEventStream,
  type EventStreamState,
} from "./use-event-stream";
export {
  REGISTRATION_POLL_INTERVAL_MS,
  useRegistration,
  type RegistrationState,
} from "./use-registration";
export {
  MEMBERS_REFRESH_INTERVAL_MS,
  useMembers,
  type MembersController,
  type MemberWriteResult,
} from "./use-members";
export {
  REPAIRS_REFRESH_INTERVAL_MS,
  useRepairs,
  type RepairsController,
} from "./use-repairs";
