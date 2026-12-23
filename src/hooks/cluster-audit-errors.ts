import type { MessageKey } from "@/i18n";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";

// Maps a GET failure to the message shown in place of the report.
export function loadFailureMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "audit.errors.loadForbidden";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "audit.errors.loadUnavailable";
  }
  return "audit.errors.loadFailed";
}

// Maps a POST or polling failure to the message shown under the launch action.
export function launchFailureMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "audit.errors.launchForbidden";
  }
  if (error instanceof NotFoundError) {
    return "audit.errors.launchUnknown";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "audit.errors.launchUnavailable";
  }
  return "audit.errors.launchFailed";
}
