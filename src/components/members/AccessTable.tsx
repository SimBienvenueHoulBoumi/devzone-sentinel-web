"use client";

import { Table, type TableColumn } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import {
  accessLevel,
  CONSOLE_SERVICE,
  type AccessLevel,
  type Member,
  type ServiceAccess,
} from "@/models";

// Props : services réglables, membres, membre en cours de modification et changement demandé.
export interface AccessTableProps {
  services: ServiceAccess[];
  members: Member[];
  busy: string | null;
  onChange: (
    member: Member,
    access: ServiceAccess,
    level: AccessLevel | null,
  ) => void;
}

// Tableau des accès : une ligne par membre, une colonne par service, un niveau à choisir dans chaque case.
export function AccessTable({
  services,
  members,
  busy,
  onChange,
}: AccessTableProps) {
  const { t } = useI18n();

  const columns: TableColumn<Member>[] = [
    {
      key: "name",
      header: t("members.name"),
      cell: (member) => (
        <span className="flex flex-col">
          <span className="font-medium">
            {member.displayName}
            {member.self ? (
              <span className="text-muted font-normal">
                {" "}
                {t("members.access.self")}
              </span>
            ) : null}
          </span>
          <span className="text-muted text-sm">{member.email}</span>
        </span>
      ),
      sortValue: (member) => member.displayName.toLowerCase(),
    },
    ...services.map((access): TableColumn<Member> => ({
      key: access.service,
      header: access.name,
      cell: (member) => (
        <select
          aria-label={t("members.access.label", {
            name: member.displayName,
            service: access.name,
          })}
          value={accessLevel(member, access) ?? ""}
          // Son propre accès à la console ne se retire pas : personne ne pourrait plus le rendre.
          disabled={
            busy === member.id ||
            (member.self === true && access.service === CONSOLE_SERVICE)
          }
          onChange={(event) =>
            onChange(
              member,
              access,
              access.levels.find((l) => l.level === event.target.value)
                ?.level ?? null,
            )
          }
          className="border-line bg-surface focus-visible:outline-signal rounded-md border px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
        >
          <option value="">{t("members.access.levels.none")}</option>
          {access.levels.map(({ level }) => (
            <option key={level} value={level}>
              {t(`members.access.levels.${level}`)}
            </option>
          ))}
        </select>
      ),
    })),
  ];

  return (
    <Table
      caption={t("members.access.table")}
      columns={columns}
      rows={members}
      getRowKey={(member) => member.id}
      filterText={(member) => `${member.displayName} ${member.email}`}
      pageSize={20}
      emptyTitle={t("members.none")}
      emptyDescription={t("members.noneText")}
    />
  );
}
