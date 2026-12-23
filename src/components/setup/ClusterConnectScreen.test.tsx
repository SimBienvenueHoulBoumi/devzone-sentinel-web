import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClusterRegistration } from "@/models";
import {
  ClusterConnectScreen,
  type ClusterConnectScreenProps,
} from "./ClusterConnectScreen";
import { t, textPattern } from "@/i18n/testing";

const REGISTRATION: ClusterRegistration = {
  registrationId: "r1",
  token: "t0k3n",
  expiresAt: new Date("2026-12-17T11:00:00Z"),
  command: "devzonectl agent install --token t0k3n",
};

// Props de base : formulaire vide, superadmin.
function props(
  overrides: Partial<ClusterConnectScreenProps> = {},
): ClusterConnectScreenProps {
  return {
    canRegister: true,
    phase: "idle",
    registration: null,
    clusterName: null,
    error: null,
    onSubmit: vi.fn(),
    onRenew: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
});

describe("ClusterConnectScreen", () => {
  it("shows the form to the superadmin before any command", () => {
    render(<ClusterConnectScreen {...props()} />);

    expect(
      screen.getByRole("heading", {
        name: t("setup.title"),
        level: 1,
      }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: t("setup.generate") }),
    ).toBeDefined();
  });

  it("shows another role the configuration message, without a form", () => {
    render(<ClusterConnectScreen {...props({ canRegister: false })} />);

    expect(screen.getByText(t("setup.configRequiredText"))).toBeDefined();
    expect(
      screen.queryByRole("button", { name: t("setup.generate") }),
    ).toBeNull();
    expect(screen.queryByLabelText(t("setup.name"))).toBeNull();
  });

  it("shows the command, the show-once warning and the wait", () => {
    render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    expect(screen.getByText(t("setup.tokenOnce"))).toBeDefined();
    expect(screen.getByText(REGISTRATION.command)).toBeDefined();
    expect(screen.getByText(textPattern("setup.expiresAt"))).toBeDefined();
    expect(screen.getByText(t("setup.waitingAgent"))).toBeDefined();
  });

  it("shows the connected state with the cluster name on success", () => {
    render(
      <ClusterConnectScreen
        {...props({
          phase: "connected",
          registration: REGISTRATION,
          clusterName: "dev-1",
        })}
      />,
    );

    const alert = screen.getByRole("status");
    expect(within(alert).getByText(t("setup.connected"))).toBeDefined();
    expect(alert.textContent).toContain("« dev-1 »");
  });

  it("offers to generate a new command when the token has expired", () => {
    const onRenew = vi.fn();
    render(
      <ClusterConnectScreen
        {...props({ phase: "expired", registration: REGISTRATION, onRenew })}
      />,
    );

    expect(screen.getByText(t("setup.expired"))).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: t("setup.renew") }));
    expect(onRenew).toHaveBeenCalledTimes(1);
  });

  it("shows the devzonectl prerequisite in the waiting phase, not otherwise", () => {
    const { rerender } = render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    expect(screen.getByText(textPattern("setup.runHintBefore"))).toBeDefined();
    const code = screen.getByText("~/.devzone/bin/devzonectl");
    expect(code.tagName.toLowerCase()).toBe("code");

    rerender(<ClusterConnectScreen {...props({ phase: "idle" })} />);
    expect(screen.queryByText(textPattern("setup.runHintBefore"))).toBeNull();
    expect(screen.queryByText("~/.devzone/bin/devzonectl")).toBeNull();

    rerender(
      <ClusterConnectScreen
        {...props({ phase: "expired", registration: REGISTRATION })}
      />,
    );
    expect(screen.queryByText(textPattern("setup.runHintBefore"))).toBeNull();

    rerender(
      <ClusterConnectScreen
        {...props({
          phase: "connected",
          registration: REGISTRATION,
          clusterName: "dev-1",
        })}
      />,
    );
    expect(screen.queryByText(textPattern("setup.runHintBefore"))).toBeNull();
  });
});
