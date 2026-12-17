import { describe, expect, it } from "vitest";
import {
  clampPage,
  pageBounds,
  pageCount,
  pageWindow,
  paginate,
} from "./pagination-logic";

// Lignes fictives numérotées de 1 à n, pour vérifier les tranches.
function lines(n: number): number[] {
  return Array.from({ length: n }, (_, index) => index + 1);
}

describe("pageCount", () => {
  it.each([
    [0, 1],
    [10, 1],
    [11, 2],
    [47, 5],
  ])("%i lignes donnent %i page(s), au moins une", (total, expected) => {
    expect(pageCount(total, 10)).toBe(expected);
  });
});

describe("paginate", () => {
  it("ne renvoie rien pour un tableau vide", () => {
    expect(paginate([], 1, 10)).toEqual([]);
  });

  it("garde les 10 lignes d'une seule page sans découper", () => {
    expect(paginate(lines(10), 1, 10)).toEqual(lines(10));
  });

  it("découpe 11 lignes en 10 puis 1", () => {
    expect(paginate(lines(11), 1, 10)).toEqual(lines(10));
    expect(paginate(lines(11), 2, 10)).toEqual([11]);
  });

  it("découpe 47 lignes : première, milieu et dernière page", () => {
    const rows = lines(47);
    expect(paginate(rows, 1, 10)).toEqual(lines(10));
    expect(paginate(rows, 3, 10)).toEqual([
      21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
    ]);
    expect(paginate(rows, 5, 10)).toEqual([41, 42, 43, 44, 45, 46, 47]);
  });

  it("ramène une page hors bornes dans les bornes", () => {
    expect(paginate(lines(47), 9, 10)).toEqual([41, 42, 43, 44, 45, 46, 47]);
    expect(paginate(lines(47), 0, 10)).toEqual(lines(10));
  });

  it("ne modifie pas le tableau reçu", () => {
    const rows = lines(15);
    paginate(rows, 2, 10);
    expect(rows).toEqual(lines(15));
  });
});

describe("pageBounds", () => {
  it("donne 0 à 0 pour un total nul", () => {
    expect(pageBounds(1, 10, 0)).toEqual({ start: 0, end: 0 });
  });

  it("donne 11 à 20 sur la deuxième page de 47 lignes", () => {
    expect(pageBounds(2, 10, 47)).toEqual({ start: 11, end: 20 });
  });

  it("finit la dernière page à la dernière ligne", () => {
    expect(pageBounds(5, 10, 47)).toEqual({ start: 41, end: 47 });
  });
});

describe("clampPage", () => {
  it("garde une page valide et ramène les autres dans les bornes", () => {
    expect(clampPage(3, 47, 10)).toBe(3);
    expect(clampPage(9, 47, 10)).toBe(5);
    expect(clampPage(2, 5, 10)).toBe(1);
    expect(clampPage(0, 47, 10)).toBe(1);
  });
});

describe("pageWindow", () => {
  it("affiche toutes les pages jusqu'à 7", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("affiche une coupure au-delà de 7 pages, à la première page", () => {
    expect(pageWindow(1, 47)).toEqual([1, 2, 3, 4, 5, "…", 47]);
  });

  it("centre la fenêtre sur la page du milieu", () => {
    expect(pageWindow(24, 47)).toEqual([1, "…", 23, 24, 25, "…", 47]);
  });

  it("affiche la fin à la dernière page", () => {
    expect(pageWindow(47, 47)).toEqual([1, "…", 43, 44, 45, 46, 47]);
  });
});
