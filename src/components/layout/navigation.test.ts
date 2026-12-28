import { Settings } from "lucide-react";
import { describe, expect, it } from "vitest";
import { createTranslator } from "@/i18n";
import { getBreadcrumbs, getNavEntries, NAV_ENTRIES } from "./navigation";
import { t } from "@/i18n/testing";

describe("getNavEntries", () => {
  it("keeps only the portal entries for a user without monitoring", () => {
    expect(
      getNavEntries({ canPortal: true, canSupervise: false }).map((entry) =>
        t(entry.labelKey),
      ),
    ).toEqual([t("nav.home"), t("nav.services")]);
  });

  it("keeps every entry for the superadmin, Configuration last", () => {
    expect(
      getNavEntries({ canPortal: true, canSupervise: true }).map((entry) =>
        t(entry.labelKey),
      ),
    ).toEqual([
      t("nav.home"),
      t("nav.services"),
      t("nav.health"),
      t("nav.applications"),
      t("appDetail.tabResources"),
      t("nav.activity"),
      t("nav.members"),
      t("nav.configuration"),
    ]);
  });

  it("does not show Configuration without the monitoring right", () => {
    const labels = getNavEntries({
      canPortal: true,
      canSupervise: false,
    }).map((entry) => t(entry.labelKey));

    expect(labels).not.toContain(t("nav.configuration"));
  });

  it("points Configuration to /configuration with the Settings icon", () => {
    const entry = NAV_ENTRIES.find((item) => item.id === "configuration");

    expect(entry?.href).toBe("/configuration");
    expect(entry?.icon).toBe(Settings);
  });
});

describe("getBreadcrumbs", () => {
  it("gives Home alone on the home page", () => {
    expect(getBreadcrumbs("/", t)).toEqual([{ label: t("nav.home") }]);
  });

  it("prefixes the other pages with Home", () => {
    expect(getBreadcrumbs("/applications", t)).toEqual([
      { label: t("nav.home"), href: "/" },
      { label: t("nav.applications") },
    ]);
    expect(getBreadcrumbs("/activite", t)).toEqual([
      { label: t("nav.home"), href: "/" },
      { label: t("nav.activity") },
    ]);
  });

  it("follows the page language", () => {
    expect(getBreadcrumbs("/ressources", createTranslator("en").t)).toEqual([
      { label: "Home", href: "/" },
      { label: "Resources" },
    ]);
  });

  it("stays empty for an unknown path", () => {
    expect(getBreadcrumbs("/inconnu", t)).toEqual([]);
  });
});
