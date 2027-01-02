// Coque de la console : bandeau (marque, menu) et mise en page.
export { AppShell, type AppShellProps } from "./AppShell";
export { Brand } from "./Brand";
export { MainNav, type MainNavProps } from "./MainNav";
export { ClusterSelect, type ClusterSelectProps } from "./ClusterSelect";
export { TopBar, type TopBarProps } from "./TopBar";
export { PLATFORM_TONE, platformLabel } from "./platform-status";
export {
  getBreadcrumbs,
  getNavEntries,
  getNavGroups,
  isEntryActive,
  NAV_ENTRIES,
  type NavEntry,
  type NavRights,
  type NavRight,
} from "./navigation";
