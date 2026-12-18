// Erreur générique d'appel à l'API : statut HTTP, ou 0 quand la requête n'a pas abouti (réseau).
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Erreur de champ renvoyée par l'API sur une 422 : clé du réglage et message lisible.
export interface FieldError {
  field: string;
  message: string;
}

// Valeurs refusées par l'API (422) : la liste des champs fautifs permet d'afficher l'erreur sous chaque champ.
export class ValidationError extends ApiError {
  readonly fields: FieldError[];

  constructor(fields: FieldError[]) {
    super(422, "Valeurs refusées par l'API");
    this.name = "ValidationError";
    this.fields = fields;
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
