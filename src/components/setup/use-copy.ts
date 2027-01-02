"use client";

import { useEffect, useState } from "react";

// Durée pendant laquelle « Copié » reste affiché avant de revenir au libellé d'origine.
export const COPIED_FEEDBACK_MS = 2_000;

// Copie un texte et dit ce qu'il en est advenu.
// Pourquoi navigator.clipboard sans repli : sans presse-papiers, l'utilisateur sélectionne le texte lui-même, et on le lui dit.
export function useCopy(text: string) {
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
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  }

  return { copied, failed, copy };
}
