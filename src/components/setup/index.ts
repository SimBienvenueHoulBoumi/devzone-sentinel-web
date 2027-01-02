// Écran « Connecter votre cluster » : composants d'affichage, sans appel réseau ni logique métier.
export {
  ClusterConnectScreen,
  type ClusterConnectScreenProps,
} from "./ClusterConnectScreen";
export { CommandBlock, type CommandBlockProps } from "./CommandBlock";
export {
  DEFAULT_CLUSTER_NAME,
  RegistrationForm,
  type RegistrationFormProps,
} from "./RegistrationForm";
export { AgentProgress, type AgentProgressProps } from "./AgentProgress";
export { SystemPicker, type SystemPickerProps } from "./SystemPicker";
export {
  detectSystem,
  SYSTEMS,
  useDetectedSystem,
  type System,
} from "./system";
export { COPIED_FEEDBACK_MS, useCopy } from "./use-copy";
