"use client";

import { useId, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import {
  CLUSTER_ENVIRONMENTS,
  validateRegistration,
  type ClusterEnvironment,
  type ClusterRegistrationRequest,
  type RegistrationErrors,
} from "@/models";

// Nom proposé par défaut : c'est celui de la plateforme, à valider ou corriger.
export const DEFAULT_CLUSTER_NAME = "devzone";

// Props du formulaire : état d'envoi, erreur de création, et demande validée.
export interface RegistrationFormProps {
  submitting: boolean;
  error: MessageKey | null;
  onSubmit: (request: ClusterRegistrationRequest) => void;
}

// Formulaire « Connecter votre cluster » : nom (prérempli) et environnement, puis génération de la commande.
// Pourquoi la validation avant l'envoi : une erreur de saisie s'affiche sur le champ, sans aller-retour réseau.
export function RegistrationForm({
  submitting,
  error,
  onSubmit,
}: RegistrationFormProps) {
  const { t } = useI18n();
  const nameId = useId();
  const nameErrorId = useId();
  const environmentId = useId();
  const [name, setName] = useState(DEFAULT_CLUSTER_NAME);
  const [environment, setEnvironment] = useState<ClusterEnvironment>("dev");
  const [errors, setErrors] = useState<RegistrationErrors>({});

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const request: ClusterRegistrationRequest = {
      name: name.trim(),
      environment,
    };
    const found = validateRegistration(request);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit(request);
    }
  }

  const inputClass =
    "border-line bg-paper text-graphite focus-visible:outline-signal h-10 w-full rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={t("setup.form")}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="font-medium">
          {t("setup.name")}
        </label>
        <input
          id={nameId}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? nameErrorId : undefined}
          autoComplete="off"
          className={`${inputClass} ${errors.name ? "border-critical" : ""}`}
        />
        {errors.name ? (
          <p id={nameErrorId} className="text-critical text-sm">
            {t(errors.name)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={environmentId} className="font-medium">
          {t("setup.environment")}
        </label>
        <select
          id={environmentId}
          value={environment}
          onChange={(event) =>
            setEnvironment(event.target.value as ClusterEnvironment)
          }
          className={inputClass}
        >
          {CLUSTER_ENVIRONMENTS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p role="alert" className="text-critical text-sm">
          {t(error)}
        </p>
      ) : null}

      <div>
        <Button type="submit" loading={submitting}>
          {t("setup.generate")}
        </Button>
      </div>
    </form>
  );
}
