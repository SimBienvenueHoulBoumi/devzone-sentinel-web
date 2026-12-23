"use client";

import { useId, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import {
  validateInvitation,
  type InvitationErrors,
  type InvitationField,
  type MemberInvitation,
  type MemberRole,
} from "@/models";
import { RoleChecklist } from "./RoleChecklist";

// Rôle coché par défaut : l'accès au portail des services, le plus courant.
export const DEFAULT_INVITATION_ROLE = "portail";

// Props : rôles proposés, envoi en cours, erreurs renvoyées par l'API, envoi et annulation.
export interface InviteMemberFormProps {
  roles: MemberRole[];
  submitting: boolean;
  error: MessageKey | null;
  fieldErrors: InvitationErrors;
  onSubmit: (invitation: MemberInvitation) => void;
  onCancel: () => void;
}

// Champs texte du formulaire, dans l'ordre d'affichage, avec leur type de saisie.
const TEXT_FIELDS: readonly {
  name: Exclude<InvitationField, "roles">;
  type: "email" | "text";
  autoComplete: string;
}[] = [
  { name: "email", type: "email", autoComplete: "off" },
  { name: "givenName", type: "text", autoComplete: "off" },
  { name: "familyName", type: "text", autoComplete: "off" },
];

// Formulaire d'invitation : validé avant l'envoi comme par l'API ; les refus de l'API s'affichent sous le champ concerné.
export function InviteMemberForm({
  roles,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  onCancel,
}: InviteMemberFormProps) {
  const { t } = useI18n();
  const baseId = useId();
  const [values, setValues] = useState<MemberInvitation>(() => ({
    email: "",
    givenName: "",
    familyName: "",
    roles: roles.some((role) => role.key === DEFAULT_INVITATION_ROLE)
      ? [DEFAULT_INVITATION_ROLE]
      : [],
  }));
  const [localErrors, setLocalErrors] = useState<InvitationErrors>({});
  const errors = { ...fieldErrors, ...localErrors };

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateInvitation(values);
    setLocalErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit(values);
    }
  }

  const inputClass =
    "border-line bg-paper text-graphite focus-visible:outline-signal h-10 w-full rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={t("members.inviteTitle")}
      className="flex flex-col gap-4"
    >
      <p className="text-muted text-sm">{t("members.inviteText")}</p>
      {TEXT_FIELDS.map(({ name, type, autoComplete }) => {
        const id = `${baseId}-${name}`;
        const fieldError = errors[name];
        return (
          <div key={name} className="flex flex-col gap-1">
            <label htmlFor={id} className="font-medium">
              {t(`members.${name}`)}
            </label>
            <input
              id={id}
              type={type}
              value={values[name]}
              onChange={(event) =>
                setValues({ ...values, [name]: event.target.value })
              }
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? `${id}-error` : undefined}
              autoComplete={autoComplete}
              className={`${inputClass} ${fieldError ? "border-critical" : ""}`}
            />
            {fieldError ? (
              <p id={`${id}-error`} className="text-critical text-sm">
                {t(fieldError)}
              </p>
            ) : null}
          </div>
        );
      })}
      <RoleChecklist
        roles={roles}
        selected={values.roles}
        onChange={(selected) => setValues({ ...values, roles: selected })}
        error={errors.roles}
      />
      {error ? (
        <p role="alert" className="text-critical text-sm">
          {t(error)}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("members.cancel")}
        </Button>
        <Button type="submit" loading={submitting}>
          {t("members.send")}
        </Button>
      </div>
    </form>
  );
}
