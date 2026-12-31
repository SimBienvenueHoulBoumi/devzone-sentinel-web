import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n/testing";
import type { Cluster, ClusterBootstrap } from "@/models";
import {
  ClusterBaseSection,
  type ClusterBaseSectionProps,
} from "./ClusterBaseSection";
import { ALLOW_BOOTSTRAP_COMMAND } from "./base-plan";

afterEach(cleanup);

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

const BOOTSTRAP: ClusterBootstrap = {
  catalog: [
    { name: "traefik", memoryBytes: 256 * MIB },
    { name: "cert-manager", memoryBytes: 512 * MIB },
    { name: "nexus", memoryBytes: 2 * GIB },
    { name: "harbor", memoryBytes: 256 * MIB, service: true },
  ],
  argocdMemoryBytes: GIB,
  request: null,
};

function cluster(overrides: Partial<Cluster> = {}): Cluster {
  return {
    id: "c1",
    name: "lab-1",
    environment: "dev",
    status: "connected",
    lastSeen: "2026-12-20T12:00:00Z",
    kubeVersion: "v1.31.0",
    nodes: [],
    profile: {
      distribution: "minikube",
      architectures: ["arm64"],
      allocatable: { cpuMillicores: 4000, memoryBytes: 3 * GIB },
      storageClasses: [
        {
          name: "standard",
          provisioner: "k8s.io/minikube-hostpath",
          default: true,
        },
      ],
      ingressClasses: [],
      tools: { argocd: false, certManager: false, traefik: false },
    },
    base: { allowed: true, modules: [] },
    ...overrides,
  };
}

function props(
  overrides: Partial<ClusterBaseSectionProps> = {},
): ClusterBaseSectionProps {
  return {
    cluster: cluster(),
    bootstrap: { status: "ready", bootstrap: BOOTSTRAP },
    launching: false,
    waiting: false,
    launchError: null,
    onLaunch: vi.fn(),
    ...overrides,
  };
}

describe("ClusterBaseSection", () => {
  it("shows what the agent detected", () => {
    render(<ClusterBaseSection {...props()} />);
    const facts = screen.getByLabelText(t("base.detected"));
    expect(within(facts).getByText("minikube")).toBeTruthy();
    expect(within(facts).getByText("standard")).toBeTruthy();
  });

  it("asks for the owner's consent with the opt-in command", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({ base: { allowed: false, modules: [] } }),
        })}
      />,
    );
    expect(screen.getByText(t("base.optInTitle"))).toBeTruthy();
    expect(screen.getByText(ALLOW_BOOTSTRAP_COMMAND)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: t("base.prepare") }),
    ).toBeNull();
  });

  it("sends the default modules and blocks those over the memory budget", () => {
    const onLaunch = vi.fn();
    render(<ClusterBaseSection {...props({ onLaunch })} />);
    const nexus = screen.getByRole("checkbox", { name: /^nexus/ });
    expect((nexus as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(t("base.doesNotFit"))).toBeTruthy();
    expect(
      (screen.getByRole("checkbox", { name: /^traefik/ }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: t("base.prepare") }));
    expect(onLaunch).toHaveBeenCalledWith(["traefik", "cert-manager"], {});
  });

  it("offers a withdrawn module only where it is already installed", () => {
    render(<ClusterBaseSection {...props()} />);
    expect(screen.queryByRole("checkbox", { name: /^harbor/ })).toBeNull();
    cleanup();
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({
            base: {
              allowed: true,
              phase: "done",
              modules: [{ name: "harbor", sync: "Synced", health: "Healthy" }],
            },
          }),
        })}
      />,
    );
    expect(screen.getByRole("checkbox", { name: /^harbor/ })).toBeTruthy();
  });

  it("disables the action when nothing is chosen", () => {
    render(<ClusterBaseSection {...props()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /^traefik/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /^cert-manager/ }));
    expect(
      (
        screen.getByRole("button", {
          name: t("base.prepare"),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("follows the deployment module by module", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({
            base: {
              allowed: true,
              phase: "applying",
              modules: [
                { name: "traefik", sync: "Synced", health: "Healthy" },
                {
                  name: "cert-manager",
                  sync: "OutOfSync",
                  health: "Progressing",
                },
              ],
            },
          }),
        })}
      />,
    );
    expect(screen.getByText(t("base.applying"))).toBeTruthy();
    const list = screen.getByRole("list", { name: t("base.modulesProgress") });
    expect(within(list).getByText(t("base.progress.healthy"))).toBeTruthy();
    expect(within(list).getByText(t("base.progress.syncing"))).toBeTruthy();
    // No new request while an install is running.
    expect(
      screen.queryByRole("button", { name: t("base.prepare") }),
    ).toBeNull();
  });

  it("shows the waiting modules and why a module fails", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({
            base: {
              allowed: true,
              phase: "applying",
              modules: [
                { name: "gitlab", sync: "Synced", health: "Healthy" },
                {
                  name: "nexus",
                  sync: "Synced",
                  health: "Degraded",
                  message: "Job/devzone-nexus-nexus3-config-1: backoff limit",
                },
                { name: "sso" },
              ],
            },
          }),
        })}
      />,
    );
    const list = screen.getByRole("list", { name: t("base.modulesProgress") });
    expect(within(list).getByText(t("base.progress.degraded"))).toBeTruthy();
    expect(within(list).getByText(t("base.progress.waiting"))).toBeTruthy();
    expect(
      within(list).getByText(
        t("base.cause", {
          cause: "Job/devzone-nexus-nexus3-config-1: backoff limit",
        }),
      ),
    ).toBeTruthy();
    expect(within(list).getAllByText(/^Cause/)).toHaveLength(1);
  });

  it("shows the failure and offers a retry", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({
            base: {
              allowed: true,
              phase: "failed",
              error: "apply crd: boom",
              modules: [],
            },
          }),
        })}
      />,
    );
    expect(screen.getByText(t("base.failed"))).toBeTruthy();
    expect(screen.getByText("apply crd: boom")).toBeTruthy();
    expect(screen.getByRole("button", { name: t("base.retry") })).toBeTruthy();
  });

  it("explains a refusal from the agent and a launch error", () => {
    render(
      <ClusterBaseSection
        {...props({
          launchError: "base.errors.insufficientMemory",
          bootstrap: {
            status: "ready",
            bootstrap: {
              ...BOOTSTRAP,
              request: {
                modules: ["traefik"],
                actor: "alice",
                requestedAt: "2026-12-20T12:00:00Z",
                answered: true,
                accepted: false,
                error: "busy",
              },
            },
          },
        })}
      />,
    );
    expect(screen.getByText(t("base.refusals.busy"))).toBeTruthy();
    expect(screen.getByText(t("base.errors.insufficientMemory"))).toBeTruthy();
  });

  it("waits for the agent to connect and for its profile", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({ status: "unreachable", profile: null }),
        })}
      />,
    );
    expect(screen.getByText(t("base.notConnected"))).toBeTruthy();
    expect(screen.getByText(t("base.noProfile"))).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("removes a module after confirmation", () => {
    const onRemove = vi.fn();
    render(
      <ClusterBaseSection
        {...props({
          onRemove,
          cluster: cluster({
            base: {
              allowed: true,
              phase: "done",
              modules: [{ name: "harbor", sync: "Synced", health: "Healthy" }],
            },
          }),
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: t("base.removeLabel", { module: "harbor" }),
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: t("base.removeConfirmTitle", { module: "harbor" }),
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: t("common.cancel") }),
    );
    expect(onRemove).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", {
        name: t("base.removeLabel", { module: "harbor" }),
      }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: t("base.remove"),
      }),
    );
    expect(onRemove).toHaveBeenCalledWith("harbor");
  });

  it("offers no removal while installing or without consent", () => {
    const modules = [{ name: "harbor", sync: "Synced", health: "Healthy" }];
    const { rerender } = render(
      <ClusterBaseSection
        {...props({
          onRemove: vi.fn(),
          cluster: cluster({
            base: { allowed: true, phase: "applying", modules },
          }),
        })}
      />,
    );
    expect(screen.queryByRole("button", { name: /^harbor/ })).toBeNull();
    rerender(
      <ClusterBaseSection
        {...props({
          onRemove: vi.fn(),
          cluster: cluster({ base: { allowed: false, modules } }),
        })}
      />,
    );
    expect(screen.queryByRole("button", { name: /^harbor/ })).toBeNull();
  });

  it("shows a pending removal, its error and the agent's refusal", () => {
    const base = {
      allowed: true,
      phase: "done" as const,
      modules: [{ name: "harbor", sync: "Synced", health: "Healthy" }],
    };
    const { rerender } = render(
      <ClusterBaseSection
        {...props({
          onRemove: vi.fn(),
          removing: "harbor",
          cluster: cluster({ base }),
        })}
      />,
    );
    expect(
      screen.getByText(t("base.removing", { module: "harbor" })),
    ).toBeTruthy();
    rerender(
      <ClusterBaseSection
        {...props({
          onRemove: vi.fn(),
          removeError: "base.removeErrors.notInstalled",
          cluster: cluster({ base }),
          bootstrap: {
            status: "ready",
            bootstrap: {
              ...BOOTSTRAP,
              removal: {
                module: "harbor",
                actor: "alice",
                requestedAt: "2026-12-20T12:00:00Z",
                answered: true,
                accepted: false,
                error: "busy",
              },
            },
          },
        })}
      />,
    );
    expect(screen.getByText(t("base.removeErrors.notInstalled"))).toBeTruthy();
    expect(screen.getByText(t("base.removalRefused"))).toBeTruthy();
    expect(screen.getByText(t("base.refusals.busy"))).toBeTruthy();
  });

  describe("standby", () => {
    const healthy = { sync: "Synced", health: "Healthy" };
    const base = {
      allowed: true,
      phase: "done" as const,
      modules: [
        { name: "gitlab", ...healthy, canSleep: true },
        { name: "nexus", ...healthy, canSleep: true, asleep: true },
        { name: "traefik", ...healthy },
      ],
    };
    const button = (key: "sleepLabel" | "wakeLabel", module: string) =>
      screen.queryByRole("button", { name: t(`base.${key}`, { module }) });

    it("puts to sleep after confirmation, and wakes up at once", () => {
      const onSetAsleep = vi.fn();
      render(
        <ClusterBaseSection
          {...props({ onSetAsleep, cluster: cluster({ base }) })}
        />,
      );
      expect(button("sleepLabel", "traefik")).toBeNull();
      expect(screen.getByText(t("base.progress.asleep"))).toBeTruthy();

      fireEvent.click(button("sleepLabel", "gitlab")!);
      expect(onSetAsleep).not.toHaveBeenCalled();
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: t("base.sleep"),
        }),
      );
      expect(onSetAsleep).toHaveBeenLastCalledWith("gitlab", true);

      fireEvent.click(button("wakeLabel", "nexus")!);
      expect(onSetAsleep).toHaveBeenLastCalledWith("nexus", false);
    });

    it("offers nothing while the agent is offline", () => {
      render(
        <ClusterBaseSection
          {...props({
            onSetAsleep: vi.fn(),
            cluster: cluster({ base, status: "unreachable" }),
          })}
        />,
      );
      expect(button("sleepLabel", "gitlab")).toBeNull();
      expect(button("wakeLabel", "nexus")).toBeNull();
    });

    it("shows a pending request, its error and the agent's refusal", () => {
      const { rerender } = render(
        <ClusterBaseSection
          {...props({
            onSetAsleep: vi.fn(),
            switching: "gitlab",
            cluster: cluster({ base }),
          })}
        />,
      );
      expect(
        screen.getByText(t("base.switching", { module: "gitlab" })),
      ).toBeTruthy();
      rerender(
        <ClusterBaseSection
          {...props({
            onSetAsleep: vi.fn(),
            standbyError: "base.standbyErrors.unsupported",
            cluster: cluster({ base }),
            bootstrap: {
              status: "ready",
              bootstrap: {
                ...BOOTSTRAP,
                standby: {
                  module: "gitlab",
                  asleep: true,
                  actor: "alice",
                  requestedAt: "2026-12-20T12:00:00Z",
                  answered: true,
                  accepted: false,
                  error: "failed",
                },
              },
            },
          })}
        />,
      );
      expect(
        screen.getByText(t("base.standbyErrors.unsupported")),
      ).toBeTruthy();
      expect(screen.getByText(t("base.standbyRefusals.failed"))).toBeTruthy();
    });
  });

  it("locks the self-signed issuer when the SSO needs it", () => {
    const onLaunch = vi.fn();
    const catalog = [
      { name: "traefik", memoryBytes: 256 * MIB, requires: [] },
      { name: "cert-manager", memoryBytes: 256 * MIB, requires: [] },
      {
        name: "sso",
        memoryBytes: 128 * MIB,
        requires: ["traefik", "cert-manager"],
        needsDomain: true,
        needsIssuer: true,
        about: { fr: "Single sign-on", en: "Single sign-on" },
      },
    ];
    render(
      <ClusterBaseSection
        {...props({
          onLaunch,
          bootstrap: {
            status: "ready",
            bootstrap: { ...BOOTSTRAP, catalog },
          },
        })}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /^sso/ }));
    const issuer = screen.getByRole("checkbox", {
      name: t("base.selfSigned"),
    }) as HTMLInputElement;
    expect(issuer.checked).toBe(true);
    expect(issuer.disabled).toBe(true);
    expect(screen.getByText(t("base.selfSignedRequired"))).toBeTruthy();
    expect(screen.getByText("Single sign-on")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: t("base.domain") }), {
      target: { value: "lab.example.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("base.prepare") }));
    expect(onLaunch).toHaveBeenCalledWith(["traefik", "cert-manager", "sso"], {
      domain: "lab.example.org",
      issuer: "selfsigned",
    });
  });

  it("checks dependencies, asks for a domain and sends the issuer", () => {
    const onLaunch = vi.fn();
    const catalog = [
      { name: "traefik", memoryBytes: 256 * MIB, requires: [] },
      { name: "cert-manager", memoryBytes: 256 * MIB, requires: [] },
      { name: "cloudnative-pg", memoryBytes: 256 * MIB, requires: [] },
      {
        name: "zitadel",
        memoryBytes: 512 * MIB,
        requires: ["traefik", "cloudnative-pg"],
        needsDomain: true,
      },
    ];
    render(
      <ClusterBaseSection
        {...props({
          onLaunch,
          bootstrap: {
            status: "ready",
            bootstrap: { ...BOOTSTRAP, catalog },
          },
        })}
      />,
    );
    expect(
      screen.queryByRole("textbox", { name: t("base.domain") }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /^zitadel/ }));
    expect(
      (
        screen.getByRole("checkbox", {
          name: /^cloudnative-pg/,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    const prepare = screen.getByRole("button", { name: t("base.prepare") });
    expect((prepare as HTMLButtonElement).disabled).toBe(true);

    const domain = screen.getByRole("textbox", { name: t("base.domain") });
    fireEvent.change(domain, { target: { value: "Bad Domain" } });
    expect(screen.getByText(t("base.domainInvalid"))).toBeTruthy();
    fireEvent.change(domain, { target: { value: "lab.example.org" } });
    fireEvent.click(
      screen.getByRole("checkbox", { name: t("base.selfSigned") }),
    );
    fireEvent.click(prepare);
    expect(onLaunch).toHaveBeenCalledWith(
      ["traefik", "cert-manager", "cloudnative-pg", "zitadel"],
      { domain: "lab.example.org", issuer: "selfsigned" },
    );

    // Unchecking a dependency unchecks the module that needs it, and the domain is no longer asked.
    fireEvent.click(screen.getByRole("checkbox", { name: /^traefik/ }));
    expect(
      (screen.getByRole("checkbox", { name: /^zitadel/ }) as HTMLInputElement)
        .checked,
    ).toBe(false);
    expect(
      screen.queryByRole("textbox", { name: t("base.domain") }),
    ).toBeNull();
  });

  it("disables self-signed certificates without cert-manager", () => {
    render(<ClusterBaseSection {...props()} />);
    const selfSigned = screen.getByRole("checkbox", {
      name: t("base.selfSigned"),
    }) as HTMLInputElement;
    expect(selfSigned.disabled).toBe(false);
    fireEvent.click(screen.getByRole("checkbox", { name: /^cert-manager/ }));
    expect(selfSigned.disabled).toBe(true);
  });

  it("shows the requested domain and where the admin access lives", () => {
    render(
      <ClusterBaseSection
        {...props({
          cluster: cluster({
            base: {
              allowed: true,
              phase: "done",
              modules: [{ name: "nexus", sync: "Synced", health: "Healthy" }],
              catalog: [
                { name: "nexus", memoryBytes: 1, secret: "nexus/nexus-root" },
              ],
            },
          }),
          bootstrap: {
            status: "ready",
            bootstrap: {
              ...BOOTSTRAP,
              request: {
                modules: ["traefik", "nexus"],
                domain: "lab.example.org",
                actor: "alice",
                requestedAt: "2026-12-20T12:00:00Z",
                answered: true,
                accepted: true,
              },
            },
          },
        })}
      />,
    );
    expect(
      screen.getByText(t("base.requestDomain", { domain: "lab.example.org" })),
    ).toBeTruthy();
    expect(
      screen.getByText("kubectl -n nexus get secret nexus-root -o yaml"),
    ).toBeTruthy();
  });
});
