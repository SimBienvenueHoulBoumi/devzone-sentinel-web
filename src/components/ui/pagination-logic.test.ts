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
  ])("%i rows give %i page(s), at least one", (total, expected) => {
    expect(pageCount(total, 10)).toBe(expected);
  });
});

describe("paginate", () => {
  it("returns nothing for an empty table", () => {
    expect(paginate([], 1, 10)).toEqual([]);
  });

  it("keeps the 10 rows of a single page without splitting", () => {
    expect(paginate(lines(10), 1, 10)).toEqual(lines(10));
  });

  it("splits 11 rows into 10 then 1", () => {
    expect(paginate(lines(11), 1, 10)).toEqual(lines(10));
    expect(paginate(lines(11), 2, 10)).toEqual([11]);
  });

  it("splits 47 rows: first, middle and last page", () => {
    const rows = lines(47);
    expect(paginate(rows, 1, 10)).toEqual(lines(10));
    expect(paginate(rows, 3, 10)).toEqual([
      21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
    ]);
    expect(paginate(rows, 5, 10)).toEqual([41, 42, 43, 44, 45, 46, 47]);
  });

  it("brings an out-of-bounds page within bounds", () => {
    expect(paginate(lines(47), 9, 10)).toEqual([41, 42, 43, 44, 45, 46, 47]);
    expect(paginate(lines(47), 0, 10)).toEqual(lines(10));
  });

  it("does not change the given array", () => {
    const rows = lines(15);
    paginate(rows, 2, 10);
    expect(rows).toEqual(lines(15));
  });
});

describe("pageBounds", () => {
  it("gives 0 to 0 for an empty total", () => {
    expect(pageBounds(1, 10, 0)).toEqual({ start: 0, end: 0 });
  });

  it("gives 11 to 20 on the second page of 47 rows", () => {
    expect(pageBounds(2, 10, 47)).toEqual({ start: 11, end: 20 });
  });

  it("ends the last page at the last row", () => {
    expect(pageBounds(5, 10, 47)).toEqual({ start: 41, end: 47 });
  });
});

describe("clampPage", () => {
  it("keeps a valid page and brings the others within bounds", () => {
    expect(clampPage(3, 47, 10)).toBe(3);
    expect(clampPage(9, 47, 10)).toBe(5);
    expect(clampPage(2, 5, 10)).toBe(1);
    expect(clampPage(0, 47, 10)).toBe(1);
  });
});

describe("pageWindow", () => {
  it("shows every page up to 7", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("shows a gap beyond 7 pages, on the first page", () => {
    expect(pageWindow(1, 47)).toEqual([1, 2, 3, 4, 5, "…", 47]);
  });

  it("centers the window on the middle page", () => {
    expect(pageWindow(24, 47)).toEqual([1, "…", 23, 24, 25, "…", 47]);
  });

  it("shows the end on the last page", () => {
    expect(pageWindow(47, 47)).toEqual([1, "…", 43, 44, 45, 46, 47]);
  });
});
