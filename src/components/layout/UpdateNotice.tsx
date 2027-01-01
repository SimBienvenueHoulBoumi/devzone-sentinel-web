"use client";

import { Alert, TEXT_LINK_CLASS } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import Link from "next/link";

// Avertissement « mise à jour disponible » : il informe, la mise à jour se lance seulement depuis la configuration.
export function UpdateNotice({ href }: { href: string }) {
  const { t } = useI18n();
  return (
    <Alert level="info" title={t("updates.noticeTitle")}>
      {t("updates.noticeText")}{" "}
      <Link href={href} className={TEXT_LINK_CLASS}>
        {t("updates.noticeLink")}
      </Link>
    </Alert>
  );
}
