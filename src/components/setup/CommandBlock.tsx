"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n/provider";

// Durée pendant laquelle « Copié » reste affiché avant de revenir au libellé d'origine.
export const COPIED_FEEDBACK_MS = 2_000;

// Props du bloc : commande d'installation prête à copier.
export interface CommandBlockProps {
  command: string;
}

// Commande d'installation de l'agent, dans un bloc de code, avec un bouton « Copier ».
// Pourquoi navigator.clipboard sans repli : sans presse-papiers, l'utilisateur sélectionne le texte lui-même, et on le lui dit.
export function CommandBlock({ command }: CommandBlockProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setFailed(false);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  }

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
