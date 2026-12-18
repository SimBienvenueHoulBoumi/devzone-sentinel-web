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
  it("affiche le formulaire au superadmin avant toute commande", () => {
    render(<ClusterConnectScreen {...props()} />);

    expect(
      screen.getByRole("heading", {
        name: "Connecter votre cluster",
        level: 1,
      }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Générer la commande" }),
    ).toBeDefined();
  });

  it("affiche à un autre rôle le message de configuration, sans formulaire", () => {
    render(<ClusterConnectScreen {...props({ canRegister: false })} />);

    expect(
      screen.getByText(
        "La plateforme n'est connectée à aucun cluster. Un administrateur doit la configurer.",
      ),
    ).toBeDefined();
    expect(
      screen.queryByRole("button", { name: "Générer la commande" }),
    ).toBeNull();
    expect(screen.queryByLabelText("Nom du cluster")).toBeNull();
  });

  it("montre la commande, l'avertissement d'affichage unique et l'attente", () => {
    render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    expect(
      screen.getByText("Ce jeton n'est affiché qu'une fois"),
    ).toBeDefined();
    expect(screen.getByText(REGISTRATION.command)).toBeDefined();
    expect(screen.getByText(/La commande expire à/)).toBeDefined();
    expect(screen.getByText("En attente de l'agent…")).toBeDefined();
  });

  it("affiche « Cluster connecté » avec le nom du cluster au succès", () => {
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
    expect(within(alert).getByText("Cluster connecté")).toBeDefined();
    expect(alert.textContent).toContain("« dev-1 »");
  });

  it("propose de générer une nouvelle commande quand le jeton a expiré", () => {
    const onRenew = vi.fn();
    render(
      <ClusterConnectScreen
        {...props({ phase: "expired", registration: REGISTRATION, onRenew })}
      />,
    );

    expect(screen.getByText("Commande expirée")).toBeDefined();
    fireEvent.click(
      screen.getByRole("button", { name: "Générer une nouvelle commande" }),
    );
    expect(onRenew).toHaveBeenCalledTimes(1);
  });

  it("affiche le prérequis devzonectl en phase waiting, absent sinon", () => {
    const { rerender } = render(
      <ClusterConnectScreen
        {...props({ phase: "waiting", registration: REGISTRATION })}
      />,
    );

    expect(
      screen.getByText(/À lancer sur le poste où devzone est installé/),
    ).toBeDefined();
    const code = screen.getByText("~/.devzone/bin/devzonectl");
    expect(code.tagName.toLowerCase()).toBe("code");

    rerender(<ClusterConnectScreen {...props({ phase: "idle" })} />);
    expect(
      screen.queryByText(/À lancer sur le poste où devzone est installé/),
    ).toBeNull();
    expect(screen.queryByText("~/.devzone/bin/devzonectl")).toBeNull();

    rerender(
      <ClusterConnectScreen
        {...props({ phase: "expired", registration: REGISTRATION })}
      />,
    );
    expect(
      screen.queryByText(/À lancer sur le poste où devzone est installé/),
    ).toBeNull();

    rerender(
      <ClusterConnectScreen
        {...props({
          phase: "connected",
          registration: REGISTRATION,
          clusterName: "dev-1",
        })}
      />,
    );
    expect(
      screen.queryByText(/À lancer sur le poste où devzone est installé/),
    ).toBeNull();
  });
});
