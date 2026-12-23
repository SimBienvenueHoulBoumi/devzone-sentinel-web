import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { HistoryRecord } from "@/models";
import { HistoryTable } from "./HistoryTable";
import { t } from "@/i18n/testing";

// Entrée d'historique de test : seul le résultat et le mode essai varient d'un cas à l'autre.
function record(result: string, dryRun = false): HistoryRecord {
  return {
    time: new Date("2026-12-16T10:00:00Z"),
    namespace: "web",
    name: result === "failed" ? "base" : "front",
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

  it("marks dry-run actions as such", () => {
    render(<HistoryTable entries={[record("ok", true)]} />);

    expect(screen.getByText(t("history.dryRun"))).toBeDefined();
  });

  it("filters by result from the tabs", () => {
    render(<HistoryTable entries={[record("ok"), record("failed")]} />);
    expect(bodyRows()).toHaveLength(2);

    fireEvent.click(screen.getByRole("tab", { name: "failed" }));

    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText("web/base")).toBeDefined();
  });

  it("shows an empty state when the history is empty", () => {
    render(<HistoryTable entries={[]} />);

    expect(screen.getByText(t("history.none"))).toBeDefined();
  });
});
