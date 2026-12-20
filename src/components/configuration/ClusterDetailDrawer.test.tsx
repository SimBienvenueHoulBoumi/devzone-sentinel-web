import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Cluster } from "@/models";
import { ClusterDetailDrawer } from "./ClusterDetailDrawer";

// Instant de référence fixe, pour la durée du dernier contact.
const NOW = new Date("2026-12-16T12:00:00Z");

const cluster: Cluster = {
  id: "0f3c9a1e-cluster",
  name: "dev-1",
  environment: "dev",
  status: "connected",
  lastSeen: "2026-12-16T11:59:48Z",
  kubeVersion: "1.31",
  nodes: [
    { name: "node-1", ready: true },
    { name: "node-2", ready: false },
  ],
};

afterEach(() => {
  cleanup();
});

describe("ClusterDetailDrawer", () => {
  it("ne montre rien quand aucun cluster n'est ouvert", () => {
    render(
      <ClusterDetailDrawer cluster={undefined} now={NOW} onClose={vi.fn()} />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("affiche l'identifiant, les faits et la liste des nœuds avec leur état", () => {
    render(
      <ClusterDetailDrawer cluster={cluster} now={NOW} onClose={vi.fn()} />,
    );

    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(within(dialog).getByText("0f3c9a1e-cluster")).toBeDefined();
    expect(within(dialog).getByText("1.31")).toBeDefined();
    expect(within(dialog).getByText("il y a 12 s")).toBeDefined();
    expect(within(dialog).getByText("Connecté")).toBeDefined();

    const nodes = within(dialog).getAllByRole("listitem");
    expect(nodes).toHaveLength(2);
    expect(within(nodes[0]).getByText("node-1")).toBeDefined();
    expect(within(nodes[0]).getByText("Prêt")).toBeDefined();
    expect(within(nodes[1]).getByText("node-2")).toBeDefined();
    expect(within(nodes[1]).getByText("Non prêt")).toBeDefined();
  });

  it("dit qu'aucun nœud n'est remonté quand la liste est vide", () => {
    render(
      <ClusterDetailDrawer
        cluster={{ ...cluster, nodes: [] }}
        now={NOW}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Aucun nœud remonté")).toBeDefined();
  });

  it("forwards the audit state and launch action to the audit section", () => {
    const onLaunch = vi.fn();
    render(
      <ClusterDetailDrawer
        cluster={cluster}
        now={NOW}
        onClose={vi.fn()}
        audit={{
          audit: {
            status: "ready",
            report: {
              clusterId: cluster.id,
              generatedAt: NOW,
              checks: [
                {
                  id: "image-without-tag",
                  ok: false,
                  findings: [
                    {
                      namespace: "devzone-apps",
                      kind: "Pod",
                      name: "api-1",
                      container: "api",
                      message: 'image "nginx" has no tag',
                    },
                  ],
                },
                { id: "container-root", ok: true, findings: [] },
                { id: "missing-resource-limits", ok: true, findings: [] },
                { id: "ingress-without-tls", ok: true, findings: [] },
              ],
            },
          },
          canLaunch: true,
          launching: false,
          waiting: false,
          launchError: null,
          onLaunch,
        }}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(
      within(dialog).getByRole("heading", { name: "Dernier audit" }),
    ).toBeDefined();
    expect(within(dialog).getByText('image "nginx" has no tag')).toBeDefined();
    within(dialog).getByRole("button", { name: "Lancer un audit" }).click();
    expect(onLaunch).toHaveBeenCalledTimes(1);
  });
});
