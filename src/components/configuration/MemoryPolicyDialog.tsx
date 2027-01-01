"use client";

import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { MemoryPolicy } from "@/models";
import { limitChoices } from "./service-memory";

// Props du réglage général : la gestion en place et les deux issues.
export interface MemoryPolicyDialogProps {
  policy: MemoryPolicy;
  onCancel: () => void;
  onSave: (policy: MemoryPolicy) => void;
}

// Gestion automatique de la mémoire : active ou non, et la limite au-delà de laquelle l'agent agit plus tôt.
export function MemoryPolicyDialog({
  policy,
  onCancel,
  onSave,
}: MemoryPolicyDialogProps) {
  const { t } = useI18n();
  const [automatic, setAutomatic] = useState(policy.automatic);
  const [limit, setLimit] = useState(policy.limit);
  const changed = automatic !== policy.automatic || limit !== policy.limit;
  return (
    <Modal open title={t("memory.policyTitle")} onClose={onCancel}>
      <form
        className="flex flex-col gap-6 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ automatic, limit });
        }}
      >
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={automatic}
            onChange={(event) => setAutomatic(event.target.checked)}
            className="accent-signal-strong mt-1"
          />
          <span>
            <span className="block font-semibold">{t("memory.policy")}</span>
            <span className="text-muted block">{t("memory.policyText")}</span>
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{t("memory.limit")}</span>
          <select
            value={limit}
            disabled={!automatic}
            onChange={(event) => setLimit(Number(event.target.value))}
            className="border-line bg-surface focus-visible:outline-signal h-10 rounded-md border px-3 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
          >
            {limitChoices(policy.limit).map((percent) => (
              <option key={percent} value={percent}>
                {t("memory.limitChoice", { limit: percent })}
              </option>
            ))}
          </select>
          <span className="text-muted">{t("memory.limitText")}</span>
        </label>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={!changed}>
            {t("memory.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
