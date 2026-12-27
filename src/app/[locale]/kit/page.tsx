import { Boxes, Inbox } from "lucide-react";
import { notFound } from "next/navigation";
import {
  Alert,
  Breadcrumbs,
  Button,
  EmptyState,
  Flashbar,
  Panel,
  Skeleton,
  StatusBadge,
} from "@/components/ui";
import { translatorFor, type LocaleParams } from "@/i18n/server";
import { KitInteractive } from "./KitInteractive";

// Page de démonstration du kit : visible seulement en développement, introuvable en production.
// Pourquoi notFound en production : le kit n'est pas une page de l'application, elle ne doit pas être publiée.
export default async function KitPage({ params }: { params: LocaleParams }) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  const { t } = await translatorFor(params);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">
          {t("kit.title")}
        </h1>
        <p className="text-muted mt-1 text-sm">{t("kit.subtitle")}</p>
      </div>

      <Panel title={t("kit.buttons")}>
        <div className="flex flex-wrap items-center gap-3">
          <Button>{t("kit.primary")}</Button>
          <Button variant="secondary">{t("kit.secondary")}</Button>
          <Button variant="danger">{t("kit.danger")}</Button>
          <Button variant="ghost">{t("kit.ghost")}</Button>
          <Button size="sm">{t("kit.small")}</Button>
          <Button loading>{t("kit.loading")}</Button>
          <Button disabled>{t("kit.disabled")}</Button>
        </div>
      </Panel>

      <Panel title={t("kit.states")}>
        <div className="flex flex-wrap gap-3">
          <StatusBadge level="ok" />
          <StatusBadge level="warning" />
          <StatusBadge level="critical" />
          <StatusBadge level="info" />
          <StatusBadge level="unknown" />
        </div>
      </Panel>

      <Panel title={t("kit.alerts")}>
        <div className="flex flex-col gap-3">
          <Alert level="info">{t("kit.infoAlert")}</Alert>
          <Alert level="ok" title={t("kit.okTitle")}>
            {t("kit.okText")}
          </Alert>
          <Alert level="warning">{t("kit.warningText")}</Alert>
          <Alert level="critical" title={t("kit.criticalTitle")}>
            {t("kit.criticalText")}
          </Alert>
        </div>
      </Panel>

      <Panel title={t("kit.flashbar")}>
        <Flashbar
          items={[
            {
              id: "demo-info",
              level: "info",
              message: t("kit.flashbarText"),
            },
          ]}
        />
      </Panel>

      <Panel title={t("kit.breadcrumbs")}>
        <Breadcrumbs
          items={[
            { label: t("nav.home"), href: "/" },
            { label: t("nav.applications") },
          ]}
        />
      </Panel>

      <Panel title={t("kit.loadingPanel")}>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Panel>

      <Panel title={t("kit.empty")}>
        <EmptyState
          icon={Inbox}
          title={t("apps.none")}
          description={t("apps.noneText")}
          action={
            <Button variant="secondary">{t("supervision.refresh")}</Button>
          }
        />
      </Panel>

      <Panel title={t("kit.icon")}>
        <div className="text-muted flex items-center gap-3 text-sm">
          <Boxes aria-hidden="true" size={20} />
          {t("kit.iconText")}
        </div>
      </Panel>

      <KitInteractive />
    </div>
  );
}
