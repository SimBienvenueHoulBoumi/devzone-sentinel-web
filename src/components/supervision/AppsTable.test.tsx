import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SupervisedApp } from "@/models";
import { AppsTable } from "./AppsTable";
import { t } from "@/i18n/testing";

// Application de test : une ligne du tableau, saine ou en erreur.
function app(name: string, healthy: boolean): SupervisedApp {
  return {
    namespace: "web",
    name,
    kind: "Deployment",
    healthy,
    reason: healthy ? "" : "crashloop",
    since: new Date("2026-12-16T10:00:00Z"),
    repairsLastHour: healthy ? 0 : 2,
  };
}

// Lignes du corps du tableau (l'en-tête n'est pas compté).
function bodyRows(): HTMLElement[] {
  return screen.getAllByRole("row").slice(1);
}

describe("AppsTable", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the state of each application, failing ones spelled out", () => {
    render(
      <AppsTable
        apps={[app("front", true), app("base", false)]}
        history={[]}
      />,
    );

    expect(screen.getByText(t("tone.ok"))).toBeDefined();
    expect(screen.getByText(t("apps.facts.failing"))).toBeDefined();
  });

  it("keeps the platform apart, unless one of its parts fails", () => {
    const platform = (name: string, healthy: boolean) => ({
      ...app(name, healthy),
      part: "platform" as const,
    });
    render(
      <AppsTable
        apps={[
          app("shop", true),
          { ...app("gitlab", true), part: "service" },
          platform("coredns", true),
          platform("traefik", false),
        ]}
        history={[]}
      />,
    );
    const names = () =>
      bodyRows().map((row) => within(row).getAllByRole("cell")[1].textContent);
    expect(names().sort()).toEqual(["gitlab", "shop", "traefik"]);

    fireEvent.click(
      screen.getByRole("button", { name: t("apps.withPlatform") }),
    );
    expect(names()).toContain("coredns");
  });

  it("has no platform filter when there is nothing to show with it", () => {
    render(<AppsTable apps={[app("front", true)]} history={[]} />);
    expect(
      screen.queryByRole("button", { name: t("apps.withPlatform") }),
    ).toBeNull();
  });

  it("filters on failing applications only when the button is on", () => {
    render(
      <AppsTable
        apps={[app("front", true), app("base", false)]}
        history={[]}
      />,
    );
    const toggle = screen.getByRole("button", {
      name: t("apps.onlyErrors"),
    });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggle);

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(bodyRows()).toHaveLength(1);
    expect(
      within(bodyRows()[0]).getByRole("button", { name: "base" }),
    ).toBeDefined();
  });
});
