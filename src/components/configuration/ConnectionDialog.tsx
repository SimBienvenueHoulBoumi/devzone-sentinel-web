"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CommandBlock } from "@/components/setup/CommandBlock";
import { useCopy } from "@/components/setup/use-copy";
import { Modal, Tabs } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { BaseModule, ServiceConnection } from "@/models";
import {
  connectionAddress,
  connectionEnv,
  deploymentEnv,
  forwardCommand,
  passwordCommand,
  shareCommand,
  type ConnectionOrigin,
} from "./service-connection";

// Props de la fenêtre : le service tel que l'agent le décrit, et son nom affiché.
export interface ConnectionDialogProps {
  module: BaseModule;
  connection: ServiceConnection;
  service: string;
  onClose: () => void;
}

// Une valeur à recopier dans la configuration d'une application, avec son bouton.
function Value({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  const { copied, failed, copy } = useCopy(value);
  const Icon = copied ? Check : Copy;
  return (
    <div className="border-line flex items-center gap-3 border-b py-2 last:border-b-0">
      <dt className="text-muted w-28 shrink-0">{label}</dt>
      <dd className="min-w-0 flex-1">
        <code className="break-all">{value}</code>
        {failed ? (
          <span role="alert" className="text-critical block">
            {t("setup.copyFailed")}
          </span>
        ) : null}
      </dd>
      <button
        type="button"
        onClick={copy}
        aria-label={t(copied ? "connection.copied" : "connection.copy", {
          value: label,
        })}
        className="text-signal-strong hover:bg-surface focus-visible:outline-signal flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2"
      >
        <Icon aria-hidden="true" size={16} />
      </button>
    </div>
  );
}

// Une étape : ce qu'elle fait, puis la commande ou le texte à copier.
function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

// Comment joindre un service depuis une application : valeurs, variables d'environnement et commandes.
// Le mot de passe n'y figure jamais : il ne sort pas du cluster, seule la commande qui le lit est donnée.
export function ConnectionDialog({
  module,
  connection,
  service,
  onClose,
}: ConnectionDialogProps) {
  const { t } = useI18n();
  const [origin, setOrigin] = useState<ConnectionOrigin>("cluster");
  const { host, port } = connectionAddress(connection, origin);
  const env = connectionEnv(connection, origin, `<${t("connection.password")}>`)
    .map(({ name, value }) => `${name}="${value}"`)
    .join("\n");
  return (
    <Modal
      open
      wide
      title={t("connection.title", { service })}
      onClose={onClose}
    >
      <div className="flex flex-col gap-5 text-sm">
        <Tabs
          label={t("connection.origin")}
          items={[
            { id: "cluster", label: t("connection.cluster") },
            { id: "machine", label: t("connection.machine") },
          ]}
          activeId={origin}
          onChange={(id) => setOrigin(id as ConnectionOrigin)}
        />
        {origin === "machine" ? (
          <Step title={t("connection.forward")}>
            <p className="text-muted">{t("connection.forwardText")}</p>
            <CommandBlock command={forwardCommand(module, connection)} />
          </Step>
        ) : null}
        <dl>
          <Value label={t("connection.host")} value={host} />
          <Value label={t("connection.port")} value={String(port)} />
          <Value label={t("connection.user")} value={connection.username} />
          {connection.database ? (
            <Value
              label={t("connection.database")}
              value={connection.database}
            />
          ) : null}
        </dl>
        <Step title={t("connection.passwordTitle")}>
          <p className="text-muted">{t("connection.passwordText")}</p>
          <CommandBlock command={passwordCommand(module, connection)} />
        </Step>
        <Step title={t("connection.env")}>
          <CommandBlock command={env} />
        </Step>
        {origin === "cluster" ? (
          <Step title={t("connection.deployment")}>
            <p className="text-muted">{t("connection.deploymentText")}</p>
            <CommandBlock
              command={shareCommand(
                module,
                connection,
                `<${t("connection.namespace")}>`,
              )}
            />
            <CommandBlock command={deploymentEnv(module, connection)} />
          </Step>
        ) : null}
      </div>
    </Modal>
  );
}
