import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_PROGRESS, type ClusterRegistration } from "@/models";
import {
  ClusterConnectScreen,
  type ClusterConnectScreenProps,
} from "./ClusterConnectScreen";
import { DEVZONECTL_INSTALL_COMMANDS, CURRENT_CONTEXT_COMMAND } from "./system";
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
    progress: NO_PROGRESS,
    watchFailed: false,
    onSubmit: vi.fn(),
    onRenew: vi.fn(),
    onRecheck: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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
    expect(screen.getByText(t("onboarding.steps.tokenUsed"))).toBeDefined();
  });

  it("preselects the detected system and lets the user pick another one", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32");
    render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    const picker = screen.getByRole("group", {
      name: t("onboarding.systemLabel"),
    });
    const windows = within(picker).getByRole("button", {
      name: new RegExp(t("onboarding.systems.windows")),
    });
    expect(windows.getAttribute("aria-pressed")).toBe("true");
    expect(windows.textContent).toContain(t("onboarding.detected"));
    expect(screen.getByText(t("onboarding.terminal.windows"))).toBeDefined();
    expect(screen.getByText(DEVZONECTL_INSTALL_COMMANDS.windows)).toBeDefined();

    fireEvent.click(
      within(picker).getByRole("button", {
        name: t("onboarding.systems.macos"),
      }),
    );
    expect(screen.getByText(t("onboarding.terminal.macos"))).toBeDefined();
    expect(screen.queryByText(t("onboarding.terminal.windows"))).toBeNull();
    expect(screen.getByText(DEVZONECTL_INSTALL_COMMANDS.macos)).toBeDefined();
    expect(screen.queryByText(DEVZONECTL_INSTALL_COMMANDS.windows)).toBeNull();
  });

  it("shows how to check the kubectl context the agent will use", () => {
    render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    expect(screen.getByText(CURRENT_CONTEXT_COMMAND)).toBeDefined();
  });

  it("marks the steps reached and hides the expiry once the token is used", () => {
    render(
      <ClusterConnectScreen
        {...props({
          phase: "waiting",
          registration: REGISTRATION,
          progress: { ...NO_PROGRESS, tokenUsed: true },
        })}
      />,
    );

    const steps = screen.getByRole("status", {
      name: t("onboarding.progressLabel"),
    });
    expect(steps.textContent).toContain(
      `${t("onboarding.steps.tokenUsed")}(${t("onboarding.state.done")})`,
    );
    expect(steps.textContent).toContain(
      `${t("onboarding.steps.agentConnected")}(${t("onboarding.state.current")})`,
    );
    expect(screen.queryByText(textPattern("setup.expiresAt"))).toBeNull();
  });

  it("explains an agent that stopped answering and offers to check again", () => {
    const onRecheck = vi.fn();
    render(
      <ClusterConnectScreen
        {...props({
          phase: "waiting",
          registration: REGISTRATION,
          progress: {
            tokenUsed: true,
            agentConnected: true,
            inventoryReceived: false,
            unreachable: true,
          },
          onRecheck,
        })}
      />,
    );

    expect(screen.getByText(t("onboarding.unreachable"))).toBeDefined();
    fireEvent.click(
      screen.getByRole("button", { name: t("onboarding.recheck") }),
    );
    expect(onRecheck).toHaveBeenCalledTimes(1);
  });

  it("reports a tracking failure with a retry", () => {
    render(
      <ClusterConnectScreen
        {...props({
          phase: "waiting",
          registration: REGISTRATION,
          watchFailed: true,
        })}
      />,
    );

    expect(screen.getByText(t("onboarding.watchFailed"))).toBeDefined();
    expect(
      screen.getByRole("button", { name: t("onboarding.recheck") }),
    ).toBeDefined();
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
    expect(alert.textContent).toContain(
      t("setup.connectedNamed", {
        name: "dev-1",
        note: t("setup.consoleOpens"),
      }),
    );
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
