import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClusterAudit } from "@/models";
import {
  ClusterAuditSection,
  type ClusterAuditSectionProps,
} from "./ClusterAuditSection";
import { t } from "@/i18n/testing";

afterEach(cleanup);

const REPORT: ClusterAudit = {
  clusterId: "c1",
  generatedAt: new Date("2026-12-20T12:00:02Z"),
  checks: [
    {
      id: "image-without-tag",
      ok: false,
      findings: [
        {
          namespace: "devzone-apps",
          kind: "Pod",
          name: "shop-api-1",
          container: "api",
          message: 'image "nginx" has no tag',
        },
      ],
    },
    { id: "container-root", ok: true, findings: [] },
    {
      id: "missing-resource-limits",
      ok: false,
      findings: [
        {
          namespace: "devzone-apps",
          kind: "Pod",
          name: "shop-api-1",
          container: "api",
          message: "resource limits missing (cpu and/or memory)",
        },
      ],
    },
    { id: "ingress-without-tls", ok: true, findings: [] },
  ],
};

// Build section props with a ready report unless a test overrides a field.
function props(
  overrides: Partial<ClusterAuditSectionProps> = {},
): ClusterAuditSectionProps {
  return {
    clusterStatus: "connected",
    audit: { status: "ready", report: REPORT },
    canLaunch: true,
    launching: false,
    waiting: false,
    launchError: null,
    onLaunch: vi.fn(),
    ...overrides,
  };
}

describe("ClusterAuditSection", () => {
  it("shows the four checks with their status and finding details", () => {
    render(<ClusterAuditSection {...props()} />);

    expect(
      screen.getByRole("heading", { name: t("audit.title") }),
    ).toBeDefined();
    for (const label of [
      t("audit.checks.image-without-tag"),
      t("audit.checks.container-root"),
      t("audit.checks.missing-resource-limits"),
      t("audit.checks.ingress-without-tls"),
    ]) {
      expect(screen.getByText(label)).toBeDefined();
    }
    expect(screen.getAllByText(t("audit.ok"))).toHaveLength(2);
    expect(screen.getAllByText(t("audit.alert"))).toHaveLength(2);
    expect(
      screen.getAllByText("Pod devzone-apps/shop-api-1 · conteneur api"),
    ).toHaveLength(2);
    expect(screen.getByText('image "nginx" has no tag')).toBeDefined();
    expect(
      screen.getByText("resource limits missing (cpu and/or memory)"),
    ).toBeDefined();
  });

  it("offers to launch an audit and forwards the click", () => {
    const onLaunch = vi.fn();
    render(<ClusterAuditSection {...props({ onLaunch })} />);

    fireEvent.click(screen.getByRole("button", { name: t("audit.launch") }));
    expect(onLaunch).toHaveBeenCalledTimes(1);
  });

  it("shows the empty, loading, and error states", () => {
    const { rerender } = render(
      <ClusterAuditSection {...props({ audit: { status: "empty" } })} />,
    );
    expect(screen.getByText(t("audit.none"))).toBeDefined();

    rerender(
      <ClusterAuditSection {...props({ audit: { status: "loading" } })} />,
    );
    expect(screen.getByText(t("audit.loading"))).toBeDefined();

    rerender(
      <ClusterAuditSection
        {...props({
          audit: {
            status: "error",
            message: "audit.errors.loadUnavailable",
          },
        })}
      />,
    );
    expect(screen.getByText(t("audit.unavailable"))).toBeDefined();
    expect(screen.getByText(t("audit.errors.loadUnavailable"))).toBeDefined();
  });

  it("shows waiting and the launch error message", () => {
    const { rerender } = render(
      <ClusterAuditSection {...props({ waiting: true })} />,
    );
    expect(screen.getByText(t("audit.waiting"))).toBeDefined();
    expect(
      (
        screen.getByRole("button", {
          name: t("audit.launch"),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    rerender(
      <ClusterAuditSection
        {...props({ launchError: "audit.errors.launchUnknown" })}
      />,
    );
    expect(screen.getByText(t("audit.notLaunched"))).toBeDefined();
    expect(screen.getByText(t("audit.errors.launchUnknown"))).toBeDefined();
  });

  it("disables launch for an unreachable cluster and hides the button without permission", () => {
    const { rerender } = render(
      <ClusterAuditSection {...props({ clusterStatus: "unreachable" })} />,
    );
    expect(screen.getByText(t("audit.unreachable"))).toBeDefined();
    expect(
      (
        screen.getByRole("button", {
          name: t("audit.launch"),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    rerender(<ClusterAuditSection {...props({ canLaunch: false })} />);
    expect(
      screen.queryByRole("button", { name: t("audit.launch") }),
    ).toBeNull();
    expect(screen.getByText(t("audit.checks.image-without-tag"))).toBeDefined();
    expect(
      within(
        screen.getByRole("list", { name: t("audit.checksList") }),
      ).getAllByRole("listitem").length,
    ).toBeGreaterThanOrEqual(4);
  });
});
