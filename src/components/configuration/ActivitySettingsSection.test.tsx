import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivitySettingsSection } from "./ActivitySettingsSection";

afterEach(cleanup);

// Rend la section modifiable avec un délai donné et un enregistrement simulé.
function renderEditable(
  days = 7,
  onSave = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <ActivitySettingsSection retentionDays={days} canEdit onSave={onSave} />,
  );
  return onSave;
}

describe("ActivitySettingsSection", () => {
  it("shows the current retention and the help text", () => {
    renderEditable(7);

    expect(
      (
        screen.getByLabelText(
          /Conserver les activités résolues/,
        ) as HTMLInputElement
      ).value,
    ).toBe("7");
    expect(
      screen.getByText("Une alerte encore ouverte n'est jamais supprimée."),
    ).toBeTruthy();
  });

  it("saves the typed number of days", async () => {
    const onSave = renderEditable(7);

    fireEvent.change(
      screen.getByLabelText(/Conserver les activités résolues/),
      {
        target: { value: "30" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(30));
  });

  it("sends 0 and disables the field when never delete is checked", async () => {
    const onSave = renderEditable(7);

    fireEvent.click(screen.getByLabelText("Ne jamais supprimer"));
    expect(
      (
        screen.getByLabelText(
          /Conserver les activités résolues/,
        ) as HTMLInputElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(0));
  });

  it("starts with never delete checked when the retention is 0", () => {
    renderEditable(0);

    expect(
      (screen.getByLabelText("Ne jamais supprimer") as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it("refuses out-of-range values without calling onSave", () => {
    const onSave = renderEditable(7);

    fireEvent.change(
      screen.getByLabelText(/Conserver les activités résolues/),
      {
        target: { value: "4000" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(screen.getByRole("alert").textContent).toContain("1 à 3650");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows the save error message under the field", async () => {
    const onSave = vi
      .fn()
      .mockRejectedValue(new Error("nombre de jours attendu"));
    renderEditable(7, onSave);

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "nombre de jours attendu",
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

    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
    expect(screen.getByText(/Réservé aux administrateurs/)).toBeTruthy();
  });
});
