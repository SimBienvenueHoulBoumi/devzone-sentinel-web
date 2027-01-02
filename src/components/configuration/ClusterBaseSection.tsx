"use client";

import { useId, useState, type SubmitEvent } from "react";
import { Loading } from "@/components/common";
import { CommandBlock } from "@/components/setup";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  StatusBadge,
} from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type {
  BaseModule,
  BootstrapOptions,
  RemovalRefusal,
  Cluster,
  ClusterBase,
  ClusterBootstrapState,
  ClusterProfile,
  StandbyRefusal,
} from "@/models";
import { adminSecretCommand } from "@/models";
import {
  ALLOW_BOOTSTRAP_COMMAND,
  DOMAIN_EXAMPLE,
  ISSUER_MODULE,
  baseBudget,
  baseStage,
  canSelect,
  formatMemory,
  isValidDomain,
  moduleProgress,
  needsDomain,
  needsIssuer,
  sharingModules,
  withDependencies,
  withoutDependents,
  MODULE_PROGRESS_VIEW,
} from "./base-plan";

// Modules proposés par défaut sur un cluster neuf : l'entrée HTTP et les certificats, socle de tout le reste.
const DEFAULT_MODULES = ["traefik", "cert-manager"];

// Refus de l'agent, expliqués à l'utilisateur.
const REFUSALS: Record<RemovalRefusal | "domain_locked", MessageKey> = {
  domain_locked: "base.refusals.domain_locked",
  not_allowed: "base.refusals.not_allowed",
  invalid_modules: "base.refusals.invalid_modules",
  busy: "base.refusals.busy",
  not_erasable: "base.removeErrors.notErasable",
};
const STANDBY_REFUSALS: Record<StandbyRefusal, MessageKey> = {
  ...REFUSALS,
  not_installed: "base.standbyRefusals.not_installed",
  failed: "base.standbyRefusals.failed",
};

// View props supplied by the configuration container.
export interface ClusterBaseViewProps {
  bootstrap: ClusterBootstrapState;
  launching: boolean;
  waiting: boolean;
  launchError: MessageKey | null;
  onLaunch: (modules: string[], options?: BootstrapOptions) => void;
  // Module removal (#111); without onRemove the modules cannot be removed from here.
  removing?: string | null;
  removeError?: MessageKey | null;
  onRemove?: (module: string) => void;
  // Standby: without onSetAsleep, no module can be put to sleep from here.
  switching?: string | null;
  standbyError?: MessageKey | null;
  onSetAsleep?: (module: string, asleep: boolean) => void;
}

// Props of the base section: view state plus the selected cluster (status, profile, base).
export interface ClusterBaseSectionProps extends ClusterBaseViewProps {
  cluster: Cluster;
}

// What the agent detected on the cluster: distribution, resources, storage, ingress and tools already there.
function ProfileFacts({ profile }: { profile: ClusterProfile }) {
  const { t, tag } = useI18n();
  const cores = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(
    profile.allocatable.cpuMillicores / 1000,
  );
  const defaultStorage = profile.storageClasses.find((s) => s.default);
  const tools = [
    profile.tools.argocd ? "Argo CD" : null,
    profile.tools.certManager ? "cert-manager" : null,
    profile.tools.traefik ? "Traefik" : null,
  ].filter((tool): tool is string => tool !== null);
  return (
    <dl
      aria-label={t("base.detected")}
      className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm"
    >
      <dt className="text-muted">{t("base.distribution")}</dt>
      <dd>{profile.distribution || t("base.unknownDistribution")}</dd>
      <dt className="text-muted">{t("base.architectures")}</dt>
      <dd>{profile.architectures.join(", ") || t("base.none")}</dd>
      <dt className="text-muted">{t("base.allocatable")}</dt>
      <dd>
        {t("base.allocatableValue", {
          cores,
          memory: formatMemory(profile.allocatable.memoryBytes, tag, t),
        })}
      </dd>
      <dt className="text-muted">{t("base.storage")}</dt>
      <dd>{defaultStorage?.name ?? t("base.noDefaultStorage")}</dd>
      <dt className="text-muted">{t("base.ingress")}</dt>
      <dd>
        {profile.ingressClasses.map((c) => c.name).join(", ") || t("base.none")}
      </dd>
      <dt className="text-muted">{t("base.tools")}</dt>
      <dd>{tools.join(", ") || t("base.none")}</dd>
    </dl>
  );
}

// Props of the module list: live state, and removal when it is possible.
interface ModuleProgressListProps {
  base: ClusterBase;
  removing: string | null;
  // Absent when removal is impossible (agent offline, no consent, install running).
  onAskRemove?: (module: string) => void;
  switching: string | null;
  // Absent in the same cases as onAskRemove.
  onAskStandby?: (module: string, asleep: boolean) => void;
}

// Live state of each module deployed by Argo CD, with its removal action.
function ModuleProgressList({
  base,
  removing,
  onAskRemove,
  switching,
  onAskStandby,
}: ModuleProgressListProps) {
  const { t } = useI18n();
  const busy = removing !== null || switching !== null;
  if (base.modules.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label={t("base.modulesProgress")}
      className="divide-line flex flex-col divide-y text-sm"
    >
      {base.modules.map((entry) => {
        const progress = moduleProgress(entry);
        const view = MODULE_PROGRESS_VIEW[progress];
        // Pourquoi seulement en échec ou en cours : un module sain ou en attente n'a pas de cause à montrer.
        const cause =
          entry.message && (progress === "degraded" || progress === "syncing")
            ? entry.message
            : null;
        return (
          <li
            key={entry.name}
            className="flex items-center justify-between gap-3 py-2"
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{entry.name}</span>
              {cause ? (
                <span className="text-muted text-xs break-words">
                  {t("base.cause", { cause })}
                </span>
              ) : null}
            </span>
            <span className="flex items-center gap-3">
              <StatusBadge level={view.level} label={t(view.key)} />
              {onAskStandby && entry.canSleep ? (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={t(
                    entry.asleep ? "base.wakeLabel" : "base.sleepLabel",
                    { module: entry.name },
                  )}
                  loading={switching === entry.name}
                  disabled={busy}
                  onClick={() => onAskStandby(entry.name, !entry.asleep)}
                >
                  {t(entry.asleep ? "base.wake" : "base.sleep")}
                </Button>
              ) : null}
              {onAskRemove ? (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={t("base.removeLabel", { module: entry.name })}
                  loading={removing === entry.name}
                  disabled={busy}
                  onClick={() => onAskRemove(entry.name)}
                >
                  {t("base.remove")}
                </Button>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Props of the module picker.
interface ModulePickerProps {
  catalog: BaseModule[];
  argocdMemoryBytes: number;
  profile: ClusterProfile;
  // Modules qui dorment à tour de rôle.
  sharing: ReadonlySet<string>;
  initial: string[];
  initialOptions: BootstrapOptions;
  // Domaine en place : montré, jamais modifiable.
  lockedDomain?: string;
  actionKey: MessageKey;
  busy: boolean;
  onLaunch: (modules: string[], options: BootstrapOptions) => void;
}

// Module choice with the memory budget: a module that no longer fits cannot be checked.
function ModulePicker({
  catalog,
  argocdMemoryBytes,
  profile,
  sharing,
  initial,
  initialOptions,
  lockedDomain,
  actionKey,
  busy,
  onLaunch,
}: ModulePickerProps) {
  const { t, tag, locale } = useI18n();
  const baseId = useId();
  const [typed, setDomain] = useState(initialOptions.domain ?? "");
  const domain = lockedDomain ?? typed;
  const [selfSigned, setSelfSigned] = useState(
    initialOptions.issuer === "selfsigned",
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => {
    const start = new Set<string>();
    for (const name of initial) {
      const entry = catalog.find((item) => item.name === name);
      if (
        entry &&
        canSelect(entry, catalog, argocdMemoryBytes, start, profile, sharing)
      ) {
        start.add(name);
      }
    }
    return start;
  });
  // Un module retiré de l'offre reste listé là où il est déjà en place, pour que la demande ne l'oublie pas.
  const offered = catalog.filter(
    ({ name, service, offered }) =>
      !service || offered || initial.includes(name),
  );
  const budget = baseBudget(
    catalog,
    argocdMemoryBytes,
    selected,
    profile,
    sharing,
  );
  const domainNeeded = needsDomain(catalog, selected);
  const cleanDomain = domain.trim();
  const domainValid = cleanDomain === "" || isValidDomain(cleanDomain);
  const domainReady = domainNeeded ? isValidDomain(cleanDomain) : domainValid;
  const issuerAvailable = selected.has(ISSUER_MODULE);
  // Un module qui exige l'émetteur le coche et le verrouille : la demande serait refusée sans lui.
  const issuerRequired = needsIssuer(catalog, selected);
  const issuerChosen = issuerRequired || (selfSigned && issuerAvailable);

  // Cocher un module coche ses dépendances ; décocher une dépendance décoche les modules qui en ont besoin.
  function toggle(name: string, checked: boolean) {
    setSelected((previous) =>
      checked
        ? withDependencies(name, catalog, previous)
        : withoutDependents(name, catalog, previous),
    );
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const options: BootstrapOptions = {};
    if (domainNeeded && cleanDomain) {
      options.domain = cleanDomain;
    }
    if (issuerChosen) {
      options.issuer = "selfsigned";
    }
    onLaunch(
      catalog.filter((m) => selected.has(m.name)).map((item) => item.name),
      options,
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">
          {t("base.chooseModules")}
        </legend>
        <p className="text-muted text-sm">
          {t("base.argocdIncluded", {
            memory: formatMemory(argocdMemoryBytes, tag, t),
          })}
        </p>
        {offered.map((entry) => {
          const id = `${baseId}-${entry.name}`;
          const fits = canSelect(
            entry,
            catalog,
            argocdMemoryBytes,
            selected,
            profile,
            sharing,
          );
          const description = entry.about?.[locale];
          return (
            <div key={entry.name} className="flex items-start gap-2 text-sm">
              <input
                id={id}
                type="checkbox"
                className="mt-1"
                checked={selected.has(entry.name)}
                disabled={busy || !fits}
                onChange={(e) => toggle(entry.name, e.target.checked)}
              />
              <label htmlFor={id} className="flex flex-col">
                <span className="font-medium">
                  {entry.name}{" "}
                  <span className="text-muted font-normal">
                    {formatMemory(entry.memoryBytes, tag, t)}
                  </span>
                </span>
                {description ? (
                  <span className="text-muted">{description}</span>
                ) : null}
                {entry.requires?.length ? (
                  <span className="text-muted">
                    {t("base.requires", { modules: entry.requires.join(", ") })}
                  </span>
                ) : null}
                {!fits ? (
                  <span className="text-critical">{t("base.doesNotFit")}</span>
                ) : null}
              </label>
            </div>
          );
        })}
      </fieldset>
      {domainNeeded ? (
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor={`${baseId}-domain`} className="font-semibold">
            {t("base.domain")}
          </label>
          <input
            id={`${baseId}-domain`}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            required
            className="border-line rounded-md border px-2 py-1"
            value={domain}
            readOnly={lockedDomain !== undefined}
            disabled={busy}
            aria-invalid={!domainValid}
            aria-describedby={`${baseId}-domain-hint`}
            onChange={(e) => setDomain(e.target.value)}
          />
          <span id={`${baseId}-domain-hint`} className="text-muted">
            {lockedDomain
              ? t("base.domainLocked")
              : domainValid
                ? t("base.domainHint", {
                    example: cleanDomain || DOMAIN_EXAMPLE,
                  })
                : null}
          </span>
          {!domainValid ? (
            <span className="text-critical">{t("base.domainInvalid")}</span>
          ) : null}
        </div>
      ) : null}
      <div className="flex items-start gap-2 text-sm">
        <input
          id={`${baseId}-selfsigned`}
          type="checkbox"
          className="mt-1"
          checked={issuerChosen}
          disabled={busy || !issuerAvailable || issuerRequired}
          aria-describedby={`${baseId}-selfsigned-hint`}
          onChange={(e) => setSelfSigned(e.target.checked)}
        />
        <span className="flex flex-col">
          <label htmlFor={`${baseId}-selfsigned`} className="font-medium">
            {t("base.selfSigned")}
          </label>
          <span id={`${baseId}-selfsigned-hint`} className="text-muted">
            {t(
              issuerRequired
                ? "base.selfSignedRequired"
                : "base.selfSignedHint",
            )}
          </span>
        </span>
      </div>
      <p className={`text-sm ${budget.fits ? "text-muted" : "text-critical"}`}>
        {t("base.budget", {
          needed: formatMemory(budget.neededBytes, tag, t),
          available: formatMemory(budget.availableBytes, tag, t),
        })}
      </p>
      <div>
        <Button
          type="submit"
          size="sm"
          loading={busy}
          disabled={busy || selected.size === 0 || !budget.fits || !domainReady}
        >
          {t(actionKey)}
        </Button>
      </div>
    </form>
  );
}

// Base block of the cluster detail drawer: detection, opt-in, module choice and live deployment.
export function ClusterBaseSection({
  cluster,
  bootstrap,
  launching,
  waiting,
  launchError,
  onLaunch,
  removing = null,
  removeError = null,
  onRemove,
  switching = null,
  standbyError = null,
  onSetAsleep,
}: ClusterBaseSectionProps) {
  const { t } = useI18n();
  const titleId = useId();
  // Module awaiting the user's confirmation before its removal is sent.
  const [confirming, setConfirming] = useState<string | null>(null);
  // Module awaiting the confirmation of its sleep.
  const [sleeping, setSleeping] = useState<string | null>(null);
  const connected = cluster.status === "connected";
  const profile = cluster.profile ?? null;
  const base = cluster.base ?? null;
  const stage = baseStage(base);
  const request =
    bootstrap.status === "ready" ? bootstrap.bootstrap.request : null;
  const refusal =
    request?.answered && !request.accepted && request.error
      ? REFUSALS[request.error]
      : null;
  const removal =
    bootstrap.status === "ready" ? (bootstrap.bootstrap.removal ?? null) : null;
  const removalRefusal =
    removal?.answered && !removal.accepted && removal.error
      ? REFUSALS[removal.error]
      : null;
  const standby =
    bootstrap.status === "ready" ? (bootstrap.bootstrap.standby ?? null) : null;
  const standbyRefusal =
    standby?.answered && !standby.accepted && standby.error
      ? STANDBY_REFUSALS[standby.error]
      : null;
  const canAct =
    connected &&
    base?.allowed === true &&
    stage !== "running" &&
    !launching &&
    !waiting;
  const installed = base?.modules.map((item) => item.name) ?? [];
  const initial =
    installed.length > 0
      ? installed
      : request?.modules.length
        ? request.modules
        : DEFAULT_MODULES;
  const initialOptions: BootstrapOptions = {
    domain: request?.domain,
    issuer: request?.issuer,
  };
  const adminCommands = (base?.catalog ?? [])
    .filter((entry) => installed.includes(entry.name))
    .map(adminSecretCommand)
    .filter((command) => command !== null);
  const actionKey: MessageKey =
    stage === "failed"
      ? "base.retry"
      : stage === "done"
        ? "base.update"
        : "base.prepare";

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className="text-base font-semibold">
        {t("base.title")}
      </h3>

      {!connected ? (
        <Alert level="warning" title={t("base.notConnected")}>
          {t("base.notConnectedText")}
        </Alert>
      ) : null}

      {profile ? (
        <ProfileFacts profile={profile} />
      ) : (
        <EmptyState
          title={t("base.noProfile")}
          description={t("base.noProfileText")}
        />
      )}

      {stage === "notAllowed" ? (
        <Alert level="info" title={t("base.optInTitle")}>
          <span className="flex flex-col gap-2">
            <span>{t("base.optInText")}</span>
            <CommandBlock command={ALLOW_BOOTSTRAP_COMMAND} />
          </span>
        </Alert>
      ) : null}

      {stage === "running" ? (
        <p role="status" className="text-sm">
          {t(base?.phase === "applying" ? "base.applying" : "base.installing")}
        </p>
      ) : null}
      {stage === "done" ? (
        <Alert level="ok" title={t("base.done")}>
          {t("base.doneText")}
        </Alert>
      ) : null}
      {stage === "failed" ? (
        <Alert level="critical" title={t("base.failed")}>
          {base?.error || t("base.failedText")}
        </Alert>
      ) : null}
      {request?.domain && stage !== "notAllowed" ? (
        <p className="text-muted text-sm">
          {t("base.requestDomain", { domain: request.domain })}
        </p>
      ) : null}
      {adminCommands.length > 0 ? (
        <Alert level="info" title={t("base.adminSecretsTitle")}>
          <span className="flex flex-col gap-2">
            <span>{t("base.adminSecretsText")}</span>
            {adminCommands.map((command) => (
              <CommandBlock key={command} command={command} />
            ))}
          </span>
        </Alert>
      ) : null}
      {base ? (
        <ModuleProgressList
          base={base}
          removing={removing}
          onAskRemove={canAct && onRemove ? setConfirming : undefined}
          switching={switching}
          onAskStandby={
            canAct && onSetAsleep
              ? (module, asleep) =>
                  asleep ? setSleeping(module) : onSetAsleep(module, false)
              : undefined
          }
        />
      ) : null}
      {removing ? (
        <p role="status" className="text-muted text-sm">
          {t("base.removing", { module: removing })}
        </p>
      ) : null}
      {removeError ? (
        <Alert level="warning" title={t("base.notRemoved")}>
          {t(removeError)}
        </Alert>
      ) : null}
      {removalRefusal && !removing ? (
        <Alert level="warning" title={t("base.removalRefused")}>
          {t(removalRefusal)}
        </Alert>
      ) : null}
      <ConfirmDialog
        open={confirming !== null}
        tone="danger"
        title={t("base.removeConfirmTitle", { module: confirming ?? "" })}
        description={t("base.removeConfirmText", { module: confirming ?? "" })}
        confirmLabel={t("base.remove")}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            onRemove?.(confirming);
          }
          setConfirming(null);
        }}
      />

      {switching ? (
        <p role="status" className="text-muted text-sm">
          {t("base.switching", { module: switching })}
        </p>
      ) : null}
      {standbyError ? (
        <Alert level="warning" title={t("base.notSwitched")}>
          {t(standbyError)}
        </Alert>
      ) : null}
      {standbyRefusal && !switching ? (
        <Alert level="warning" title={t("base.standbyRefused")}>
          {t(standbyRefusal)}
        </Alert>
      ) : null}
      <ConfirmDialog
        open={sleeping !== null}
        title={t("base.sleepConfirmTitle", { module: sleeping ?? "" })}
        description={t("base.sleepConfirmText", { module: sleeping ?? "" })}
        confirmLabel={t("base.sleep")}
        onCancel={() => setSleeping(null)}
        onConfirm={() => {
          if (sleeping !== null) {
            onSetAsleep?.(sleeping, true);
          }
          setSleeping(null);
        }}
      />

      {waiting ? (
        <p role="status" className="text-muted text-sm">
          {t("base.waiting")}
        </p>
      ) : null}
      {launchError ? (
        <Alert level="warning" title={t("base.notLaunched")}>
          {t(launchError)}
        </Alert>
      ) : null}
      {refusal && !waiting ? (
        <Alert level="warning" title={t("base.refused")}>
          {t(refusal)}
        </Alert>
      ) : null}

      {connected && profile && stage !== "notAllowed" && stage !== "running" ? (
        bootstrap.status === "idle" || bootstrap.status === "loading" ? (
          <Loading label={t("base.loading")} />
        ) : bootstrap.status === "error" ? (
          <Alert level="warning" title={t("base.unavailable")}>
            {t(bootstrap.message)}
          </Alert>
        ) : (
          <ModulePicker
            key={cluster.id}
            catalog={bootstrap.bootstrap.catalog}
            argocdMemoryBytes={bootstrap.bootstrap.argocdMemoryBytes}
            profile={profile}
            sharing={sharingModules(bootstrap.bootstrap.catalog, base)}
            initial={initial}
            initialOptions={initialOptions}
            lockedDomain={base?.domain}
            actionKey={actionKey}
            busy={launching || waiting}
            onLaunch={onLaunch}
          />
        )
      ) : null}
    </section>
  );
}
