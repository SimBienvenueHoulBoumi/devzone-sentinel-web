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

  it("shows totals by severity and ranks services, the open alert first", () => {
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
    const items = within(totals).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      `${t("tone.critical")}1`,
      `${t("tone.warning")}1`,
      `${t("tone.info")}1`,
    ]);
    const rows = within(
      screen.getByRole("table", { name: t("criticality.title") }),
    ).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain("shop/cart");
    expect(rows[1].textContent).toContain(
      t("criticality.openCount", { count: 1 }),
    );
    expect(
      within(rows[1])
        .getByRole("link", { name: "shop/cart" })
        .getAttribute("href"),
    ).toBe("/applications/shop/cart");
    expect(rows[2].textContent).toContain("node-1");
  });

  it("says so when no service has a critical or warning event", () => {
    render(
      <ServiceCriticality events={[event(1, "info", "shop/web", "info")]} />,
    );
    expect(screen.getByText(t("criticality.none"))).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
