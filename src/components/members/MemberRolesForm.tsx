"use client";

import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { ROLES_REQUIRED, type Member, type MemberRole } from "@/models";
import { RoleChecklist } from "./RoleChecklist";

// Props : rôles proposés, membre modifié, envoi en cours, erreur de l'API, envoi et annulation.
export interface MemberRolesFormProps {
  roles: MemberRole[];
  member: Member;
  submitting: boolean;
  error: MessageKey | null;
  onSubmit: (roles: string[]) => void;
  onCancel: () => void;
}

// Modification des rôles d'un membre : au moins un rôle, comme l'exige l'API.
export function MemberRolesForm({
  roles,
  member,
  submitting,
  error,
  onSubmit,
  onCancel,
}: MemberRolesFormProps) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<string[]>(member.roles);
  const [empty, setEmpty] = useState(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmpty(selected.length === 0);
    if (selected.length > 0) {
      onSubmit(selected);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={t("members.editRolesTitle", { name: member.displayName })}
      className="flex flex-col gap-4"
    >
      <RoleChecklist
        roles={roles}
        selected={selected}
        onChange={setSelected}
        error={empty ? ROLES_REQUIRED : undefined}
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
          {t("members.save")}
        </Button>
      </div>
    </form>
  );
}
