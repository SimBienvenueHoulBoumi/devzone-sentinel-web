"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { AccessDenied } from "@/components/common";
import {
  AccessTable,
  InviteMemberForm,
  MemberRolesForm,
  MembersTable,
} from "@/components/members";
import {
  Alert,
  Button,
  ConfirmDialog,
  Modal,
  Skeleton,
  Tabs,
  useToast,
} from "@/components/ui";
import { useMembers } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import {
  accessLevel,
  ACCESS_LEVELS,
  offeredRoles,
  rolesWithAccess,
  serviceAccess,
  type AccessLevel,
  type InvitationErrors,
  type Member,
  type ServiceAccess,
} from "@/models";

// Action sensible en attente de confirmation.
type Pending = { kind: "deactivate" | "remove"; member: Member } | null;

// Changement d'accès demandé, et celui qui attend une confirmation (réduire son propre accès).
interface AccessChange {
  member: Member;
  access: ServiceAccess;
  level: AccessLevel | null;
}

// Page Membres : liste, invitation, rôles, activation et retrait ; chaque écriture est confirmée par une notification.
// Pourquoi l'erreur dans la modale ouverte : elle reste à côté de la saisie qui l'a provoquée.
export function MembersView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const members = useMembers();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState<MessageKey | null>(null);
  const [inviteFields, setInviteFields] = useState<InvitationErrors>({});
  const [editing, setEditing] = useState<Member | null>(null);
  const [editError, setEditError] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [actionError, setActionError] = useState<MessageKey | null>(null);

  const [tab, setTab] = useState("members");
  const [ownChange, setOwnChange] = useState<AccessChange | null>(null);

  if (members.forbidden) {
    return <AccessDenied />;
  }

  const overview = members.overview;
  const roles = overview?.roles ?? [];
  const services = serviceAccess(roles, locale);

  function closeInvite() {
    setInviteOpen(false);
    setInviteError(null);
    setInviteFields({});
  }

  function closeEdit() {
    setEditing(null);
    setEditError(null);
  }

  async function setActive(member: Member, active: boolean) {
    const result = await members.setActive(member, active);
    setPending(null);
    setActionError(result.error);
    if (!result.error) {
      notify({
        tone: "ok",
        title: t(
          active ? "members.done.reactivated" : "members.done.deactivated",
          {
            name: member.displayName,
          },
        ),
      });
    }
  }

  async function remove(member: Member) {
    const result = await members.remove(member);
    setPending(null);
    setActionError(result.error);
    if (!result.error) {
      notify({
        tone: "ok",
        title: t("members.done.removed", { name: member.displayName }),
      });
    }
  }

  async function saveAccess({ member, access, level }: AccessChange) {
    const selected = rolesWithAccess(member, access, level);
    if (selected.length === 0) {
      setActionError("members.access.last");
      return;
    }
    const result = await members.setRoles(member, selected);
    setOwnChange(null);
    setActionError(result.error);
    if (!result.error) {
      notify({
        tone: "ok",
        title: t("members.access.done", {
          name: member.displayName,
          service: access.name,
        }),
      });
    }
  }

  // Réduire son propre accès se confirme : on s'en rendrait compte seulement en ouvrant le service.
  function changeAccess(change: AccessChange) {
    const rank = (level: AccessLevel | null) =>
      level ? ACCESS_LEVELS.indexOf(level) : -1;
    const current = accessLevel(change.member, change.access);
    if (change.member.self && rank(change.level) < rank(current)) {
      setOwnChange(change);
      return;
    }
    void saveAccess(change);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            {t("nav.members")}
          </h1>
          <p className="text-muted mt-1 text-sm">{t("members.subtitle")}</p>
        </div>
        <Button
          onClick={() => setInviteOpen(true)}
          disabled={!overview || roles.length === 0}
        >
          <UserPlus aria-hidden="true" size={16} />
          {t("members.invite")}
        </Button>
      </div>

      {members.loadError ? (
        <Alert
          level={
            members.loadError === "members.errors.unavailable"
              ? "info"
              : "critical"
          }
        >
          {t(members.loadError)}
        </Alert>
      ) : null}
      {actionError ? <Alert level="critical">{t(actionError)}</Alert> : null}

      <Tabs
        label={t("members.tabs.label")}
        items={[
          { id: "members", label: t("members.tabs.members") },
          { id: "access", label: t("members.tabs.access") },
        ]}
        activeId={tab}
        onChange={setTab}
      />

      {overview && tab === "access" ? (
        services.length === 0 ? (
          <Alert level="info">{t("members.access.unsupported")}</Alert>
        ) : (
          <div
            role="tabpanel"
            aria-label={t("members.tabs.access")}
            className="flex flex-col gap-4"
          >
            <p className="text-muted text-sm">{t("members.access.text")}</p>
            <AccessTable
              services={services}
              members={overview.members}
              busy={members.busy}
              onChange={(member, access, level) =>
                changeAccess({ member, access, level })
              }
            />
          </div>
        )
      ) : overview ? (
        <MembersTable
          roles={roles}
          members={overview.members}
          busy={members.busy}
          onEditRoles={setEditing}
          onSetActive={(member, active) =>
            active
              ? void setActive(member, true)
              : setPending({ kind: "deactivate", member })
          }
          onRemove={(member) => setPending({ kind: "remove", member })}
        />
      ) : members.loadError ? null : (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">{t("members.loading")}</span>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}

      <Modal
        open={inviteOpen}
        title={t("members.inviteTitle")}
        onClose={closeInvite}
      >
        {inviteOpen ? (
          <InviteMemberForm
            roles={offeredRoles(roles)}
            submitting={members.busy === "invite"}
            error={inviteError}
            fieldErrors={inviteFields}
            onCancel={closeInvite}
            onSubmit={async (invitation) => {
              const result = await members.invite(invitation);
              if (result.error) {
                setInviteError(result.error);
                setInviteFields(result.fields);
                return;
              }
              closeInvite();
              notify({
                tone: "ok",
                title: t("members.done.invited", {
                  email: invitation.email.trim(),
                }),
              });
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={editing !== null}
        title={
          editing
            ? t("members.editRolesTitle", { name: editing.displayName })
            : ""
        }
        onClose={closeEdit}
      >
        {editing ? (
          <MemberRolesForm
            key={editing.id}
            roles={offeredRoles(roles, editing.roles)}
            member={editing}
            submitting={members.busy === editing.id}
            error={editError}
            onCancel={closeEdit}
            onSubmit={async (selected) => {
              const result = await members.setRoles(editing, selected);
              if (result.error) {
                setEditError(result.error);
                return;
              }
              notify({
                tone: "ok",
                title: t("members.done.roles", { name: editing.displayName }),
              });
              closeEdit();
            }}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={ownChange !== null}
        tone="danger"
        title={t("members.access.confirmTitle", {
          service: ownChange?.access.name ?? "",
        })}
        description={t("members.access.confirmText", {
          service: ownChange?.access.name ?? "",
        })}
        confirmLabel={t("members.access.confirm")}
        cancelLabel={t("members.cancel")}
        loading={ownChange !== null && members.busy === ownChange.member.id}
        onCancel={() => setOwnChange(null)}
        onConfirm={() => {
          if (ownChange) {
            void saveAccess(ownChange);
          }
        }}
      />

      <ConfirmDialog
        open={pending !== null}
        tone="danger"
        title={
          pending
            ? t(
                pending.kind === "remove"
                  ? "members.removeTitle"
                  : "members.deactivateTitle",
                { name: pending.member.displayName },
              )
            : ""
        }
        description={
          pending
            ? t(
                pending.kind === "remove"
                  ? "members.removeText"
                  : "members.deactivateText",
                { name: pending.member.displayName },
              )
            : ""
        }
        confirmLabel={
          pending?.kind === "remove"
            ? t("members.remove")
            : t("members.deactivate")
        }
        cancelLabel={t("members.cancel")}
        loading={pending !== null && members.busy === pending.member.id}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) {
            return;
          }
          if (pending.kind === "remove") {
            void remove(pending.member);
          } else {
            void setActive(pending.member, false);
          }
        }}
      />
    </section>
  );
}
