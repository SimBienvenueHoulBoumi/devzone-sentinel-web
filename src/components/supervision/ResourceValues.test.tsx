import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ResourceValues } from "./ResourceValues";
import type { ResourceRow } from "./resource-rows";
import { t } from "@/i18n/testing";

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

  it("declares the numeric columns right-aligned, and only those", () => {
    render(
      <ResourceValues rows={[ROW]} cpuUnit="millicores" memoryUnit="bytes" />,
    );

    const alignedHeaders = [
      t("resources.values.cpuLast"),
      t("resources.values.cpuRange"),
      t("resources.values.memLast"),
      t("resources.values.memRange"),
    ];
    for (const name of alignedHeaders) {
      const header = screen.getByRole("columnheader", {
        name: new RegExp(name),
      });
      expect(header.classList.contains("text-right")).toBe(true);
    }

    const elementHeader = screen.getByRole("columnheader", {
      name: new RegExp(t("resources.values.element")),
    });
    expect(elementHeader.classList.contains("text-right")).toBe(false);
  });

  it("no longer uses an inner text-right div in the cells", () => {
    const { container } = render(
      <ResourceValues rows={[ROW]} cpuUnit="millicores" memoryUnit="bytes" />,
    );

    expect(container.querySelectorAll("div.text-right").length).toBe(0);
  });

  it("shows the warning badge next to a saturated CPU value", () => {
    render(
      <ResourceValues
        rows={[{ ...ROW, cpuSaturated: true }]}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    const cell = screen.getByText(t("tone.warning")).closest("td");
    expect(cell?.textContent).toContain("250 m");
    expect(cell?.textContent).toContain(t("tone.warning"));
  });
});
