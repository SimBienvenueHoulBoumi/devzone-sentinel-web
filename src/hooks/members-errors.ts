import type { MessageKey } from "@/i18n";
import type { InvitationErrors, InvitationField } from "@/models";
import {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/services/http";

// Champs connus d'une invitation : un champ refusé par l'API s'affiche sous la saisie correspondante.
const INVITATION_FIELDS: readonly InvitationField[] = [
  "email",
  "givenName",
  "familyName",
  "roles",
];

// Message d'un échec de lecture de la liste.
export function membersLoadMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "members.errors.forbidden";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "members.errors.unavailable";
  }
  return "members.errors.loadFailed";
}

// Message d'un échec d'écriture (invitation, rôles, activation, retrait), d'après le code de l'API.
export function membersWriteMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "members.errors.forbidden";
  }
  if (error instanceof NotFoundError) {
    return "members.errors.notFound";
  }
  if (error instanceof ValidationError) {
    return "members.errors.invalid";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "self_lockout":
        return "members.errors.selfLockout";
      case "member_exists":
        return "members.errors.exists";
      case "rate_limited":
        return "members.errors.rateLimited";
      case "unavailable":
        return "members.errors.unavailable";
    }
    if (error.status === 503) {
      return "members.errors.unavailable";
    }
  }
  return "members.errors.writeFailed";
}

// Erreurs de champ d'une invitation refusée par l'API (422), en clés de dictionnaire.
export function invitationFieldErrors(error: unknown): InvitationErrors {
  const out: InvitationErrors = {};
  if (error instanceof ValidationError) {
    for (const { field } of error.fields) {
      const known = INVITATION_FIELDS.find((name) => name === field);
      if (known) {
        out[known] = `members.errors.${known}`;
      }
    }
  }
  return out;
}
