import type { MessageKey } from "@/i18n";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";

// Maps a GET failure to the message shown in place of the catalog.
export function bootstrapLoadMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "base.errors.loadForbidden";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "base.errors.loadUnavailable";
  }
  return "base.errors.loadFailed";
}

// Maps a POST or polling failure to the message shown under the action, using the API code of a 400 or 409.
export function bootstrapLaunchMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "base.errors.launchForbidden";
  }
  if (error instanceof NotFoundError) {
    return "base.errors.launchUnknown";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "invalid_modules":
        return "base.errors.invalidModules";
      case "profile_unknown":
        return "base.errors.profileUnknown";
      case "bootstrap_not_allowed":
        return "base.errors.notAllowed";
      case "insufficient_memory":
        return "base.errors.insufficientMemory";
      case "invalid_domain":
        return "base.errors.invalidDomain";
      case "domain_locked":
        return "base.refusals.domain_locked";
    }
    if (error.status === 503) {
      return "base.errors.launchUnavailable";
    }
  }
  return "base.errors.launchFailed";
}

// Maps a DELETE or polling failure of a module removal to the message shown in the base section.
export function moduleRemovalMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "base.removeErrors.forbidden";
  }
  if (error instanceof NotFoundError) {
    return "base.errors.launchUnknown";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "invalid_modules":
        return "base.removeErrors.invalidModule";
      case "bootstrap_not_allowed":
        return "base.errors.notAllowed";
      case "module_not_installed":
        return "base.removeErrors.notInstalled";
      case "module_removing":
        return "base.removeErrors.removing";
      case "not_erasable":
        return "base.removeErrors.notErasable";
    }
    if (error.status === 503) {
      return "base.errors.launchUnavailable";
    }
  }
  return "base.removeErrors.failed";
}

// Maps a PUT or polling failure of a standby request to the message shown in the base section.
export function moduleStandbyMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "base.standbyErrors.forbidden";
  }
  if (error instanceof NotFoundError) {
    return "base.errors.launchUnknown";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "bootstrap_not_allowed":
        return "base.errors.notAllowed";
      case "module_not_installed":
        return "base.removeErrors.notInstalled";
      case "standby_unsupported":
        return "base.standbyErrors.unsupported";
    }
    if (error.status === 503) {
      return "base.errors.launchUnavailable";
    }
  }
  return "base.standbyErrors.failed";
}

// Maps a PUT or polling failure of a version change to the message shown on the services page.
export function moduleVersionMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "serviceUpdate.errors.forbidden";
  }
  if (error instanceof NotFoundError) {
    return "base.errors.launchUnknown";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "bootstrap_not_allowed":
        return "base.errors.notAllowed";
      case "module_not_installed":
        return "base.removeErrors.notInstalled";
      case "no_version":
        return "serviceUpdate.errors.noVersion";
      case "module_asleep":
        return "serviceUpdate.errors.asleep";
      case "module_updating":
      case "module_removing":
        return "base.refusals.busy";
    }
    if (error.status === 503) {
      return "base.errors.launchUnavailable";
    }
  }
  return "serviceUpdate.errors.failed";
}

// Maps a PUT or polling failure of the settings of a service to the message shown on the services page.
export function moduleSettingsMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "memory.errors.forbidden";
  }
  if (error instanceof NotFoundError) {
    return "base.errors.launchUnknown";
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case "bootstrap_not_allowed":
        return "base.errors.notAllowed";
      case "module_not_installed":
        return "base.removeErrors.notInstalled";
      case "settings_unsupported":
        return "memory.errors.unsupported";
    }
    if (error.status === 503) {
      return "base.errors.launchUnavailable";
    }
  }
  return "memory.errors.failed";
}
