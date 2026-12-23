import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n/testing";
import { InviteMemberForm } from "./InviteMemberForm";

const ROLES = [
  { key: "portail", displayName: "Service portal" },
  { key: "superadmin", displayName: "Superadmin" },
];

function renderForm(onSubmit = vi.fn()) {
  render(
    <InviteMemberForm
      roles={ROLES}
      submitting={false}
      error={null}
      fieldErrors={{}}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return onSubmit;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByRole("textbox", { name: label }), {
    target: { value },
  });
}

describe("InviteMemberForm", () => {
  afterEach(() => {
    cleanup();
  });

  it("refuses an incomplete invitation without submitting", () => {
    const onSubmit = renderForm();
    fireEvent.click(screen.getByRole("button", { name: t("members.send") }));
    expect(screen.getByText(t("members.errors.email"))).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the values with the portal role checked by default", () => {
    const onSubmit = renderForm();
    fill(t("members.email"), "ada@example.org");
    fill(t("members.givenName"), "Ada");
    fill(t("members.familyName"), "Lovelace");
    fireEvent.click(screen.getByRole("checkbox", { name: /Superadmin/ }));
    fireEvent.click(screen.getByRole("button", { name: t("members.send") }));
    expect(onSubmit).toHaveBeenCalledWith({
      email: "ada@example.org",
      givenName: "Ada",
      familyName: "Lovelace",
      roles: ["portail", "superadmin"],
    });
  });
});
