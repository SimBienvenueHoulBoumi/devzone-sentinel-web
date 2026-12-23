import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n/testing";
import type { Member } from "@/models";
import { MembersTable } from "./MembersTable";

const ROLES = [
  { key: "portail", displayName: "Service portal" },
  { key: "superadmin", displayName: "Superadmin" },
];

function member(id: string, name: string, state: Member["state"]): Member {
  return {
    id,
    userName: id,
    email: `${id}@example.org`,
    displayName: name,
    roles: ["portail"],
    state,
  };
}

describe("MembersTable", () => {
  afterEach(() => {
    cleanup();
  });

  it("offers the actions that fit each state", () => {
    const onSetActive = vi.fn();
    const onRemove = vi.fn();
    render(
      <MembersTable
        roles={ROLES}
        members={[
          member("u1", "Ada", "active"),
          member("u2", "Bob", "invited"),
          member("u3", "Cy", "inactive"),
        ]}
        busy={null}
        onEditRoles={vi.fn()}
        onSetActive={onSetActive}
        onRemove={onRemove}
      />,
    );
    const rows = within(
      screen.getByRole("table", { name: t("members.table") }),
    ).getAllByRole("row");
    expect(rows[1].textContent).toContain("Service portal");
    expect(rows[1].textContent).toContain(t("members.states.active"));
    // Invitation en attente : ni désactivation ni réactivation.
    expect(
      within(rows[2]).queryByRole("button", {
        name: t("members.deactivateLabel", { name: "Bob" }),
      }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: t("members.deactivateLabel", { name: "Ada" }),
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: t("members.reactivateLabel", { name: "Cy" }),
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: t("members.removeLabel", { name: "Bob" }),
      }),
    );
    expect(onSetActive.mock.calls.map(([m, active]) => [m.id, active])).toEqual(
      [
        ["u1", false],
        ["u3", true],
      ],
    );
    expect(onRemove.mock.calls[0][0].id).toBe("u2");
  });
});
