import { describe, expect, it } from "vitest";
import type { PlatformEventRecord, SupervisedApp } from "@/models";
import { attentionItems } from "./attention";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 16, 10, minute));

function app(name: string, healthy: boolean, minute = 0): SupervisedApp {
  return {
    namespace: "shop",
    name,
    kind: "Deployment",
    healthy,
    reason: healthy ? "" : "CrashLoopBackOff",
    since: at(minute),
    repairsLastHour: 0,
  };
}

function event(
  id: number,
  subject: string,
  overrides: Partial<PlatformEventRecord> = {},
): PlatformEventRecord {
  return {
    id: String(id),
    time: at(id),
    source: "sentinel",
    kind: "app_unhealthy",
    severity: "critical",
    subject,
    message: `failure ${id}`,
    ...overrides,
  };
}

describe("attentionItems", () => {
  it("gives one line to an application reported by both sources", () => {
    const items = attentionItems([app("cart", false)], [event(5, "shop/cart")]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      detail: "failure 5",
      path: "/applications/shop/cart",
    });
  });

  it("keeps an application in error whose alert left the feed", () => {
    expect(attentionItems([app("cart", false), app("web", true)], [])).toEqual([
      {
        subject: "shop/cart",
        severity: "critical",
        detail: "CrashLoopBackOff",
        since: at(0),
        path: "/applications/shop/cart",
      },
    ]);
  });

  it("puts the most serious first, then the most recent", () => {
    const events = [
      event(9, "node-1", { kind: "saturation_start", severity: "warning" }),
      event(3, "shop/old"),
      event(7, "shop/new"),
    ];
    expect(attentionItems([], events).map((item) => item.subject)).toEqual([
      "shop/new",
      "shop/old",
      "node-1",
    ]);
    expect(attentionItems([], events)[2]?.path).toBeNull();
  });

  it("forgets what is over", () => {
    const events = [
      event(3, "shop/cart"),
      event(4, "shop/cart", { kind: "app_recovered", severity: "info" }),
    ];
    expect(attentionItems([app("cart", true)], events)).toEqual([]);
  });
});
