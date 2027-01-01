import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/provider";
import { LOADER_DELAY_MS, LOADER_LIMIT_MS, PageLoader } from "./PageLoader";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const LINKS = [
  ["other", "/services"],
  ["same", "/?q=x"],
  ["tab", "/services", "_blank"],
];

function view() {
  return (
    <I18nProvider locale="en">
      {LINKS.map(([name, href, target]) => (
        <a
          key={name}
          href={href}
          target={target}
          onClick={(event) => event.preventDefault()}
        >
          {name}
        </a>
      ))}
      <PageLoader />
    </I18nProvider>
  );
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const loader = () => screen.queryByRole("status");

describe("PageLoader", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pathname = "/";
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("waits for the next page, then goes away with it", () => {
    const { rerender } = render(view());
    fireEvent.click(screen.getByText("other"));
    wait(LOADER_DELAY_MS - 1);
    expect(loader()).toBeNull();
    wait(1);
    expect(loader()).not.toBeNull();
    pathname = "/services";
    rerender(view());
    expect(loader()).toBeNull();
  });

  it("does not flash when the page is fast", () => {
    const { rerender } = render(view());
    fireEvent.click(screen.getByText("other"));
    pathname = "/services";
    rerender(view());
    wait(LOADER_DELAY_MS);
    expect(loader()).toBeNull();
  });

  it("ignores a link that keeps this page", () => {
    render(view());
    fireEvent.click(screen.getByText("same"));
    fireEvent.click(screen.getByText("tab"));
    fireEvent.click(screen.getByText("other"), { metaKey: true });
    wait(LOADER_DELAY_MS);
    expect(loader()).toBeNull();
  });

  it("covers a reload, and gives the page back if it never leaves", () => {
    render(view());
    fireEvent(window, new Event("beforeunload"));
    wait(LOADER_DELAY_MS);
    expect(loader()).not.toBeNull();
    wait(LOADER_LIMIT_MS);
    expect(loader()).toBeNull();
    fireEvent(window, new Event("beforeunload"));
    wait(LOADER_DELAY_MS);
    fireEvent(window, new Event("pageshow"));
    expect(loader()).toBeNull();
  });
});
