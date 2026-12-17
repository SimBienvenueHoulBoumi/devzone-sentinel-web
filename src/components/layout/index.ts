// Coque de la console : barre haute, navigation latérale et mise en page.
export { AppShell, type AppShellProps } from "./AppShell";
export { SideNav, type SideNavProps } from "./SideNav";
export { TopBar, type TopBarProps } from "./TopBar";
export { PLATFORM_TONE, platformLabel } from "./platform-status";
export {
  getBreadcrumbs,
  getNavEntries,
  isEntryActive,
  NAV_ENTRIES,
  type NavEntry,
  type NavRights,
  type NavRight,
} from "./navigation";
