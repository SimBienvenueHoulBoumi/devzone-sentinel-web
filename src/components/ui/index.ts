// Kit de composants d'interface : affichage seulement, sans appel réseau ni logique métier.
export { Alert, type AlertProps, type AlertLevel } from "./Alert";
export {
  Breadcrumbs,
  type BreadcrumbItem,
  type BreadcrumbsProps,
} from "./Breadcrumbs";
export {
  Button,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
export { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog";
export { Drawer, type DrawerProps } from "./Drawer";
export { EmptyState, type EmptyStateProps } from "./EmptyState";
export { Flashbar, type FlashbarItem, type FlashbarProps } from "./Flashbar";
export { LINK_CLASS, PANEL_LINK_CLASS, TEXT_LINK_CLASS } from "./link-class";
export { Modal, type ModalProps } from "./Modal";
export { PagedList, type PagedListProps } from "./PagedList";
export { Pagination, type PaginationProps } from "./Pagination";
export { clampPage, paginate } from "./pagination-logic";
export { Panel, type PanelProps } from "./Panel";
export { Skeleton, type SkeletonProps } from "./Skeleton";
export { Stat, type StatProps } from "./Stat";
export { StatusBadge, type StatusBadgeProps } from "./StatusBadge";
export { Table, type TableColumn, type TableProps } from "./Table";
export { Tabs, type TabItem, type TabsProps } from "./Tabs";
export {
  ToastProvider,
  useToast,
  AUTO_DISMISS_MS,
  autoDismisses,
  type ToastOptions,
  type ToastTone,
} from "./Toast";
export { TONE_META, type StatusLevel } from "./tones";
