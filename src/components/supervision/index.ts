// Composants de supervision : affichage seulement, à partir de props (aucun appel réseau, aucun hook).
export { AppDetailDrawer, type AppDetailDrawerProps } from "./AppDetailDrawer";
export { AppsTable, appKey, type AppsTableProps } from "./AppsTable";
export { AppFacts, type AppFactsProps } from "./AppFacts";
export { appDetailPath, appSubjectPath } from "./app-links";
export { MetricBlock, type MetricBlockProps } from "./MetricBlock";
export { HistoryTable, type HistoryTableProps } from "./HistoryTable";
export {
  SupervisionHeader,
  type SupervisionHeaderProps,
} from "./SupervisionHeader";
export { StaleAlert, type StaleAlertProps } from "./StaleAlert";
export { formatExactDate, formatRelativeTime, formatTime } from "./format";
export { EventFeed, type EventFeedProps } from "./EventFeed";
export { ResourceChart, type ResourceChartProps } from "./ResourceChart";
export { ResourceGauge, type ResourceGaugeProps } from "./ResourceGauge";
export {
  SaturationBanner,
  type SaturationBannerProps,
} from "./SaturationBanner";
export { TopApps, type TopAppsProps } from "./TopApps";
export { openSaturations } from "./event-format";
export {
  formatMetricValue,
  gaugeLevel,
  latestValue,
  seriesName,
  summarizeSeries,
} from "./metrics-format";
