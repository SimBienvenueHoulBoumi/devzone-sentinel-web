import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlatformEvent, StreamStatus } from "@/models";
import { ForbiddenError } from "@/services/http";
import {
  getEvents,
  openEventStream,
  toPlatformEventRecord,
} from "./events.service";

// Événement de test, conforme au contrat : seul l'identifiant varie.
function event(id: string): PlatformEvent {
  return {
    id,
    time: "2026-12-16T10:00:00Z",
    source: "sentinel",
    kind: "saturation_start",
    severity: "critical",
    subject: "node-1",
    message: "Nœud saturé",
  };
}

// Faux EventSource : le test pilote l'ouverture, les messages et les erreurs à la main.
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  closed = false;
  readonly url: string;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  close(): void {
    this.closed = true;
  }
}

describe("toPlatformEventRecord", () => {
  it("convertit la date RFC 3339 en Date et garde les autres champs", () => {
    const record = toPlatformEventRecord(event("42"));

    expect(record.time).toBeInstanceOf(Date);
    expect(record.time.toISOString()).toBe("2026-12-16T10:00:00.000Z");
    expect(record.id).toBe("42");
    expect(record.kind).toBe("saturation_start");
  });
});

describe("getEvents", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("interroge GET /api/events avec la limite demandée", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await getEvents(50);

    expect(fetchMock.mock.calls[0][0]).toBe("/api/events?limit=50");
  });

  it("convertit les dates des événements reçus", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify([event("42")]), { status: 200 }),
        ),
    );

    const [item] = await getEvents();

    expect(item.time).toBeInstanceOf(Date);
  });

  it("propage ForbiddenError sur une 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }),
        ),
    );

    await expect(getEvents()).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("openEventStream", () => {
  afterEach(() => {
    FakeEventSource.instances = [];
    vi.unstubAllGlobals();
  });

  it("ouvre le flux sur le même origine", () => {
    vi.stubGlobal("EventSource", FakeEventSource);

    openEventStream(
      () => undefined,
      () => undefined,
    );

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].url).toBe("/api/events/stream");
  });

  it("transmet les événements parsés et les changements d'état", () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    const received: string[] = [];
    const statuses: StreamStatus[] = [];
    openEventStream(
      (item) => received.push(item.id),
      (status) => statuses.push(status),
    );
    const source = FakeEventSource.instances[0];

    source.onopen?.();
    source.onmessage?.({
      data: JSON.stringify(event("7")),
    } as MessageEvent<string>);
    source.onerror?.();

    expect(statuses).toEqual(["connected", "disconnected"]);
    expect(received).toEqual(["7"]);
  });

  it("ignore un message mal formé sans couper le flux", () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    const onEvent = vi.fn();
    openEventStream(onEvent, () => undefined);
    const source = FakeEventSource.instances[0];

    source.onmessage?.({ data: "{pas du json" } as MessageEvent<string>);
    source.onmessage?.({
      data: JSON.stringify(event("8")),
    } as MessageEvent<string>);

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent.mock.calls[0][0].id).toBe("8");
  });

  it("ignores an event without a valid time (#100)", () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    const onEvent = vi.fn();
    openEventStream(onEvent, () => undefined);
    const source = FakeEventSource.instances[0];

    for (const data of [
      { id: "probe" },
      { ...event("9"), time: "not a date" },
      null,
    ]) {
      source.onmessage?.({
        data: JSON.stringify(data),
      } as MessageEvent<string>);
    }
    source.onmessage?.({
      data: JSON.stringify(event("10")),
    } as MessageEvent<string>);

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent.mock.calls[0][0].id).toBe("10");
  });

  it("renvoie une fonction qui ferme le flux", () => {
    vi.stubGlobal("EventSource", FakeEventSource);

    const close = openEventStream(
      () => undefined,
      () => undefined,
    );
    close();

    expect(FakeEventSource.instances[0].closed).toBe(true);
  });
});
