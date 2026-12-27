import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UpdatesStatus } from "@/models/updates";
import { t } from "@/i18n/testing";
import { UpdatesSection, versionRows } from "./UpdatesSection";

afterEach(cleanup);

const behind: UpdatesStatus = {
  console: { current: "v0.25.0", available: "v0.26.0", update: true },
  web: { current: "v0.30.0", available: "v0.30.0", update: false },
  agents: [
    {
      clusterId: "c1",
      cluster: "lab-1",
      connected: true,
      current: "v0.29.0",
      available: "v0.30.0",
      update: true,
    },
    {
      clusterId: "c2",
      cluster: "lab-2",
      connected: false,
      current: "",
      available: "v0.30.0",
      update: false,
    },
  ],
  available: true,
};

const upToDate: UpdatesStatus = {
  console: { current: "v0.26.0", available: "v0.26.0", update: false },
  web: { current: "v0.30.0", available: "v0.30.0", update: false },
  agents: [],
  available: false,
};

function renderSection(
  props: Partial<React.ComponentProps<typeof UpdatesSection>> = {},
) {
  const onApply = vi.fn().mockResolvedValue(true);
  render(
    <UpdatesSection
      status={behind}
      unavailable={false}
      applying={false}
      applyError={null}
      onApply={onApply}
      {...props}
    />,
  );
  return onApply;
}

describe("UpdatesSection", () => {
  it("lists the agents, then the interface, then the console", () => {
    const rows = versionRows(behind, t);
    expect(rows.map((row) => row.key)).toEqual([
      "agent-c1",
      "agent-c2",
      "web",
      "console",
    ]);
    expect(rows[1]?.offline).toBe(true);
  });

  it("shows each state with a word, not only a colour", () => {
    renderSection();
    expect(screen.getAllByText(t("updates.updateAvailable"))).toHaveLength(2);
    expect(screen.getByText(t("updates.offline"))).toBeTruthy();
    expect(screen.getByText(t("updates.upToDate"))).toBeTruthy();
    expect(screen.getByText(t("updates.availableText"))).toBeTruthy();
  });

  it("asks for a confirmation before updating", async () => {
    const onApply = renderSection();
    fireEvent.click(screen.getByRole("button", { name: t("updates.apply") }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText(t("updates.confirmText"))).toBeTruthy();

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (button) => button.textContent === t("updates.apply"),
      )!,
    );
    await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
  });

  it("offers no button when everything is up to date or while updating", () => {
    renderSection({ status: upToDate });
    expect(screen.getByText(t("updates.upToDateText"))).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: t("updates.apply") }),
    ).toBeNull();
    cleanup();

    renderSection({ applying: true });
    expect(screen.getByText(t("updates.applyingText"))).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: t("updates.apply") }),
    ).toBeNull();
  });

  it("explains a failed launch and an unreadable state", () => {
    renderSection({ applyError: "updates.failed" });
    expect(screen.getByText(t("updates.failed"))).toBeTruthy();
    cleanup();

    renderSection({ status: null, unavailable: true });
    expect(screen.getByText(t("updates.unavailableText"))).toBeTruthy();
  });
});
