import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Cluster } from "@/models";
import { ClustersTable } from "./ClustersTable";
import { t } from "@/i18n/testing";

// Instant de référence fixe : la durée relative ne dépend pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

// Trois clusters : un connecté (dont un nœud non prêt), un injoignable, un en attente sans nœud.
const clusters: Cluster[] = [
  {
    id: "c1",
    name: "dev-1",
    environment: "dev",
    status: "connected",
    lastSeen: "2026-12-16T11:59:48Z",
    kubeVersion: "1.31",
    nodes: [
      { name: "node-1", ready: true },
      { name: "node-2", ready: true },
      { name: "node-3", ready: false },
    ],
  },
  {
    id: "c2",
    name: "prod-1",
    environment: "prod",
    status: "unreachable",
    lastSeen: "2026-12-16T11:00:00Z",
    kubeVersion: "1.30",
    nodes: [],
  },
  {
    id: "c3",
    name: "recette-1",
    environment: "recette",
    status: "pending",
    lastSeen: null,
    kubeVersion: "",
    nodes: [],
  },
];

afterEach(() => {
  cleanup();
});

describe("ClustersTable", () => {
  it("shows one row per cluster, with its environment, version and ready nodes", () => {
    render(
      <ClustersTable
        clusters={clusters}
        now={NOW}
        loading={false}
        onSelect={vi.fn()}
      />,
    );

    const table = screen.getByRole("table", { name: t("clusters.caption") });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);

    const first = within(rows[0]);
    expect(first.getByRole("button", { name: "dev-1" })).toBeDefined();
    expect(first.getByText("dev")).toBeDefined();
    expect(first.getByText("1.31")).toBeDefined();
    expect(first.getByText("2 / 3")).toBeDefined();
  });

  it("shows the state as a badge: connected, unreachable or pending", () => {
    render(
      <ClustersTable
        clusters={clusters}
        now={NOW}
        loading={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText(t("clusters.status.connected"))).toBeDefined();
    expect(screen.getByText(t("clusters.status.unreachable"))).toBeDefined();
    expect(screen.getByText(t("clusters.status.pending"))).toBeDefined();
  });

  it("shows the last contact as a relative time, and never without contact", () => {
    render(
      <ClustersTable
        clusters={clusters}
        now={NOW}
        loading={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText("il y a 12 s")).toBeDefined();
    expect(screen.getByText("il y a 1 h")).toBeDefined();
    expect(screen.getByText(t("clusters.lastSeen.never"))).toBeDefined();
  });

  it("replaces a missing version with unknown", () => {
    render(
      <ClustersTable
        clusters={clusters}
        now={NOW}
        loading={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText(t("clusters.unknownVersion"))).toBeDefined();
  });

  it("passes the chosen cluster on a click on its name", () => {
    const onSelect = vi.fn();
    render(
      <ClustersTable
        clusters={clusters}
        now={NOW}
        loading={false}
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "prod-1" }));

    expect(onSelect).toHaveBeenCalledWith(clusters[1]);
  });

  it("shows the no connected cluster empty state without rows", () => {
    render(
      <ClustersTable
        clusters={[]}
        now={NOW}
        loading={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText(t("clusters.none"))).toBeDefined();
    // Deux lignes seulement : l'en-tête et la ligne d'état vide, sans aucune donnée.
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });
});
