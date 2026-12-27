"use client";

import { Alert } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import Link from "next/link";

// Avertissement « mise à jour disponible » : il informe, la mise à jour se lance seulement depuis la configuration.
export function UpdateNotice({ href }: { href: string }) {
  const { t } = useI18n();
  return (
    <Alert level="info" title={t("updates.noticeTitle")}>
      {t("updates.noticeText")}{" "}
      <Link
        href={href}
        className="text-signal-strong focus-visible:outline-signal rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {t("updates.noticeLink")}
      </Link>
    </Alert>
  );
}
