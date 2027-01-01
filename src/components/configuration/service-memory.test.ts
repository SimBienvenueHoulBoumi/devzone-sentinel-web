import { describe, expect, it } from "vitest";
import type { BaseModuleStatus } from "@/models";
import {
  formatDuration,
  formatElapsed,
  idleChoices,
  unusedServices,
} from "./service-memory";

const NOW = new Date("2027-01-02T12:00:00Z");
const unused: BaseModuleStatus = {
  name: "gitlab",
  idleAfter: 0,
  idleSince: "2027-01-01T11:00:00Z",
  memory: 3 * 1024 ** 3,
};

describe("unusedServices", () => {
  it("points out a large service without a visit for a day", () => {
    expect(unusedServices([unused], NOW)).toEqual([unused]);
  });

  it.each<[string, Partial<BaseModuleStatus>]>([
    ["visited today", { idleSince: "2027-01-02T10:00:00Z" }],
    ["small", { memory: 200 * 1024 ** 2 }],
    ["asleep", { asleep: true }],
    ["with an automatic sleep", { idleAfter: 7200 }],
    ["reported by an older agent", { idleAfter: undefined }],
    ["not measured yet", { idleSince: undefined }],
  ])("leaves alone a service %s", (_, change) => {
    expect(unusedServices([{ ...unused, ...change }], NOW)).toEqual([]);
  });
});

describe("idle delays", () => {
  it("keeps a delay chosen elsewhere", () => {
    expect(idleChoices(7_200)).toEqual([0, 1_800, 7_200, 28_800, 86_400]);
    expect(idleChoices(900)).toContain(900);
  });

  it("reads in the language of the page", () => {
    expect(formatDuration(7_200, "en-GB")).toBe("2 hours");
    expect(formatDuration(1_800, "fr-FR")).toBe("30 minutes");
  });

  it.each([
    ["2027-01-02T11:58:00Z", null],
    ["2027-01-02T11:20:30Z", "39 minutes"],
    ["2027-01-01T11:00:00Z", "25 hours"],
    ["2026-12-20T12:00:00Z", "13 days"],
    ["not a date", null],
  ])("tells the time since %s", (since, text) => {
    expect(formatElapsed(new Date(since), NOW, "en-GB")).toBe(text);
  });
});
