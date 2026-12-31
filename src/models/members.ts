import type { Locale, MessageKey } from "@/i18n";
import type { AccessLevel } from "./access";

// État d'un membre, tel que l'API le donne (lu dans Zitadel).
export type MemberState = "active" | "inactive" | "invited";

// Rôle du projet de la plateforme : clé technique (claim « groups ») et libellé saisi dans Zitadel.
export interface MemberRole {
  key: string;
  displayName: string;
  // Service que le rôle ouvre et niveau d'accès ; absents pour un rôle inconnu de la plateforme.
  service?: string;
  level?: AccessLevel;
  // Nom affiché du service, et s'il est en place ; installed est absent tant qu'aucun agent ne l'a dit.
  serviceTitle?: Record<Locale, string>;
  installed?: boolean;
}

// Membre de la plateforme, miroir du contrat JSON de GET /api/members.
export interface Member {
  id: string;
  userName: string;
  email: string;
  displayName: string;
  roles: string[];
  state: MemberState;
  // Vrai sur le membre connecté.
  self?: boolean;
}

// Réponse de GET /api/members : rôles proposés et membres.
export interface MembersOverview {
  roles: MemberRole[];
  members: Member[];
}

// Invitation envoyée par POST /api/members.
export interface MemberInvitation {
  email: string;
  givenName: string;
  familyName: string;
  roles: string[];
}

// Rôle qui ouvre la gestion des membres : l'interface empêche de se le retirer (l'API le refuse aussi).
export const SUPERADMIN_ROLE = "superadmin";

// Champs d'une invitation pouvant être refusés.
export type InvitationField = keyof MemberInvitation;

// Erreurs d'une invitation, par champ, en clés de dictionnaire.
export type InvitationErrors = Partial<Record<InvitationField, MessageKey>>;

// Adresse e-mail plausible : une seule arobase, un point dans le domaine, aucun espace (Zitadel vérifie ensuite).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Longueur maximale admise par l'annuaire pour un nom ou une adresse.
const MAX_LENGTH = 200;

// Erreur d'une liste de rôles vide, partagée par l'invitation et la modification des rôles.
export const ROLES_REQUIRED: MessageKey = "members.errors.roles";

// Valide une invitation avant l'envoi, comme l'API : e-mail, prénom, nom et au moins un rôle.
export function validateInvitation(inv: MemberInvitation): InvitationErrors {
  const errors: InvitationErrors = {};
  if (!EMAIL_RE.test(inv.email) || inv.email.length > MAX_LENGTH) {
    errors.email = "members.errors.email";
  }
  if (inv.givenName.trim() === "" || inv.givenName.length > MAX_LENGTH) {
    errors.givenName = "members.errors.givenName";
  }
  if (inv.familyName.trim() === "" || inv.familyName.length > MAX_LENGTH) {
    errors.familyName = "members.errors.familyName";
  }
  if (inv.roles.length === 0) {
    errors.roles = ROLES_REQUIRED;
  }
  return errors;
}

// Libellé d'un rôle : celui de Zitadel s'il existe, sinon la clé.
export function roleLabel(roles: MemberRole[], key: string): string {
  return roles.find((role) => role.key === key)?.displayName || key;
}
