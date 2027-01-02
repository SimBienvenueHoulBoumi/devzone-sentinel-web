import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { t } from "@/i18n/testing";
import { PagedList } from "./PagedList";

const names = (count: number) =>
  Array.from({ length: count }, (_, index) => `s${index + 1}`);

function list(items: string[], reveal?: string) {
  return (
    <PagedList
      label="Databases"
      items={items}
      pageSize={5}
      keyOf={(item) => item}
      render={(item) => item}
      reveal={reveal}
    />
  );
}

const shown = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent);
const goTo = (page: number) =>
  fireEvent.click(
    screen.getByRole("button", { name: t("table.page", { page }) }),
  );

describe("PagedList", () => {
  afterEach(cleanup);

  it("shows a short list whole, without a bar", () => {
    render(list(names(5)));
    expect(shown()).toHaveLength(5);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("shows one page at a time, under a bar that names the list", () => {
    render(list(names(7)));
    expect(shown()).toEqual(names(5));
    goTo(2);
    expect(shown()).toEqual(["s6", "s7"]);
    expect(screen.getByRole("navigation", { name: /Databases/ })).toBeTruthy();
  });

  it("falls back to the last page, and stays there when the list grows", () => {
    const { rerender } = render(list(names(11)));
    goTo(3);
    rerender(list(names(7)));
    expect(shown()).toEqual(["s6", "s7"]);
    rerender(list(names(11)));
    expect(shown()).toEqual(["s6", "s7", "s8", "s9", "s10"]);
  });

  it("goes to the awaited item when it appears, once", () => {
    const { rerender } = render(list(names(5), "s7"));
    expect(shown()).toEqual(names(5));
    rerender(list(names(7), "s7"));
    expect(shown()).toEqual(["s6", "s7"]);
    goTo(1);
    rerender(list(names(8), "s7"));
    expect(shown()).toEqual(names(5));
  });
});
