"use client";

import Link from "next/link";
import { PANEL_LINK_CLASS } from "@/components/supervision/link-class";
import { useI18n } from "@/i18n/provider";

// Page introuvable, dans la langue de la page.
// Pourquoi un composant client : une page introuvable ne reçoit pas les paramètres de route, la langue vient du fournisseur.
export default function NotFound() {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-semibold">
        {t("notFound.title")}
      </h1>
      <p>{t("notFound.text")}</p>
      <p>
        <Link href="/" className={PANEL_LINK_CLASS}>
          {t("notFound.home")}
        </Link>
      </p>
    </section>
  );
}
