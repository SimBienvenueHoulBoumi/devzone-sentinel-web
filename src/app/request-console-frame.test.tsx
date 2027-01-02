import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAccess } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import { getPlatformStatus } from "@/services/platform-status.service";
import { getSetupStatus } from "@/services/setup.service";
import { RequestConsoleFrame } from "./request-console-frame";
import { t } from "@/i18n/testing";

// Les lectures côté serveur sont simulées : la garde ne doit décider que sur clusterConnected.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/services/access.service", () => ({ getAccess: vi.fn() }));
vi.mock("@/services/platform-status.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/services/platform-status.service")
  >()),
  getPlatformStatus: vi.fn(),
}));
vi.mock("@/services/chosen-cluster.server", () => ({
  readChosenCluster: vi.fn(async () => ""),
}));
vi.mock("@/services/setup.service", () => ({ getSetupStatus: vi.fn() }));
vi.mock("@/services/http/server", () => ({ createServerApiClient: vi.fn() }));
vi.mock("@/services/clusters.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/clusters.service")>()),
  getClusters: vi.fn(async () => []),
}));

// Rendu de la mise en page de console pour un état donné de la garde et des droits.
async function renderFrame(
  connected: boolean,
  canSupervise: boolean,
  baseReady = true,
) {
  vi.mocked(getAccess).mockResolvedValue({ canPortal: true, canSupervise });
  vi.mocked(getPlatformStatus).mockResolvedValue({
    level: "healthy",
    unhealthyCount: 0,
    total: 0,
  });
  vi.mocked(getSetupStatus).mockResolvedValue({
    clusterConnected: connected,
    baseReady,
  });
  return render(
    await RequestConsoleFrame({ children: <p>Protected content</p> }),
  );
}

describe("RequestConsoleFrame (cluster guard)", () => {
  beforeEach(() => {
    vi.mocked(createServerApiClient).mockResolvedValue({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    });
    vi.mocked(getAccess).mockReset();
    vi.mocked(getPlatformStatus).mockReset();
    vi.mocked(getSetupStatus).mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("blocks the console on the connection screen when no cluster is connected", async () => {
    await renderFrame(false, true);

    expect(
      screen.getByRole("heading", {
        name: t("setup.title"),
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.queryByText("Protected content")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("banner")).not.toBeNull();
  });

  it("keeps the onboarding on the services step until the base is installed", async () => {
    await renderFrame(true, true, false);

    expect(
      screen.getByRole("heading", {
        name: t("onboarding.servicesTitle"),
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.queryByText("Protected content")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("lets the console through when a cluster is connected", async () => {
    await renderFrame(true, true);

    expect(screen.getByText("Protected content")).toBeDefined();
    expect(
      screen.getByRole("navigation", { name: t("nav.main") }),
    ).toBeDefined();
    expect(
      screen.queryByRole("heading", { name: t("setup.title") }),
    ).toBeNull();
  });

  it("shows other roles only the configuration message", async () => {
    await renderFrame(false, false);

    expect(screen.getByText(t("setup.configRequiredText"))).toBeDefined();
    expect(
      screen.queryByRole("button", { name: t("setup.generate") }),
    ).toBeNull();
    expect(screen.queryByText("Protected content")).toBeNull();
  });

  it("closes the console when the cluster state cannot be read", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "healthy",
      unhealthyCount: 0,
      total: 0,
    });
    vi.mocked(getSetupStatus).mockRejectedValue(new ForbiddenError());

    render(await RequestConsoleFrame({ children: <p>Protected content</p> }));

    expect(
      screen.getByRole("heading", {
        name: t("setup.title"),
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.queryByText("Protected content")).toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });
});
