// Page Configuration : composants d'affichage, sans appel réseau ni hook (les données viennent des conteneurs de app/).
export {
  ActivitySettingsSection,
  type ActivitySettingsSectionProps,
} from "./ActivitySettingsSection";
export {
  ClusterAuditSection,
  type ClusterAuditSectionProps,
  type ClusterAuditViewProps,
} from "./ClusterAuditSection";
export {
  ClusterBaseSection,
  type ClusterBaseSectionProps,
  type ClusterBaseViewProps,
} from "./ClusterBaseSection";
export {
  MODULE_PROGRESS_VIEW,
  anyBaseRunning,
  baseBudget,
  baseStage,
  canSelect,
  formatMemory,
  isStarting,
  moduleProgress,
} from "./base-plan";
export {
  ServiceSettingsDialog,
  type ServiceSettingsDialogProps,
} from "./ServiceSettingsDialog";
export {
  ClusterMemoryBar,
  type ClusterMemoryBarProps,
} from "./ClusterMemoryBar";
export {
  MemoryPolicyDialog,
  type MemoryPolicyDialogProps,
} from "./MemoryPolicyDialog";
export {
  ConnectionDialog,
  type ConnectionDialogProps,
} from "./ConnectionDialog";
export { formatElapsed, unusedServices } from "./service-memory";
export { UninstallDialog, type UninstallDialogProps } from "./UninstallDialog";
export {
  currentOptions,
  installRequest,
  serviceOffers,
  type ServiceOffer,
} from "./service-offer";
export { ClustersSection, type ClustersSectionProps } from "./ClustersSection";
export {
  UpdatesSection,
  versionRows,
  type UpdatesSectionProps,
} from "./UpdatesSection";
export { ClustersTable, type ClustersTableProps } from "./ClustersTable";
export {
  ClusterDetailDrawer,
  type ClusterDetailDrawerProps,
} from "./ClusterDetailDrawer";
export {
  clusterStatusView,
  countReadyNodes,
  formatLastSeen,
  parseLastSeen,
  type ClusterStatusView,
} from "./cluster-format";
