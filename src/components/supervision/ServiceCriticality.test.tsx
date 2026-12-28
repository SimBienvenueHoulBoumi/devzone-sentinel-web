import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";
import { t } from "@/i18n/testing";
import { ServiceCriticality } from "./ServiceCriticality";

function event(
  id: number,
  kind: EventKind,
  subject: string,
  severity: EventSeverity,
): PlatformEventRecord {
  return {
    id: String(id),
    time: new Date(Date.UTC(2026, 0, 1, 10, id)),
    source: "sentinel",
    kind,
    severity,
    subject,
    message: "",
  };
}

describe("ServiceCriticality", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the open alert in its own table, before the past incidents", () => {
    render(
      <ServiceCriticality
        events={[
          event(1, "saturation_start", "node-1", "warning"),
          event(2, "saturation_end", "node-1", "info"),
          event(3, "app_unhealthy", "shop/cart", "critical"),
        ]}
      />,
    );
    const totals = screen.getByRole("list", { name: t("criticality.totals") });
    expect(
      within(totals)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([`${t("tone.critical")}1`, `${t("tone.warning")}0`]);
    const open = within(
      screen.getByRole("table", { name: t("criticality.title") }),
    ).getAllByRole("row");
    expect(open).toHaveLength(2);
    expect(open[1].textContent).toContain(
      t("criticality.openCount", { count: 1 }),
    );
    expect(
      within(open[1])
        .getByRole("link", { name: "shop/cart" })
        .getAttribute("href"),
    ).toBe("/applications/shop/cart");
    const past = within(
      screen.getByRole("table", { name: t("criticality.past") }),
    ).getAllByRole("row");
    expect(past).toHaveLength(2);
    expect(past[1].textContent).toContain("node-1");
  });

  it("says that nothing is open when every service recovered", () => {
    render(
      <ServiceCriticality
        events={[
          event(1, "app_unhealthy", "shop/cart", "critical"),
          event(2, "app_recovered", "shop/cart", "info"),
        ]}
      />,
    );
    expect(screen.getByText(t("criticality.none"))).toBeTruthy();
    expect(
      screen.queryByRole("table", { name: t("criticality.title") }),
    ).toBeNull();
    expect(
      screen.getByRole("table", { name: t("criticality.past") }).textContent,
    ).toContain("shop/cart");
  });
});
