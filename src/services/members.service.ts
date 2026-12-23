import type { Member, MemberInvitation, MembersOverview } from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Chemin d'un membre, identifiant encodé une seule fois.
function memberPath(id: string): string {
  return `/api/members/${encodeURIComponent(id)}`;
}

// Rôles proposés et membres de la plateforme ; GET /api/members, superadmin.
export async function getMembers(
  api: ApiClient = createBrowserApiClient(),
): Promise<MembersOverview> {
  return api.get<MembersOverview>("/api/members");
}

// Invite un membre (Zitadel envoie l'e-mail) ; renvoie le membre créé, à l'état « invited ».
export async function inviteMember(
  invitation: MemberInvitation,
  api: ApiClient = createBrowserApiClient(),
): Promise<Member> {
  return api.post<Member>("/api/members", {
    ...invitation,
    email: invitation.email.trim(),
    givenName: invitation.givenName.trim(),
    familyName: invitation.familyName.trim(),
  });
}

// Remplace les rôles d'un membre.
export async function updateMemberRoles(
  id: string,
  roles: string[],
  api: ApiClient = createBrowserApiClient(),
): Promise<Member> {
  return api.patch<Member>(memberPath(id), { roles });
}

// Active ou désactive le compte d'un membre.
export async function setMemberActive(
  id: string,
  active: boolean,
  api: ApiClient = createBrowserApiClient(),
): Promise<Member> {
  return api.patch<Member>(memberPath(id), { active });
}

// Retire l'accès d'un membre à la plateforme (son compte reste dans l'annuaire).
export async function removeMember(
  id: string,
  api: ApiClient = createBrowserApiClient(),
): Promise<void> {
  await api.delete<void>(memberPath(id));
}
