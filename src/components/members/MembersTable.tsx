"use client";

import {
  Button,
  StatusBadge,
  Table,
  type StatusLevel,
  type TableColumn,
} from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import {
  roleLabel,
  type Member,
  type MemberRole,
  type MemberState,
} from "@/models";

// Niveau d'état affiché pour chaque état de membre (icône et mot, jamais la couleur seule).
const STATE_LEVEL: Record<MemberState, StatusLevel> = {
  active: "ok",
  invited: "info",
  inactive: "unknown",
};

// Props : rôles proposés (libellés), membres, membre en cours de modification et actions demandées.
export interface MembersTableProps {
  roles: MemberRole[];
  members: Member[];
  busy: string | null;
  onEditRoles: (member: Member) => void;
  onSetActive: (member: Member, active: boolean) => void;
  onRemove: (member: Member) => void;
}

// Tableau des membres : nom et e-mail, rôles, état et actions ; chaque bouton nomme le membre visé pour les lecteurs d'écran.
export function MembersTable({
  roles,
  members,
  busy,
  onEditRoles,
  onSetActive,
  onRemove,
}: MembersTableProps) {
  const { t } = useI18n();

  const columns: TableColumn<Member>[] = [
    {
      key: "name",
      header: t("members.name"),
      cell: (member) => (
        <span className="flex flex-col">
          <span className="font-medium">{member.displayName}</span>
          <span className="text-muted text-sm">{member.email}</span>
        </span>
      ),
      sortValue: (member) => member.displayName.toLowerCase(),
    },
    {
      key: "roles",
      header: t("members.roles"),
      cell: (member) => (
        <ul className="flex flex-wrap gap-1">
          {member.roles.map((key) => (
            <li
              key={key}
              className="border-line bg-mist rounded-full border px-2 py-0.5 text-xs"
            >
              {roleLabel(roles, key)}
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: "state",
      header: t("members.state"),
      cell: (member) => (
        <StatusBadge
          level={STATE_LEVEL[member.state]}
          label={t(`members.states.${member.state}`)}
        />
      ),
      sortValue: (member) => member.state,
    },
    {
      key: "actions",
      header: t("members.actions"),
      align: "right",
      cell: (member) => {
        const name = member.displayName;
        const pending = busy === member.id;
        return (
          <span className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              aria-label={t("members.editRolesLabel", { name })}
              disabled={pending}
              onClick={() => onEditRoles(member)}
            >
              {t("members.editRoles")}
            </Button>
            {member.state === "inactive" ? (
              <Button
                size="sm"
                variant="secondary"
                aria-label={t("members.reactivateLabel", { name })}
                loading={pending}
                onClick={() => onSetActive(member, true)}
              >
                {t("members.reactivate")}
              </Button>
            ) : member.state === "active" ? (
              <Button
                size="sm"
                variant="secondary"
                aria-label={t("members.deactivateLabel", { name })}
                disabled={pending}
                onClick={() => onSetActive(member, false)}
              >
                {t("members.deactivate")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="danger"
              aria-label={t("members.removeLabel", { name })}
              disabled={pending}
              onClick={() => onRemove(member)}
            >
              {t("members.remove")}
            </Button>
          </span>
        );
      },
    },
  ];

  return (
    <Table
      caption={t("members.table")}
      columns={columns}
      rows={members}
      getRowKey={(member) => member.id}
      filterText={(member) =>
        `${member.displayName} ${member.email} ${member.roles.join(" ")}`
      }
      pageSize={20}
      emptyTitle={t("members.none")}
      emptyDescription={t("members.noneText")}
    />
  );
}
