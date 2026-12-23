"use client";

import { useState } from "react";
import type { MessageKey } from "@/i18n";
import type {
  InvitationErrors,
  Member,
  MemberInvitation,
  MembersOverview,
} from "@/models";
import { NotFoundError } from "@/services/http";
import {
  getMembers,
  inviteMember,
  removeMember,
  setMemberActive,
  updateMemberRoles,
} from "@/services/members.service";
import {
  invitationFieldErrors,
  membersLoadMessage,
  membersWriteMessage,
} from "./members-errors";
import { usePolling } from "./use-polling";

// Relecture périodique : une invitation acceptée ou un changement fait dans Zitadel finit par apparaître.
export const MEMBERS_REFRESH_INTERVAL_MS = 30_000;

// Lecture définie hors du composant : elle reste stable d'un rendu à l'autre.
function loadMembers(): Promise<MembersOverview> {
  return getMembers();
}

// Résultat d'une écriture : null si elle a abouti, sinon le message à afficher (et les champs fautifs d'une invitation).
export interface MemberWriteResult {
  error: MessageKey | null;
  fields: InvitationErrors;
}

// Contrôleur de la page Membres : liste relue périodiquement et écritures qui la rechargent ensuite.
export interface MembersController {
  overview: MembersOverview | null;
  loading: boolean;
  forbidden: boolean;
  loadError: MessageKey | null;
  // Identifiant du membre en cours de modification (« invite » pour une invitation), pour l'état des boutons.
  busy: string | null;
  invite: (invitation: MemberInvitation) => Promise<MemberWriteResult>;
  setRoles: (member: Member, roles: string[]) => Promise<MemberWriteResult>;
  setActive: (member: Member, active: boolean) => Promise<MemberWriteResult>;
  remove: (member: Member) => Promise<MemberWriteResult>;
}

const DONE: MemberWriteResult = { error: null, fields: {} };

export function useMembers(): MembersController {
  const list = usePolling(loadMembers, {
    intervalMs: MEMBERS_REFRESH_INTERVAL_MS,
  });
  const [busy, setBusy] = useState<string | null>(null);

  // Lance une écriture, recharge la liste et traduit l'échec ; un membre disparu recharge aussi la liste.
  async function write(
    id: string,
    action: () => Promise<unknown>,
  ): Promise<MemberWriteResult> {
    setBusy(id);
    try {
      await action();
      list.refresh();
      return DONE;
    } catch (error) {
      if (error instanceof NotFoundError) {
        list.refresh();
      }
      return {
        error: membersWriteMessage(error),
        fields: invitationFieldErrors(error),
      };
    } finally {
      setBusy(null);
    }
  }

  return {
    overview: list.data,
    loading: list.loading,
    forbidden: list.forbidden,
    loadError: list.error ? membersLoadMessage(list.error) : null,
    busy,
    invite: (invitation) => write("invite", () => inviteMember(invitation)),
    setRoles: (member, roles) =>
      write(member.id, () => updateMemberRoles(member.id, roles)),
    setActive: (member, active) =>
      write(member.id, () => setMemberActive(member.id, active)),
    remove: (member) => write(member.id, () => removeMember(member.id)),
  };
}
