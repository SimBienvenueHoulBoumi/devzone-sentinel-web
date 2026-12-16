import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEventRecord, StreamStatus } from "@/models";
import { getEvents, openEventStream } from "@/services/events.service";
import { ForbiddenError } from "@/services/http";
import {
  EVENT_BUFFER_SIZE,
  mergeEvents,
  useEventStream,
} from "./use-event-stream";

// Les services sont simulés : le hook ne doit que relier l'amorce, le flux et l'état.
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

// Événement de test avec un identifiant donné ; le message suit l'identifiant.
function record(id: number): PlatformEventRecord {
  return {
    id: String(id),
    time: new Date("2026-12-16T10:00:00Z"),
    source: "sentinel",
    kind: "info",
    severity: "info",
    subject: "node-1",
    message: `événement ${id}`,
  };
}

// Pilote le flux simulé : récupère les callbacks passés à openEventStream et la fonction de fermeture.
function captureStream() {
  const close = vi.fn();
  let onEvent: (event: PlatformEventRecord) => void = () => undefined;
  let onStatus: (status: StreamStatus) => void = () => undefined;
  vi.mocked(openEventStream).mockImplementation((next, status) => {
    onEvent = next;
    onStatus = status;
    return close;
  });
  return {
    close,
    emit: (event: PlatformEventRecord) => act(() => onEvent(event)),
    status: (next: StreamStatus) => act(() => onStatus(next)),
  };
}

describe("mergeEvents", () => {
  it("retire les doublons et trie du plus récent au plus ancien", () => {
    const merged = mergeEvents([record(3), record(1)], [record(2), record(3)]);

    expect(merged.map((event) => event.id)).toEqual(["3", "2", "1"]);
  });

  it("ne garde que les EVENT_BUFFER_SIZE derniers événements", () => {
    const incoming = Array.from({ length: EVENT_BUFFER_SIZE + 5 }, (_, index) =>
      record(index + 1),
    );

    const merged = mergeEvents([], incoming);

    expect(merged).toHaveLength(EVENT_BUFFER_SIZE);
    expect(merged[0].id).toBe(String(EVENT_BUFFER_SIZE + 5));
  });
});

describe("useEventStream", () => {
  beforeEach(() => {
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("amorce le fil avec l'existant puis ajoute les événements du flux", async () => {
    vi.mocked(getEvents).mockResolvedValue([record(2), record(1)]);
    const stream = captureStream();
    const { result } = renderHook(() => useEventStream());

    await act(async () => undefined);
    expect(result.current.events.map((event) => event.id)).toEqual(["2", "1"]);

    await stream.emit(record(3));
    expect(result.current.events.map((event) => event.id)).toEqual([
      "3",
      "2",
      "1",
    ]);
  });

  it("signale la déconnexion puis la reconnexion", async () => {
    vi.mocked(getEvents).mockResolvedValue([]);
    const stream = captureStream();
    const { result } = renderHook(() => useEventStream());
    expect(result.current.status).toBe("connecting");

    await stream.status("connected");
    expect(result.current.status).toBe("connected");

    await stream.status("disconnected");
    expect(result.current.status).toBe("disconnected");

    await stream.status("connected");
    expect(result.current.status).toBe("connected");
  });

  it("ne garde jamais plus de 200 événements", async () => {
    vi.mocked(getEvents).mockResolvedValue([]);
    const stream = captureStream();
    const { result } = renderHook(() => useEventStream());
    await act(async () => undefined);

    for (let id = 1; id <= EVENT_BUFFER_SIZE + 10; id += 1) {
      await stream.emit(record(id));
    }

    expect(result.current.events).toHaveLength(EVENT_BUFFER_SIZE);
    expect(result.current.events[0].id).toBe(String(EVENT_BUFFER_SIZE + 10));
  });

  it("ne duplique pas un événement rejoué après une reconnexion", async () => {
    vi.mocked(getEvents).mockResolvedValue([]);
    const stream = captureStream();
    const { result } = renderHook(() => useEventStream());
    await act(async () => undefined);

    await stream.emit(record(5));
    await stream.status("disconnected");
    await stream.emit(record(5));

    expect(result.current.events.map((event) => event.id)).toEqual(["5"]);
  });

  it("passe en accès refusé quand l'API refuse l'amorce", async () => {
    vi.mocked(getEvents).mockRejectedValue(new ForbiddenError());
    captureStream();
    const { result } = renderHook(() => useEventStream());

    await act(async () => undefined);

    expect(result.current.forbidden).toBe(true);
  });

  it("ferme le flux au démontage", () => {
    vi.mocked(getEvents).mockResolvedValue([]);
    const stream = captureStream();
    const { unmount } = renderHook(() => useEventStream());

    unmount();

    expect(stream.close).toHaveBeenCalledTimes(1);
  });
});
