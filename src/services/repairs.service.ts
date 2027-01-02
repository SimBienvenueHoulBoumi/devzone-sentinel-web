import type { RepairMode, RepairsStatus } from "@/models/repairs";
import {
  clusterPath,
  createBrowserApiClient,
  type ApiClient,
} from "@/services/http";

// Incidents en cours et réparations ; GET /api/repairs, superadmin.
export async function getRepairs(
  api: ApiClient = createBrowserApiClient(),
  cluster = "",
): Promise<RepairsStatus> {
  return api.get<RepairsStatus>(clusterPath("/api/repairs", cluster));
}

// Accepte l'action d'un incident ; POST /api/repairs/{id}/apply.
export async function applyRepair(
  id: string,
  api: ApiClient = createBrowserApiClient(),
): Promise<void> {
  await api.post(`/api/repairs/${encodeURIComponent(id)}/apply`, {});
}

// Change le mode des réparations ; PUT partiel : les autres réglages ne sont pas envoyés, donc pas modifiés.
export async function setRepairMode(
  mode: RepairMode,
  api: ApiClient = createBrowserApiClient(),
): Promise<void> {
  await api.put("/api/settings", { repair: { mode } });
}
