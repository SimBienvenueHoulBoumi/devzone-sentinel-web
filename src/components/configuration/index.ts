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
  anyBaseRunning,
  baseBudget,
  baseStage,
  canSelect,
  moduleProgress,
} from "./base-plan";
export {
  AvailableServices,
  type AvailableServicesProps,
} from "./AvailableServices";
export { currentOptions } from "./service-offer";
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
