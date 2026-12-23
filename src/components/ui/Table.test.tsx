import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Table, type TableColumn } from "./Table";
import { t } from "@/i18n/testing";

interface Row {
  name: string;
  count: number;
}

const COLUMNS: TableColumn<Row>[] = [
  {
    key: "name",
    header: t("clusters.name"),
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    key: "count",
    header: t("activity.typeRepairs"),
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

  describe("column alignment", () => {
    const ALIGNED_COLUMNS: TableColumn<Row>[] = [
      {
        key: "name",
        header: t("clusters.name"),
        cell: (row) => row.name,
        sortValue: (row) => row.name,
      },
      {
        key: "count",
        header: t("activity.typeRepairs"),
        cell: (row) => row.count,
        sortValue: (row) => row.count,
        align: "right",
      },
    ];

    it("right-aligns the header and the cells of the aligned column, and only those", () => {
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

    it("puts the sort button of a right column in justify-end, arrow before the label", () => {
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

  it("sorts by column then reverses on the second click", () => {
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

  it("sorts numbers numerically", () => {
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

  it("filters text ignoring case and accents", () => {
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

  it("shows the empty state when there is no row", () => {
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

  it("shows a no result state when the filter keeps nothing", () => {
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

    expect(screen.getByText(t("table.noResult"))).toBeDefined();
  });

  it("shows skeletons while loading", () => {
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
    expect(screen.queryByText(t("table.noData"))).toBeNull();
  });

  describe("pagination", () => {
    const PAGINATION_NAME = t("table.pagination");

    // Lignes « Ligne 01 » à « Ligne N », avec un compteur croissant pour tester le tri.
    function makeRows(n: number): Row[] {
      return Array.from({ length: n }, (_, index) => ({
        name: `Ligne ${String(index + 1).padStart(2, "0")}`,
        count: index + 1,
      }));
    }

    it("shows no bar at 10 rows", () => {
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

    it("shows a bar at 11 rows, with 10 rows on the first page", () => {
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
      expect(
        within(nav).getByText(
          t("table.range", { start: 1, end: 10, total: 11 }),
        ),
      ).toBeDefined();
    });

    it("goes to the next page then back with Previous", () => {
      render(
        <Table
          caption="Apps"
          columns={COLUMNS}
          rows={makeRows(11)}
          getRowKey={(row) => row.name}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: t("table.next") }));
      expect(rowNames()).toEqual(["Ligne 11"]);

      fireEvent.click(
        screen.getByRole("button", { name: t("table.previous") }),
      );
      expect(rowNames()).toHaveLength(10);
      expect(rowNames()[0]).toBe("Ligne 01");
    });

    it("sorts before paginating and goes back to page 1 when the sort changes", () => {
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

    it("brings the current page back within bounds when rows decrease", () => {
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

    it("exposes an ARIA navigation with the current page and disabled buttons at the ends", () => {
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
        (
          screen.getByRole("button", {
            name: t("table.previous"),
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: t("table.next") }));
      expect(
        (
          screen.getByRole("button", {
            name: t("table.next"),
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
    });
  });
});
