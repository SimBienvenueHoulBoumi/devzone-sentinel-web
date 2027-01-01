"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/provider";
import { Button } from "./Button";
import { Modal } from "./Modal";

// Props de la confirmation : le libellé du bouton reprend l'action (« Redémarrer »), pas un générique « OK ».
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  // Danger pour une action destructive ; primaire sinon.
  tone?: "primary" | "danger";
  loading?: boolean;
  // Choix à faire avant de confirmer.
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

// Modale de confirmation pour les actions sensibles ; l'annulation est le choix sûr, donc la fermeture équivaut à annuler.
// Pourquoi remplacer confirm() du navigateur : la boîte native ne se stylise pas et ne s'annonce pas comme la console.
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "primary",
  loading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="text-graphite text-base">{description}</p>
      {children}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel ?? t("common.cancel")}
        </Button>
        <Button
          variant={tone === "danger" ? "danger" : "primary"}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
