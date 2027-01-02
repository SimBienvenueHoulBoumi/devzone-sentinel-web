import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n/testing";
import type { BaseModule, ServiceConnection } from "@/models";
import { ConnectionDialog } from "./ConnectionDialog";

const connection: ServiceConnection = {
  host: "devzone-kafka.kafka.svc.cluster.local",
  port: 9092,
  service: "devzone-kafka",
  localPort: 9095,
  username: "admin",
  passwordKey: "password",
  env: [
    { name: "KAFKA_BOOTSTRAP_SERVERS", value: "{host}:{port}" },
    { name: "KAFKA_SASL_PASSWORD", value: "{password}" },
  ],
};

const kafka: BaseModule = {
  name: "kafka",
  namespace: "kafka",
  secret: "kafka/access",
  memoryBytes: 1,
  connection,
};

const show = () =>
  render(
    <ConnectionDialog
      module={kafka}
      connection={connection}
      service="Kafka"
      onClose={vi.fn()}
    />,
  );

describe("ConnectionDialog", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("gives an application of the cluster its address, and no password", () => {
    show();
    const dialog = screen.getByRole("dialog", {
      name: t("connection.title", { service: "Kafka" }),
    });
    expect(dialog.textContent).toContain(
      'KAFKA_BOOTSTRAP_SERVERS="devzone-kafka.kafka.svc.cluster.local:9092"',
    );
    expect(dialog.textContent).toContain(
      "kubectl -n kafka get secret access -o jsonpath='{.data.password}' | base64 -d",
    );
    expect(dialog.textContent).toContain('value: "$(SERVICE_PASSWORD)"');
    expect(dialog.textContent).not.toContain("port-forward");
    expect(dialog.textContent).not.toMatch(/\{(host|port|password)\}/);
  });

  it("gives the machine its own port", () => {
    show();
    fireEvent.click(screen.getByRole("tab", { name: t("connection.machine") }));
    const { textContent } = screen.getByRole("dialog");
    expect(textContent).toContain(
      "kubectl -n kafka port-forward svc/devzone-kafka 9095:9095",
    );
    expect(textContent).toContain('KAFKA_BOOTSTRAP_SERVERS="localhost:9095"');
    expect(textContent).not.toContain("svc.cluster.local");
  });

  it("copies one value", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    show();
    const value = t("connection.host");
    fireEvent.click(
      screen.getByRole("button", { name: t("connection.copy", { value }) }),
    );
    expect(
      await screen.findByRole("button", {
        name: t("connection.copied", { value }),
      }),
    ).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(connection.host);
  });
});
