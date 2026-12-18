import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Partie des réglages de la sentinelle lue ici : seul le délai de conservation de l'activité est utilisé.
interface SettingsResponse {
  activity: { retentionDays: number };
}

// Lit le délai de conservation des activités résolues, en jours (0 : ne jamais supprimer) ; GET /api/settings, superadmin.
export async function getActivityRetention(
  api: ApiClient = createBrowserApiClient(),
): Promise<number> {
  const settings = await api.get<SettingsResponse>("/api/settings");
  return settings.activity.retentionDays;
}

// Enregistre le délai de conservation ; PUT partiel : les autres réglages ne sont pas envoyés, donc pas modifiés.
export async function updateActivityRetention(
  days: number,
  api: ApiClient = createBrowserApiClient(),
): Promise<void> {
  await api.put("/api/settings", { activity: { retentionDays: days } });
}
