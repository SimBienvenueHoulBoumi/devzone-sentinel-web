import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Stat } from "./Stat";
import { t } from "@/i18n/testing";

describe("Stat", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the label and the value", () => {
    render(<Stat label={t("apps.failingTitle")} value={0} />);

    expect(screen.getByText(t("apps.failingTitle"))).toBeDefined();
    expect(screen.getByText("0")).toBeDefined();
  });

  it("adds the extra text as sr-only without showing it", () => {
    render(
      <Stat
        label={t("home.healthyLabel")}
        value="3/5"
        srDescription={t("home.healthyApps")}
      />,
    );

    expect(screen.getByText(t("home.healthyApps")).className).toContain(
      "sr-only",
    );
  });

  it("marks the value as critical with a decorative icon", () => {
    const { container } = render(
      <Stat label={t("apps.failingTitle")} value={2} critical />,
    );

    expect(screen.getByText("2").className).toContain("text-critical");
    const icon = container.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  });

  it("adds no icon and no critical color by default", () => {
    const { container } = render(
      <Stat label={t("apps.failingTitle")} value={0} />,
    );

    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText("0").className).not.toContain("text-critical");
  });
});
