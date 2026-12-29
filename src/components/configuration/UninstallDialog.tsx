"use client";

import { useId, useState } from "react";
import { Button, Modal } from "@/components/ui";
import { useI18n } from "@/i18n/provider";

// Props de la question : le service, et si l'agent sait effacer ses données.
export interface UninstallDialogProps {
  service: string;
  erasable: boolean;
  onCancel: () => void;
  onConfirm: (eraseData: boolean) => void;
}

// Question posée avant de désinstaller : garder les données, choix de départ, ou les effacer.
// Pourquoi taper le nom : l'effacement est définitif, un clic de trop ne doit pas suffire.
export function UninstallDialog({
  service,
  erasable,
  onCancel,
  onConfirm,
}: UninstallDialogProps) {
  const { t } = useI18n();
  const [erase, setErase] = useState(false);
  const [typed, setTyped] = useState("");
  const id = useId();
  const confirmed = !erase || typed.trim() === service;
  const options = [
    { value: false, labelKey: "uninstall.keep", textKey: "uninstall.keepText" },
    {
      value: true,
      labelKey: "uninstall.erase",
      textKey: "uninstall.eraseText",
    },
  ] as const;
  return (
    <Modal open title={t("uninstall.title", { service })} onClose={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (confirmed) {
            onConfirm(erase);
          }
        }}
      >
        <fieldset className="flex flex-col gap-3">
          <legend className="text-graphite mb-3 text-base">
            {t("uninstall.question")}
          </legend>
          {options.map(({ value, labelKey, textKey }) => {
            const disabled = value && !erasable;
            return (
              <label
                key={labelKey}
                className={`flex items-start gap-3 border p-3 text-sm ${
                  erase === value ? "border-signal-strong" : "border-line"
                } ${disabled ? "text-muted" : "cursor-pointer"}`}
              >
                <input
                  type="radio"
                  name={id}
                  checked={erase === value}
                  disabled={disabled}
                  onChange={() => setErase(value)}
                  className="accent-signal-strong mt-1"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{t(labelKey)}</span>
                  <span className="text-muted block">
                    {t(disabled ? "uninstall.eraseUnavailable" : textKey)}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        {erase ? (
          <label className="mt-4 flex flex-col gap-1 text-sm">
            {t("uninstall.typeName", { service })}
            <input
              type="text"
              value={typed}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTyped(event.target.value)}
              className="border-line bg-paper focus-visible:outline-signal h-9 border px-3 focus-visible:outline-2"
            />
          </label>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="danger" disabled={!confirmed}>
            {t(erase ? "uninstall.confirmErase" : "uninstall.action")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
