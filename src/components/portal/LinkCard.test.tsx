import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n/testing";
import { LinkCard } from "./LinkCard";

const link = {
  name: "Nexus",
  description: "Libraries",
  group: "",
  url: "https://nexus.example.org",
};

describe("LinkCard", () => {
  afterEach(cleanup);

  it("lets the user refresh an access granted after they signed in", () => {
    const onRenew = vi.fn();
    render(<LinkCard link={{ ...link, allowed: false }} onRenew={onRenew} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: t("services.renewLabel", { service: "Nexus" }),
      }),
    );
    expect(onRenew).toHaveBeenCalledOnce();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("offers no refresh on a service the user can open", () => {
    render(<LinkCard link={link} onRenew={vi.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
