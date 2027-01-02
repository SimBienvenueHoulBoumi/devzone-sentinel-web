// Point d'entrée du client HTTP, sûr pour le navigateur : le module serveur (next/headers) n'est pas réexporté ici.
// Les services serveur importent createServerApiClient directement depuis "@/services/http/server".
export {
  createApiClient,
  type ApiClient,
  type ApiClientOptions,
} from "./api-client";
export {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from "./errors";
export { clusterPath } from "./cluster-path";
export { createBrowserApiClient } from "./browser";
export { openEventSource, type EventSourceHandlers } from "./event-source";
