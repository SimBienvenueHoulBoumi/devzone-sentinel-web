// Composants de supervision : affichage seulement, à partir de props (aucun appel réseau, aucun hook).
export { activeAlerts } from "./active-alerts";
export { AppDetailDrawer, type AppDetailDrawerProps } from "./AppDetailDrawer";
export { AppsTable, appKey, type AppsTableProps } from "./AppsTable";
export { AppFacts, type AppFactsProps } from "./AppFacts";
export { appDetailPath, appSubjectPath } from "./app-links";
export { HistoryTable, type HistoryTableProps } from "./HistoryTable";
export {
  SupervisionHeader,
  type SupervisionHeaderProps,
} from "./SupervisionHeader";
export { StaleAlert, type StaleAlertProps } from "./StaleAlert";
export { formatExactDate, formatRelativeTime, formatTime } from "./format";
export { EventFeed, type EventFeedProps } from "./EventFeed";
export { EventSubject } from "./EventSubject";
export {
  ActivityTimeline,
  type ActivityTimelineProps,
} from "./ActivityTimeline";
export {
  filterActivity,
  mergeActivity,
  type ActivityEntry,
  type ActivitySeverityFilter,
  type ActivityType,
  type ActivityTypeFilter,
} from "./activity";
export { ResourceChart, type ResourceChartProps } from "./ResourceChart";
export { ResourceGauge, type ResourceGaugeProps } from "./ResourceGauge";
export { ResourceValues } from "./ResourceValues";
export {
  SaturationBanner,
  type SaturationBannerProps,
} from "./SaturationBanner";
export {
  buildResourceRows,
  buildTopAppRows,
  topAppDetailPath,
  type ResourceRow,
  type TopAppRow,
} from "./resource-rows";
export { TopApps, type TopAppsProps } from "./TopApps";
export { openSaturations } from "./event-format";
export {
  GAUGE_WARNING_PERCENT,
  formatMetricValue,
  gaugeLevel,
  latestValue,
  seriesName,
  summarizeSeries,
} from "./metrics-format";
export {
  MetricBlock,
  type MetricBlockProps,
  type MetricBlockState,
} from "./MetricBlock";
export {
  HOME_ANOMALY_ROWS,
  healthCounts,
  unhealthyApps,
  type HealthCounts,
} from "./app-health";
export {
  ServiceCriticality,
  type ServiceCriticalityProps,
} from "./ServiceCriticality";
export { serviceCriticality, type Criticality } from "./service-criticality";
export { DeclaredMemory, type DeclaredMemoryProps } from "./DeclaredMemory";
export {
  buildDeclaredMemory,
  type DeclaredMemoryRow,
  type DeclaredMemorySummary,
} from "./declared-memory";
export { AttentionList, NothingToHandle } from "./AttentionList";
export { attentionItems, type AttentionItem } from "./attention";
export { saturationKey } from "./saturation-trigger";
