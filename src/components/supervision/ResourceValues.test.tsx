import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ResourceValues } from "./ResourceValues";
import type { ResourceRow } from "./resource-rows";

const ROW: ResourceRow = {
  name: "node-1",
  colorClass: "bg-signal",
  cpu: { last: 250, min: 100, max: 300 },
  memory: {
    last: 1024 * 1024 * 512,
    min: 1024 * 1024 * 256,
    max: 1024 * 1024 * 768,
  },
  cpuSaturated: false,
};

describe("ResourceValues", () => {
  afterEach(() => {
    cleanup();
  });

  it("déclare les colonnes numériques alignées à droite, et seulement celles-là", () => {
    render(
      <ResourceValues rows={[ROW]} cpuUnit="millicores" memoryUnit="bytes" />,
    );

    const alignedHeaders = [
      "CPU actuel",
      "CPU min – max",
      "Mémoire actuelle",
      "Mémoire min – max",
    ];
    for (const name of alignedHeaders) {
      const header = screen.getByRole("columnheader", {
        name: new RegExp(name),
      });
      expect(header.classList.contains("text-right")).toBe(true);
    }

    const elementHeader = screen.getByRole("columnheader", { name: /Élément/ });
    expect(elementHeader.classList.contains("text-right")).toBe(false);
  });

  it("n'utilise plus de div text-right interne dans les cellules", () => {
    const { container } = render(
      <ResourceValues rows={[ROW]} cpuUnit="millicores" memoryUnit="bytes" />,
    );

    expect(container.querySelectorAll("div.text-right").length).toBe(0);
  });

  it("affiche le badge « Attention » à côté de la valeur CPU saturée", () => {
    render(
      <ResourceValues
        rows={[{ ...ROW, cpuSaturated: true }]}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    const cell = screen.getByText("Attention").closest("td");
    expect(cell?.textContent).toContain("250 m");
    expect(cell?.textContent).toContain("Attention");
  });
});
