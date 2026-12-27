import type { UpdateResult, UpdatesStatus } from "@/models/updates";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Versions en service et disponibles ; GET /api/updates, superadmin.
export async function getUpdates(
  api: ApiClient = createBrowserApiClient(),
): Promise<UpdatesStatus> {
  return api.get<UpdatesStatus>("/api/updates");
}

// Lance la mise à jour : agents, puis interface, puis console, qui redémarre en dernier ; POST /api/updates.
export async function applyUpdates(
  api: ApiClient = createBrowserApiClient(),
): Promise<UpdateResult> {
  return api.post<UpdateResult>("/api/updates", {});
}
