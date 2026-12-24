"use client";

import { useId, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import {
  CLUSTER_ENVIRONMENTS,
  DEFAULT_CREDENTIAL_FILES,
  ownerPrefix,
  parseNamespaces,
  validateRegistration,
  type RepoAccess,
  type ClusterEnvironment,
  type ClusterRegistrationRequest,
  type RegistrationErrors,
} from "@/models";

// Nom proposé par défaut : c'est celui de la plateforme, à valider ou corriger.
export const DEFAULT_CLUSTER_NAME = "devzone";

// Props du formulaire : état d'envoi, erreur de création, et demande validée.
export interface RegistrationFormProps {
  submitting: boolean;
  error: MessageKey | null;
  onSubmit: (request: ClusterRegistrationRequest) => void;
}

// Formulaire « Connecter votre cluster » : nom (prérempli), environnement et dépôt de configuration d'Argo CD,
// puis génération de la commande.
// Pourquoi la validation avant l'envoi : une erreur de saisie s'affiche sur le champ, sans aller-retour réseau.
export function RegistrationForm({
  submitting,
  error,
  onSubmit,
}: RegistrationFormProps) {
  const { t } = useI18n();
  const nameId = useId();
  const nameErrorId = useId();
  const environmentId = useId();
  const repoId = useId();
  const repoTextId = useId();
  const [name, setName] = useState(DEFAULT_CLUSTER_NAME);
  const [environment, setEnvironment] = useState<ClusterEnvironment>("dev");
  const [repoUrl, setRepoUrl] = useState("");
  const [repoBranch, setRepoBranch] = useState("");
  const [repoPath, setRepoPath] = useState("");
  const [repoNamespaces, setRepoNamespaces] = useState("");
  const [repoAccess, setRepoAccess] = useState<RepoAccess | "">("");
  const [credentialFile, setCredentialFile] = useState("");
  const [shareCredentials, setShareCredentials] = useState(false);
  const prefix = ownerPrefix(repoUrl);
  const accessId = useId();
  const [errors, setErrors] = useState<RegistrationErrors>({});

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const namespaces = parseNamespaces(repoNamespaces);
    const request: ClusterRegistrationRequest = {
      name: name.trim(),
      environment,
      configRepo: {
        url: repoUrl,
        branch: repoBranch,
        path: repoPath,
        ...(namespaces.length > 0 ? { appNamespaces: namespaces } : {}),
        ...(repoAccess
          ? {
              access: repoAccess,
              credentialFile,
              ...(shareCredentials && prefix ? { credsPrefix: prefix } : {}),
            }
          : {}),
      },
    };
    const found = validateRegistration(request);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit(request);
    }
  }

  const inputClass =
    "border-line bg-paper text-graphite focus-visible:outline-signal h-10 w-full rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={t("setup.form")}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="font-medium">
          {t("setup.name")}
        </label>
        <input
          id={nameId}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? nameErrorId : undefined}
          autoComplete="off"
          className={`${inputClass} ${errors.name ? "border-critical" : ""}`}
        />
        {errors.name ? (
          <p id={nameErrorId} className="text-critical text-sm">
            {t(errors.name)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={environmentId} className="font-medium">
          {t("setup.environment")}
        </label>
        <select
          id={environmentId}
          value={environment}
          onChange={(event) =>
            setEnvironment(event.target.value as ClusterEnvironment)
          }
          className={inputClass}
        >
          {CLUSTER_ENVIRONMENTS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>

      <fieldset
        aria-describedby={repoTextId}
        className="border-line flex flex-col gap-4 rounded-md border p-4"
      >
        <legend className="px-1 font-medium">{t("setup.repo")}</legend>
        <p id={repoTextId} className="text-muted text-sm">
          {t("setup.repoText")}
        </p>
        <TextField
          id={`${repoId}-url`}
          label={t("setup.repoUrl")}
          value={repoUrl}
          onChange={setRepoUrl}
          placeholder={t("setup.repoUrlPlaceholder")}
          error={errors.repoUrl ? t(errors.repoUrl) : undefined}
          className={inputClass}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id={`${repoId}-branch`}
            label={t("setup.repoBranch")}
            value={repoBranch}
            onChange={setRepoBranch}
            placeholder={t("setup.repoBranchPlaceholder")}
            error={errors.repoBranch ? t(errors.repoBranch) : undefined}
            className={inputClass}
          />
          <TextField
            id={`${repoId}-path`}
            label={t("setup.repoPath")}
            value={repoPath}
            onChange={setRepoPath}
            placeholder={t("setup.repoPathPlaceholder")}
            error={errors.repoPath ? t(errors.repoPath) : undefined}
            className={inputClass}
          />
        </div>
        <TextField
          id={`${repoId}-namespaces`}
          label={t("setup.repoNamespaces")}
          value={repoNamespaces}
          onChange={setRepoNamespaces}
          placeholder={t("setup.repoNamespacesPlaceholder")}
          hint={t("setup.repoNamespacesHint")}
          error={errors.repoNamespaces ? t(errors.repoNamespaces) : undefined}
          className={inputClass}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={accessId} className="font-medium">
              {t("setup.repoAccess")}
            </label>
            <select
              id={accessId}
              value={repoAccess}
              onChange={(event) => {
                const next = event.target.value as RepoAccess | "";
                setRepoAccess(next);
                // Un fichier par défaut à chaque accès, modifiable ensuite.
                setCredentialFile(next ? DEFAULT_CREDENTIAL_FILES[next] : "");
              }}
              className={inputClass}
            >
              <option value="">{t("setup.repoAccessPublic")}</option>
              <option value="token">{t("setup.repoAccessToken")}</option>
              <option value="ssh">{t("setup.repoAccessSsh")}</option>
            </select>
          </div>
          {repoAccess ? (
            <TextField
              id={`${repoId}-credential`}
              label={t("setup.repoCredentialFile")}
              value={credentialFile}
              onChange={setCredentialFile}
              placeholder={DEFAULT_CREDENTIAL_FILES[repoAccess]}
              error={
                errors.repoCredentialFile
                  ? t(errors.repoCredentialFile)
                  : undefined
              }
              className={inputClass}
            />
          ) : null}
        </div>
        {repoAccess && prefix ? (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={shareCredentials}
              onChange={(event) => setShareCredentials(event.target.checked)}
              className="mt-1"
            />
            <span>{t("setup.repoShareCredentials", { prefix })}</span>
          </label>
        ) : null}
        {repoAccess ? (
          <p className="text-muted text-sm">{t("setup.repoPrivate")}</p>
        ) : null}
      </fieldset>

      {error ? (
        <p role="alert" className="text-critical text-sm">
          {t(error)}
        </p>
      ) : null}

      <div>
        <Button type="submit" loading={submitting}>
          {t("setup.generate")}
        </Button>
      </div>
    </form>
  );
}

// Champ texte du dépôt : libellé, valeur et message d'erreur reliés pour les lecteurs d'écran.
function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  hint?: string;
  error: string | undefined;
  className: string;
}) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        spellCheck={false}
        className={`${className} ${error ? "border-critical" : ""}`}
      />
      {hint ? (
        <p id={hintId} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-critical text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
