import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { HistoryRecord } from "@/models";
import { HistoryTable } from "./HistoryTable";

// Entrée d'historique de test : seul le résultat et le mode essai varient d'un cas à l'autre.
function record(result: string, dryRun = false): HistoryRecord {
  return {
    time: new Date("2026-12-16T10:00:00Z"),
    namespace: "web",
    name: result === "échec" ? "base" : "front",
    kind: "Deployment",
    action: "restart",
    reason: "crashloop",
    result,
    dryRun,
  };
}

// Lignes du corps du tableau (l'en-tête n'est pas compté).
function bodyRows(): HTMLElement[] {
  return screen.getAllByRole("row").slice(1);
}

describe("HistoryTable", () => {
  afterEach(() => {
    cleanup();
  });

  it("marque les actions d'essai comme telles", () => {
    render(<HistoryTable entries={[record("réussi", true)]} />);

    expect(screen.getByText("essai")).toBeDefined();
  });

  it("filtre par résultat à partir des onglets", () => {
    render(<HistoryTable entries={[record("réussi"), record("échec")]} />);
    expect(bodyRows()).toHaveLength(2);

    fireEvent.click(screen.getByRole("tab", { name: "échec" }));

    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText("web/base")).toBeDefined();
  });

  it("affiche un état vide quand l'historique est vide", () => {
    render(<HistoryTable entries={[]} />);

    expect(screen.getByText("Aucune réparation enregistrée")).toBeDefined();
  });
});
