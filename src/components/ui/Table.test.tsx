import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Table, type TableColumn } from "./Table";

interface Row {
  name: string;
  count: number;
}

const COLUMNS: TableColumn<Row>[] = [
  {
    key: "name",
    header: "Nom",
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    key: "count",
    header: "Réparations",
    cell: (row) => row.count,
    sortValue: (row) => row.count,
  },
];

const ROWS: Row[] = [
  { name: "Grafana", count: 0 },
  { name: "Gitea", count: 3 },
  { name: "Éléa", count: 1 },
];

// Noms des lignes dans l'ordre d'affichage, pour vérifier le tri.
function rowNames(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent ?? "");
}

describe("Table", () => {
  afterEach(() => {
    cleanup();
  });

  it("trie par colonne puis inverse le tri au second clic", () => {
    render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(row) => row.name}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Nom/ }));
    expect(rowNames()).toEqual(["Éléa", "Gitea", "Grafana"]);
    expect(
      screen
        .getByRole("columnheader", { name: /Nom/ })
        .getAttribute("aria-sort"),
    ).toBe("ascending");

    fireEvent.click(screen.getByRole("button", { name: /Nom/ }));
    expect(rowNames()).toEqual(["Grafana", "Gitea", "Éléa"]);
  });

  it("trie les nombres numériquement", () => {
    render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(row) => row.name}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Réparations/ }));

    expect(rowNames()).toEqual(["Grafana", "Éléa", "Gitea"]);
  });

  it("filtre le texte sans tenir compte de la casse ni des accents", () => {
    render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(row) => row.name}
        filterText={(row) => row.name}
      />,
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "elea" },
    });

    expect(rowNames()).toEqual(["Éléa"]);
  });

  it("affiche l'état vide quand il n'y a aucune ligne", () => {
    render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={[]}
        getRowKey={(row) => row.name}
        emptyTitle="Aucune application"
      />,
    );

    expect(screen.getByText("Aucune application")).toBeDefined();
  });

  it("affiche un état « aucun résultat » quand le filtre ne retient rien", () => {
    render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(row) => row.name}
        filterText={(row) => row.name}
      />,
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "zzz" },
    });

    expect(screen.getByText("Aucun résultat")).toBeDefined();
  });

  it("affiche des squelettes pendant le chargement", () => {
    const { container } = render(
      <Table
        caption="Apps"
        columns={COLUMNS}
        rows={[]}
        getRowKey={(row) => row.name}
        loading
      />,
    );

    expect(
      container.querySelectorAll(".motion-safe\\:animate-pulse").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Aucune donnée")).toBeNull();
  });
});
