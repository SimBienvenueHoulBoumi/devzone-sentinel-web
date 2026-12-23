import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivitySettingsSection } from "./ActivitySettingsSection";
import { t, textPattern } from "@/i18n/testing";

afterEach(cleanup);

// Rend la section modifiable avec un délai donné et un enregistrement simulé.
function renderEditable(days = 7, onSave = vi.fn().mockResolvedValue(null)) {
  render(
    <ActivitySettingsSection retentionDays={days} canEdit onSave={onSave} />,
  );
  return onSave;
}

describe("ActivitySettingsSection", () => {
  it("shows the current retention and the help text", () => {
    renderEditable(7);

    expect(
      (screen.getByLabelText(t("settings.days")) as HTMLInputElement).value,
    ).toBe("7");
    expect(screen.getByText(t("settings.help"))).toBeTruthy();
  });

  it("saves the typed number of days", async () => {
    const onSave = renderEditable(7);

    fireEvent.change(screen.getByLabelText(t("settings.days")), {
      target: { value: "30" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(30));
  });

  it("sends 0 and disables the field when never delete is checked", async () => {
    const onSave = renderEditable(7);

    fireEvent.click(screen.getByLabelText(t("settings.never")));
    expect(
      (screen.getByLabelText(t("settings.days")) as HTMLInputElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(0));
  });

  it("starts with never delete checked when the retention is 0", () => {
    renderEditable(0);

    expect(
      (screen.getByLabelText(t("settings.never")) as HTMLInputElement).checked,
    ).toBe(true);
  });

  it("refuses out-of-range values without calling onSave", () => {
    const onSave = renderEditable(7);

    fireEvent.change(screen.getByLabelText(t("settings.days")), {
      target: { value: "4000" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));

    expect(screen.getByRole("alert").textContent).toBe(
      t("settings.range", { min: 1, max: 3650 }),
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows the translated failure returned by onSave under the field", async () => {
    const onSave = vi.fn().mockResolvedValue("settings.rejected");
    renderEditable(7, onSave);

    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        t("settings.rejected"),
      ),
    );
  });

  it("shows a generic failure when onSave throws", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("network"));
    renderEditable(7, onSave);

    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Enregistrement impossible",
      ),
    );
  });

  it("is read-only without edit rights", () => {
    render(
      <ActivitySettingsSection
        retentionDays={null}
        canEdit={false}
        onSave={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: t("settings.save") }),
    ).toBeNull();
    expect(screen.getByText(textPattern("settings.adminOnly"))).toBeTruthy();
  });
});
