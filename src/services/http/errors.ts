// Erreur générique d'appel à l'API : statut HTTP, ou 0 quand la requête n'a pas abouti (réseau).
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Droits insuffisants (401/403) : l'API refuse, l'interface ne doit pas réessayer.
export class ForbiddenError extends ApiError {
  constructor(status: number = 403) {
    super(status, "Accès refusé par l'API");
    this.name = "ForbiddenError";
  }
}

// Ressource ou route inconnue côté API (404).
export class NotFoundError extends ApiError {
  constructor() {
    super(404, "Ressource introuvable dans l'API");
    this.name = "NotFoundError";
  }
}
