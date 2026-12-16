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
