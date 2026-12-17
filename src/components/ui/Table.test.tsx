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

  describe("alignement des colonnes", () => {
    const ALIGNED_COLUMNS: TableColumn<Row>[] = [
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
        align: "right",
      },
    ];

    it("aligne à droite l'en-tête et les cellules de la colonne alignée, et elles seules", () => {
      render(
        <Table
          caption="Apps"
          columns={ALIGNED_COLUMNS}
          rows={ROWS}
          getRowKey={(row) => row.name}
        />,
      );

      const headers = screen.getAllByRole("columnheader");
      expect(headers[0].classList.contains("text-right")).toBe(false);
      expect(headers[1].classList.contains("text-right")).toBe(true);

      const bodyRows = screen.getAllByRole("row").slice(1);
      for (const row of bodyRows) {
        const cells = within(row).getAllByRole("cell");
        expect(cells[0].classList.contains("text-right")).toBe(false);
        expect(cells[1].classList.contains("text-right")).toBe(true);
      }
    });

    it("place le bouton de tri d'une colonne à droite en justify-end, flèche avant le libellé", () => {
      render(
        <Table
          caption="Apps"
          columns={ALIGNED_COLUMNS}
          rows={ROWS}
          getRowKey={(row) => row.name}
        />,
      );

      const button = screen.getByRole("button", { name: /Réparations/ });
      expect(button.classList.contains("justify-end")).toBe(true);
      expect(button.firstElementChild?.tagName.toLowerCase()).toBe("svg");

      const leftButton = screen.getByRole("button", { name: /Nom/ });
      expect(leftButton.classList.contains("justify-end")).toBe(false);
      expect(leftButton.lastElementChild?.tagName.toLowerCase()).toBe("svg");
    });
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

  describe("pagination", () => {
    const PAGINATION_NAME = "Pagination du tableau";

    // Lignes « Ligne 01 » à « Ligne N », avec un compteur croissant pour tester le tri.
    function makeRows(n: number): Row[] {
      return Array.from({ length: n }, (_, index) => ({
        name: `Ligne ${String(index + 1).padStart(2, "0")}`,
        count: index + 1,
      }));
    }

    it("n'affiche aucune barre à 10 lignes", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(10)}
          getRowKey={(row) => row.name}
        />,
      );

      expect(rowNames()).toHaveLength(10);
      expect(
        screen.queryByRole("navigation", { name: PAGINATION_NAME }),
      ).toBeNull();
    });

    it("affiche une barre à 11 lignes, avec 10 lignes sur la première page", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(11)}
          getRowKey={(row) => row.name}
        />,
      );

      expect(rowNames()).toHaveLength(10);
      const nav = screen.getByRole("navigation", { name: PAGINATION_NAME });
      expect(within(nav).getByText("1–10 sur 11")).toBeDefined();
    });

    it("passe à la page suivante puis revient avec Précédent", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(11)}
          getRowKey={(row) => row.name}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Suivant" }));
      expect(rowNames()).toEqual(["Ligne 11"]);

      fireEvent.click(screen.getByRole("button", { name: "Précédent" }));
      expect(rowNames()).toHaveLength(10);
      expect(rowNames()[0]).toBe("Ligne 01");
    });

    it("trie avant de paginer et revient à la page 1 au changement de tri", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(11)}
          getRowKey={(row) => row.name}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
      expect(rowNames()).toEqual(["Ligne 11"]);

      // Tri décroissant sur le compteur : la première page doit contenir la plus grande valeur de tout le tableau.
      fireEvent.click(screen.getByRole("button", { name: /Réparations/ }));
      fireEvent.click(screen.getByRole("button", { name: /Réparations/ }));
      expect(rowNames()[0]).toBe("Ligne 11");
      expect(rowNames()).toHaveLength(10);
      expect(
        screen
          .getByRole("button", { name: "Page 1" })
          .getAttribute("aria-current"),
      ).toBe("page");
    });

    it("ramène la page courante dans les bornes quand les lignes diminuent", () => {
      const { rerender } = render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(25)}
          getRowKey={(row) => row.name}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
      expect(rowNames()).toEqual([
        "Ligne 21",
        "Ligne 22",
        "Ligne 23",
        "Ligne 24",
        "Ligne 25",
      ]);

      rerender(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(12)}
          getRowKey={(row) => row.name}
        />,
      );

      expect(rowNames()).toEqual(["Ligne 11", "Ligne 12"]);
      expect(
        screen
          .getByRole("button", { name: "Page 2" })
          .getAttribute("aria-current"),
      ).toBe("page");
    });

    it("expose une navigation ARIA avec page courante et boutons désactivés aux extrémités", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(11)}
          getRowKey={(row) => row.name}
        />,
      );

      const nav = screen.getByRole("navigation", { name: PAGINATION_NAME });
      expect(nav.tagName).toBe("NAV");
      expect(
        screen
          .getByRole("button", { name: "Page 1" })
          .getAttribute("aria-current"),
      ).toBe("page");
      expect(
        screen
          .getByRole("button", { name: "Page 2" })
          .getAttribute("aria-current"),
      ).toBeNull();
      expect(
        (screen.getByRole("button", { name: "Précédent" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: "Suivant" }));
      expect(
        (screen.getByRole("button", { name: "Suivant" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
    });
  });
});
