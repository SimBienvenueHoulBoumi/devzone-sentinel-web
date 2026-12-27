"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { AccessDenied } from "@/components/common";
import {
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
  useToast,
} from "@/components/ui";
import { useMembers } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { InvitationErrors, Member } from "@/models";

// Action sensible en attente de confirmation.
type Pending = { kind: "deactivate" | "remove"; member: Member } | null;

// Page Membres : liste, invitation, rôles, activation et retrait ; chaque écriture est confirmée par une notification.
// Pourquoi l'erreur dans la modale ouverte : elle reste à côté de la saisie qui l'a provoquée.
export function MembersView() {
  const { t } = useI18n();
  const { notify } = useToast();
  const members = useMembers();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState<MessageKey | null>(null);
  const [inviteFields, setInviteFields] = useState<InvitationErrors>({});
  const [editing, setEditing] = useState<Member | null>(null);
  const [editError, setEditError] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [actionError, setActionError] = useState<MessageKey | null>(null);

  if (members.forbidden) {
    return <AccessDenied />;
  }

  const overview = members.overview;
  const roles = overview?.roles ?? [];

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

      {overview ? (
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
            roles={roles}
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
            roles={roles}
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
