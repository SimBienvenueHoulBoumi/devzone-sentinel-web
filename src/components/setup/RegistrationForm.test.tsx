import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RegistrationForm } from "./RegistrationForm";

afterEach(() => {
  cleanup();
});

describe("RegistrationForm", () => {
  it("préremplit le nom avec devzone et propose les trois environnements", () => {
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={vi.fn()} />,
    );

    expect(screen.getByLabelText("Nom du cluster")).toHaveProperty(
      "value",
      "devzone",
    );
    const environment = screen.getByLabelText(
      "Environnement",
    ) as HTMLSelectElement;
    expect(
      Array.from(environment.options).map((option) => option.value),
    ).toEqual(["dev", "recette", "prod"]);
  });

  it("envoie le nom sans espaces et l'environnement choisi", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText("Nom du cluster"), {
      target: { value: "  prod-1 " },
    });
    fireEvent.change(screen.getByLabelText("Environnement"), {
      target: { value: "prod" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Générer la commande" }),
    );

    expect(onSubmit).toHaveBeenCalledWith({
      name: "prod-1",
      environment: "prod",
    });
  });

  it("affiche l'erreur du champ et n'envoie rien quand le nom est invalide", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText("Nom du cluster"), {
      target: { value: "Mon Cluster" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Générer la commande" }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
    const input = screen.getByLabelText("Nom du cluster");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Utilisez 63 caractères au plus/)).toBeDefined();
  });

  it("refuse un nom vide", () => {
    const onSubmit = vi.fn();
    render(
      <RegistrationForm submitting={false} error={null} onSubmit={onSubmit} />,
    );

    fireEvent.change(screen.getByLabelText("Nom du cluster"), {
      target: { value: "" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Générer la commande" }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Indiquez un nom pour le cluster.")).toBeDefined();
  });

  it("montre l'état d'envoi et l'erreur de création", () => {
    render(
      <RegistrationForm
        submitting={true}
        error="La commande n'a pas pu être générée. Réessayez."
        onSubmit={vi.fn()}
      />,
    );

    expect(
      screen
        .getByRole("button", { name: "Générer la commande" })
        .getAttribute("aria-busy"),
    ).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Réessayez");
  });
});
