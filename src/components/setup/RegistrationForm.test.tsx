import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RegistrationForm } from "./RegistrationForm";
import { t } from "@/i18n/testing";

afterEach(() => {
  cleanup();
});

describe("RegistrationForm", () => {
  it("prefills the name with devzone and offers the three environments", () => {
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={vi.fn()} />,
    );

    expect(screen.getByLabelText(t("setup.name"))).toHaveProperty(
      "value",
      "devzone",
    );
    const environment = screen.getByLabelText(
      t("clusters.environment"),
    ) as HTMLSelectElement;
    expect(
      Array.from(environment.options).map((option) => option.value),
    ).toEqual(["dev", "recette", "prod"]);
  });

  it("sends the trimmed name and the chosen environment", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText(t("setup.name")), {
      target: { value: "  prod-1 " },
    });
    fireEvent.change(screen.getByLabelText(t("clusters.environment")), {
      target: { value: "prod" },
    });
    fireEvent.change(screen.getByLabelText(t("setup.repoUrl")), {
      target: { value: "https://github.com/team/config.git" },
    });
    fireEvent.change(screen.getByLabelText(t("setup.repoPath")), {
      target: { value: "envs/prod" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: "prod-1",
      environment: "prod",
      configRepo: {
        url: "https://github.com/team/config.git",
        branch: "",
        path: "envs/prod",
      },
    });
  });

  it("requires the configuration repository and refuses an unsafe one", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(t("registration.errors.repoUrlRequired")),
    ).toBeDefined();

    fireEvent.change(screen.getByLabelText(t("setup.repoUrl")), {
      target: { value: "http://github.com/team/config.git" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByLabelText(t("setup.repoUrl")).getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("shows the field error and sends nothing when the name is invalid", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText(t("setup.name")), {
      target: { value: "Mon Cluster" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));

    expect(onSubmit).not.toHaveBeenCalled();
    const input = screen.getByLabelText(t("setup.name"));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(t("registration.errors.nameFormat"))).toBeDefined();
  });

  it("refuses an empty name", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText(t("setup.name")), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(t("registration.errors.nameRequired")),
    ).toBeDefined();
  });

  it("shows the sending state and the creation error", () => {
    render(
      <RegistrationForm
        submitting={true}
        error="registration.errors.failed"
        onSubmit={vi.fn()}
      />,
    );

    expect(
      screen
        .getByRole("button", { name: t("setup.generate") })
        .getAttribute("aria-busy"),
    ).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe(
      t("registration.errors.failed"),
    );
  });
});
