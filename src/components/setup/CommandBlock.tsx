"use client";

import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { useCopy } from "./use-copy";

// Props du bloc : commande d'installation prête à copier.
export interface CommandBlockProps {
  command: string;
}

// Commande dans un bloc de code, avec un bouton « Copier ».
export function CommandBlock({ command }: CommandBlockProps) {
  const { t } = useI18n();
  const { copied, failed, copy } = useCopy(command);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <pre className="bg-lagoon text-paper min-w-0 flex-1 overflow-x-auto rounded-md p-3 text-sm break-all whitespace-pre-wrap">
          <code>{command}</code>
        </pre>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? (
            <Check aria-hidden="true" size={16} />
          ) : (
            <Copy aria-hidden="true" size={16} />
          )}
          {t(copied ? "setup.copied" : "setup.copy")}
        </Button>
      </div>
      {failed ? (
        <p role="alert" className="text-critical text-sm">
          {t("setup.copyFailed")}
        </p>
      ) : null}
    </div>
  );
}
