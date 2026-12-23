"use client";

import { useId } from "react";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { MemberRole } from "@/models";

// Props : rôles proposés, rôles cochés, changement, et erreur éventuelle du groupe.
export interface RoleChecklistProps {
  roles: MemberRole[];
  selected: string[];
  onChange: (roles: string[]) => void;
  error?: MessageKey;
}

// Cases à cocher des rôles, groupées sous une légende ; la clé technique suit le libellé pour lever toute ambiguïté.
export function RoleChecklist({
  roles,
  selected,
  onChange,
  error,
}: RoleChecklistProps) {
  const { t } = useI18n();
  const hintId = useId();
  const errorId = useId();

  function toggle(key: string, checked: boolean) {
    onChange(
      checked ? [...selected, key] : selected.filter((role) => role !== key),
    );
  }

  return (
    <fieldset
      aria-describedby={error ? `${hintId} ${errorId}` : hintId}
      className="flex flex-col gap-2"
    >
      <legend className="font-medium">{t("members.roles")}</legend>
      <p id={hintId} className="text-muted text-sm">
        {t("members.rolesHint")}
      </p>
      <ul className="flex flex-col gap-1">
        {roles.map((role) => (
          <li key={role.key}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selected.includes(role.key)}
                onChange={(event) => toggle(role.key, event.target.checked)}
                className="accent-signal-strong size-4"
              />
              <span>{role.displayName || role.key}</span>
              <code className="text-muted text-xs">{role.key}</code>
            </label>
          </li>
        ))}
      </ul>
      {error ? (
        <p id={errorId} className="text-critical text-sm">
          {t(error)}
        </p>
      ) : null}
    </fieldset>
  );
}
