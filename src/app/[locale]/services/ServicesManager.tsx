"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loading } from "@/components/common";
import {
  anyBaseRunning,
  baseStage,
  ClusterMemoryBar,
  ConnectionDialog,
  currentOptions,
  formatElapsed,
  formatMemory,
  installRequest,
  isStarting,
  MemoryPolicyDialog,
  MODULE_PROGRESS_VIEW,
  moduleProgress,
  serviceOffers,
  ServiceSettingsDialog,
  UninstallDialog,
  unusedServices,
  type ServiceOffer,
} from "@/components/configuration";
import { ServiceRow } from "@/components/portal";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  PagedList,
  Panel,
  StatusBadge,
  PANEL_LINK_CLASS,
} from "@/components/ui";
import {
  MEMORY_POLICY,
  useChosenClusterId,
  renewAccess,
  rememberService,
  useClusterBootstrap,
  usePolling,
} from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import {
  moduleTitle,
  type BaseModule,
  type BaseModuleStatus,
  type Cluster,
  type ClusterBase,
  type Link as ServiceLink,
  type ModuleUpdate,
  type RemovalRefusal,
  type StandbyRefusal,
  type UpdateStep,
  type VersionRefusal,
  type VersionTarget,
} from "@/models";
import { chosenCluster } from "@/services/chosen-cluster";
import { getClusters } from "@/services/clusters.service";
import { installedServices } from "./installed-services";

// Même cadence que la Configuration : lente au repos, rapide pendant une installation ou un retrait.
const REFRESH_INTERVAL_MS = 10_000;
const RUNNING_REFRESH_INTERVAL_MS = 3_000;
// Attente, après l'accord de l'agent, de l'état qui montre la demande : deux messages de vie d'un agent plus ancien.
const SHOWN_WITHIN_MS = 30_000;

const REFUSALS: Record<RemovalRefusal | "domain_locked", MessageKey> = {
  domain_locked: "base.refusals.domain_locked",
  not_allowed: "base.refusals.not_allowed",
  invalid_modules: "base.refusals.invalid_modules",
  busy: "base.refusals.busy",
  not_erasable: "base.removeErrors.notErasable",
};

const VERSION_REFUSALS: Record<VersionRefusal, MessageKey> = {
  not_allowed: "base.refusals.not_allowed",
  invalid_modules: "base.refusals.invalid_modules",
  busy: "base.refusals.busy",
  not_installed: "base.standbyRefusals.not_installed",
  asleep: "serviceUpdate.errors.asleep",
  no_version: "serviceUpdate.errors.noVersion",
  failed: "serviceUpdate.errors.failed",
};

const MEMORY_REFUSALS: Record<StandbyRefusal, MessageKey> = {
  not_allowed: "base.refusals.not_allowed",
  invalid_modules: "base.refusals.invalid_modules",
  busy: "base.refusals.busy",
  not_installed: "base.standbyRefusals.not_installed",
  failed: "memory.errors.failed",
};

const UPDATE_STEPS: Record<Exclude<UpdateStep, "failed">, MessageKey> = {
  stopping: "serviceUpdate.steps.stopping",
  copying: "serviceUpdate.steps.copying",
  applying: "serviceUpdate.steps.applying",
  starting: "serviceUpdate.steps.starting",
};

// Texte de l'étape en cours ; au retour, la copie est remise au lieu d'être faite.
function updateStep({ step, back }: ModuleUpdate): MessageKey {
  if (step === "failed") {
    return "base.progress.degraded";
  }
  return back && step === "copying"
    ? "serviceUpdate.steps.restoring"
    : UPDATE_STEPS[step];
}

// Une ligne par service, les mêmes colonnes dans les deux listes.
const LIST = "flex flex-col gap-2";
const PAGE_SIZE = 5;

// Liste vide stable : un tableau neuf à chaque rendu relancerait les effets.
const NO_LINKS: ServiceLink[] = [];

// Lecture des clusters, stable d'un rendu à l'autre : la relève périodique repart sinon à zéro.
function loadClusters() {
  return getClusters();
}

// Ce qui empêche d'installer d'ici, dit à l'utilisateur ; null si le cluster est prêt.
function obstacle(cluster: Cluster | null): MessageKey | null {
  if (cluster?.status !== "connected") {
    return "offers.offline";
  }
  return cluster.base?.allowed && cluster.profile ? null : "offers.consent";
}

// Actions d'une ligne de service, une par bouton.
type ServiceAction = "install" | "wake" | "update" | "back" | "manage";

// Services vus par l'administrateur : ceux qui sont installés, puis ceux qu'il peut ajouter, sur la même grille.
// Pourquoi une clé : changer de cluster repart de zéro, sans demande en cours ni fenêtre ouverte sur l'ancien.
export function ServicesManager(props: {
  links: ServiceLink[];
  query: string;
}) {
  const chosenId = useChosenClusterId();
  return <ClusterServices key={chosenId} chosenId={chosenId} {...props} />;
}

function ClusterServices({
  links: portalLinks,
  query,
  chosenId,
}: {
  links: ServiceLink[];
  query: string;
  chosenId: string;
}) {
  const { t, tag, locale } = useI18n();
  const router = useRouter();
  const [fast, setFast] = useState(false);
  const [offer, setOffer] = useState<ServiceOffer | null>(null);
  const [leaving, setLeaving] = useState<BaseModuleStatus | null>(null);
  // Changement de version proposé, en attente d'accord.
  const [change, setChange] = useState<{
    module: BaseModuleStatus;
    to: VersionTarget;
  } | null>(null);
  // Service dont les réglages de mémoire sont ouverts.
  const [tuning, setTuning] = useState<BaseModuleStatus | null>(null);
  // Service dont les accès pour une application sont affichés.
  const [joining, setJoining] = useState<string | null>(null);
  // Réglage de la gestion automatique de la mémoire, ouvert ou non.
  const [governing, setGoverning] = useState(false);
  // Dernier bouton utilisé, celui qui montre l'attente.
  const [asked, setAsked] = useState<{
    module: string;
    action: ServiceAction;
  } | null>(null);
  // Dernier service demandé : il arrive en fin de liste, sa page est montrée dès qu'il y est.
  const [requested, setRequested] = useState("");
  const clusters = usePolling(loadClusters, {
    intervalMs: fast ? RUNNING_REFRESH_INTERVAL_MS : REFRESH_INTERVAL_MS,
  });
  // Pourquoi « asked » : une demande acceptée met le cluster en mouvement avant que son état ne le montre.
  const moving =
    asked !== null ||
    anyBaseRunning(clusters.data ?? undefined) ||
    (clusters.data ?? []).some(({ base }) => base?.modules.some(isStarting));
  if (moving !== fast) {
    setFast(moving);
  }
  const registered = clusters.data ?? [];
  const { cluster: shown, own } = chosenCluster(registered, chosenId);
  const blocked = obstacle(shown);
  const cluster = blocked ? undefined : (shown ?? undefined);
  // Les liens du portail ne mènent qu'aux services du cluster de la console.
  const links = own || !clusters.data ? portalLinks : NO_LINKS;
  const controller = useClusterBootstrap(
    cluster?.id ?? null,
    0,
    clusters.refresh,
  );
  const base = cluster?.base ?? null;
  const asking =
    offer !== null ||
    leaving !== null ||
    change !== null ||
    tuning !== null ||
    joining !== null ||
    governing;
  const modules = base?.modules ?? [];

  // Les liens viennent du serveur : ils sont relus quand un service devient disponible ou disparaît, puis tant que le
  // lien d'un nouveau service manque.
  const available = modules
    .filter((entry) => moduleProgress(entry) === "healthy")
    .map((entry) => entry.name)
    .sort()
    .join();
  const known = useRef<string | null>(null);
  // Services devenus disponibles pendant que la page est ouverte.
  const arrived = useRef(new Set<string>());
  // Lus par une référence : relire les liens à chaque nouvelle liste tournerait sans fin tant qu'un lien manque.
  const latest = useRef(links);
  useEffect(() => {
    latest.current = links;
  }, [links]);
  const awaited = useCallback(
    (from: ServiceLink[], { modules: reported, catalog }: ClusterBase) =>
      installedServices(from, reported, catalog).filter(
        ({ module }) => module && arrived.current.has(module.name),
      ),
    [],
  );
  useEffect(() => {
    if (!base) {
      return;
    }
    if (known.current !== null && known.current !== available) {
      const before = known.current.split(",");
      for (const name of available.split(",")) {
        if (!before.includes(name)) {
          arrived.current.add(name);
        }
      }
      router.refresh();
    }
    known.current = available;
    if (
      own &&
      awaited(latest.current, base).some(({ link }) => link === null)
    ) {
      router.refresh();
    }
  }, [available, awaited, base, own, router]);

  useEffect(() => {
    if (
      base &&
      // Le droit vient d'être donné avec le service, mais la session date d'avant : elle est refaite une fois. Pas
      // pendant une question posée à l'utilisateur, ni une autre installation.
      !asking &&
      !anyBaseRunning([{ base }]) &&
      awaited(links, base).some(({ link }) => link?.allowed === false)
    ) {
      arrived.current.clear();
      renewAccess();
    }
  }, [asking, awaited, base, links]);

  const { bootstrap: state } = controller;
  const bootstrap = state.status === "ready" ? state.bootstrap : null;
  const sending =
    controller.launching ||
    controller.waiting ||
    controller.removing !== null ||
    controller.moving !== null ||
    controller.switching !== null ||
    controller.tuning !== null;
  const updating = modules.some(
    (entry) => moduleProgress(entry) === "updating",
  );
  const installing = baseStage(base) === "running";
  // Une installation ou un réveil accepté se voit quelques secondes plus tard, dans l'état du cluster.
  const target = modules.find((entry) => entry.name === asked?.module);
  const answer =
    asked?.action === "install" ? bootstrap?.request : bootstrap?.standby;
  const settled =
    !sending &&
    ((asked?.action !== "install" && asked?.action !== "wake") ||
      !answer?.accepted ||
      (controller.launchError ?? controller.standbyError) !== null ||
      baseStage(base) === "failed" ||
      (asked.action === "install"
        ? target !== undefined
        : target?.asleep !== true));
  if (asked !== null && settled) {
    setAsked(null);
  }
  const settling = asked !== null && !sending && !settled;
  useEffect(() => {
    if (!settling) {
      return;
    }
    const timer = setTimeout(() => setAsked(null), SHOWN_WITHIN_MS);
    return () => clearTimeout(timer);
  }, [settling]);
  const busy = sending || settling || installing || updating;
  // Vrai sur le seul bouton utilisé, jusqu'à ce que son effet se voie : les autres attendent, lui travaille.
  const working = (module: string, action: ServiceAction) =>
    (sending || settling) &&
    asked?.module === module &&
    asked.action === action;
  const noDomain =
    bootstrap && base && !currentOptions(bootstrap.request, base).domain;
  const reason = blocked ?? (noDomain ? "offers.noDomain" : null);

  // Refus de l'agent à la dernière demande, en texte ; null s'il a accepté ou pas encore répondu.
  function refusal(
    request:
      | {
          answered: boolean;
          accepted: boolean;
          error?: keyof typeof REFUSALS;
        }
      | null
      | undefined,
  ): MessageKey | null {
    return request?.answered && !request.accepted && request.error
      ? REFUSALS[request.error]
      : null;
  }
  const installError =
    controller.launchError ?? (busy ? null : refusal(bootstrap?.request));
  const removeError =
    controller.removeError ?? (busy ? null : refusal(bootstrap?.removal));

  const versionRequest = bootstrap?.version;
  const versionError =
    controller.versionError ??
    (!busy && versionRequest?.answered && versionRequest.error
      ? VERSION_REFUSALS[versionRequest.error]
      : null);

  // Dernière demande sur la mémoire, veille ou réglage, refusée par l'agent ou jamais partie.
  const memoryRefusal = [bootstrap?.settings, bootstrap?.standby].find(
    (request) => request?.answered && !request.accepted && request.error,
  )?.error;
  const memoryError =
    controller.settingsError ??
    controller.standbyError ??
    (!busy && memoryRefusal ? MEMORY_REFUSALS[memoryRefusal] : null);
  const now = clusters.updatedAt;
  const unused = now ? unusedServices(modules, now) : [];
  const idleFor = ({ idleSince }: BaseModuleStatus) =>
    now && idleSince ? formatElapsed(new Date(idleSince), now, tag) : null;

  const wanted = query.trim().toLocaleLowerCase();
  // Vrai si l'un des textes répond à la recherche de la barre du haut.
  const found = (...texts: (string | undefined)[]) =>
    !wanted || texts.some((text) => text?.toLocaleLowerCase().includes(wanted));
  // Nom d'un service tel que l'utilisateur le lit.
  const nameOf = ({ name }: { name: string }) =>
    moduleTitle(base?.catalog, name, locale);
  // À quoi il sert, selon le catalogue de l'agent.
  const described = ({ name }: { name: string }) =>
    base?.catalog?.find((entry) => entry.name === name);
  const aboutOf = (module: { name: string }) =>
    described(module)?.about?.[locale] ?? "";
  const joined = joining ? described({ name: joining }) : undefined;
  const installed = installedServices(links, modules, base?.catalog).filter(
    ({ link, module, outside }) => {
      const entry = module ?? outside;
      return found(link?.name, link?.description, entry && nameOf(entry));
    },
  );
  const offers =
    bootstrap && base && cluster?.profile
      ? serviceOffers(bootstrap, base, cluster.profile).filter((entry) =>
          found(nameOf(entry.module), entry.module.about?.[locale]),
        )
      : [];

  // Demande un service avec ceux dont il a besoin ; ce qui est installé est conservé.
  function install(module: string) {
    if (bootstrap && base) {
      setAsked({ module, action: "install" });
      setRequested(module);
      const request = installRequest(module, bootstrap, base);
      controller.launch(request.modules, request.options);
    }
  }

  // État et actions d'un service installé ; rien pour ceux dont la plateforme a besoin.
  function management(module: BaseModuleStatus) {
    const progress = moduleProgress(module);
    const removing =
      progress === "removing" || controller.removing === module.name;
    const name = nameOf(module);
    const starting =
      !removing &&
      (isStarting(module) || (installing && progress === "syncing"));
    const view = MODULE_PROGRESS_VIEW[removing ? "removing" : progress];
    const failed = progress === "degraded" && !installing;
    const cause =
      module.message && progress !== "healthy" && progress !== "updating"
        ? module.message
        : "";
    const { update } = module;
    const attention = module.attention && !removing && !update;
    const idle = idleFor(module);
    // Ce qui tourne, en une ligne : la version, puis la mémoire utilisée.
    const facts = [
      module.version && t("serviceUpdate.version", { version: module.version }),
      module.memory &&
        progress !== "asleep" &&
        t("memory.used", { memory: formatMemory(module.memory, tag, t) }),
    ].filter(Boolean);
    // Ce qui mérite l'œil d'abord : un problème, une opération en cours, puis une nouvelle version.
    const status = attention
      ? { level: "warning" as const, key: "services.attention" as const }
      : progress !== "healthy" || removing
        ? view
        : module.available
          ? module.security
            ? {
                level: "warning" as const,
                key: "serviceUpdate.security" as const,
              }
            : { level: "info" as const, key: "serviceUpdate.newer" as const }
          : view;
    return {
      badge: (
        <StatusBadge
          level={status.level}
          label={t(status.key)}
          busy={starting || removing || progress === "updating"}
        />
      ),
      details: (
        <>
          {facts.length > 0 ? <p>{facts.join(" · ")}</p> : null}
          {progress === "asleep" && !removing ? (
            <p className="text-muted">
              {t(module.wakesOnVisit ? "memory.freed" : "memory.freedHeld")}
            </p>
          ) : idle ? (
            <p className="text-muted">{t("memory.idle", { duration: idle })}</p>
          ) : null}
          {update?.step === "failed" ? (
            <p className="text-critical break-words">
              {t("serviceUpdate.failed", {
                version: update.to ?? "",
                reason: update.error || t("serviceUpdate.unknown"),
              })}
            </p>
          ) : null}
          {cause || attention ? (
            <p className="text-muted break-words">{module.message}</p>
          ) : null}
          {removing ? (
            <p className="text-muted">{t("uninstall.running")}</p>
          ) : update && progress === "updating" ? (
            <p role="status" className="text-muted">
              {t(updateStep(update), { version: update.to ?? "" })}
            </p>
          ) : starting ? (
            <p role="status" className="text-muted">
              {t("services.starting")}
            </p>
          ) : null}
        </>
      ),
      actions:
        removing || (update && progress === "updating") ? null : (
          <>
            {failed ? (
              <Button
                size="sm"
                disabled={busy}
                loading={working(module.name, "install")}
                aria-label={t("offers.retryLabel", { service: name })}
                onClick={() => install(module.name)}
              >
                {t("offers.retry")}
              </Button>
            ) : null}
            {progress === "asleep" && module.canSleep && !update ? (
              <Button
                size="sm"
                disabled={busy}
                loading={working(module.name, "wake")}
                aria-label={t("base.wakeLabel", { module: name })}
                onClick={() => {
                  setAsked({ module: module.name, action: "wake" });
                  controller.setAsleep(module.name, false);
                }}
              >
                {t("base.wake")}
              </Button>
            ) : null}
            {module.available && progress !== "asleep" ? (
              <Button
                size="sm"
                disabled={busy}
                loading={working(module.name, "update")}
                aria-label={t("serviceUpdate.label", {
                  service: name,
                  version: module.available,
                })}
                onClick={() =>
                  setChange({ module, to: module.available ?? "new" })
                }
              >
                {t("serviceUpdate.action")}
              </Button>
            ) : null}
            {module.previous && (progress !== "asleep" || update) ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                loading={working(module.name, "back")}
                aria-label={t("serviceUpdate.backLabel", {
                  service: name,
                  version: module.previous,
                })}
                onClick={() => setChange({ module, to: "previous" })}
              >
                {t("serviceUpdate.back", { version: module.previous })}
              </Button>
            ) : null}
            {described(module)?.connection && !starting ? (
              <Button
                size="sm"
                variant="secondary"
                aria-label={t("connection.label", { service: name })}
                onClick={() => setJoining(module.name)}
              >
                {t("connection.action")}
              </Button>
            ) : null}
            {module.canSleep &&
            !starting &&
            (progress !== "asleep" || module.idleAfter !== undefined) ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                loading={working(module.name, "manage")}
                aria-label={t("memory.manageLabel", { service: name })}
                onClick={() => setTuning(module)}
              >
                {t("memory.manage")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              aria-label={t("uninstall.label", { service: name })}
              onClick={() => setLeaving(module)}
            >
              {t("uninstall.action")}
            </Button>
          </>
        ),
    };
  }

  return (
    <>
      <Panel bare title={t("services.installed")}>
        <div className="flex flex-col gap-4">
          {shown && registered.length > 1 ? (
            <p className="text-muted text-sm">
              {t("services.onCluster", { name: shown.name })}
            </p>
          ) : null}
          {removeError ? (
            <Alert level="warning" title={t("base.notRemoved")}>
              {t(removeError)}
            </Alert>
          ) : null}
          {versionError ? (
            <Alert level="warning" title={t("serviceUpdate.notStarted")}>
              {t(versionError)}
            </Alert>
          ) : null}
          {memoryError ? (
            <Alert level="warning" title={t("memory.notApplied")}>
              {t(memoryError)}
            </Alert>
          ) : null}
          {base?.memory ? (
            <ClusterMemoryBar
              memory={base.memory}
              disabled={busy}
              loading={controller.tuning === MEMORY_POLICY}
              onManage={() => setGoverning(true)}
            />
          ) : null}
          {unused.map((module) => (
            <Alert
              key={module.name}
              level="info"
              title={t("memory.unused", {
                service: nameOf(module),
                memory: formatMemory(module.memory ?? 0, tag, t),
              })}
            >
              <p>
                {t("memory.unusedText", { duration: idleFor(module) ?? "" })}
              </p>
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  loading={working(module.name, "manage")}
                  onClick={() => setTuning(module)}
                >
                  {t("memory.schedule")}
                </Button>
              </div>
            </Alert>
          ))}
          {installed.length === 0 ? (
            <EmptyState
              title={t(
                wanted
                  ? "services.noMatch"
                  : // Injoignable, on ne sait pas ce qui y est installé.
                    shown && !own && blocked
                    ? blocked
                    : "services.none",
              )}
            />
          ) : (
            <PagedList
              key={query}
              label={t("services.installed")}
              items={installed}
              pageSize={PAGE_SIZE}
              className={LIST}
              reveal={requested}
              keyOf={({ link, module, outside }) =>
                (module ?? outside)?.name ?? `${link?.name}-${link?.url}`
              }
              render={({ link, module, outside }) => (
                <ServiceRow
                  link={{
                    name: nameOf(module ?? outside ?? { name: "" }),
                    description: aboutOf(module ?? outside ?? { name: "" }),
                    group: "",
                    ...link,
                    // Mis en veille par un administrateur ou pas encore démarré, il ne s'ouvre pas : aucun lien ne le
                    // laisse croire.
                    url:
                      module &&
                      (isStarting(module) ||
                        (module.asleep && !module.wakesOnVisit))
                        ? ""
                        : // Sans lien du portail, un autre cluster donne l'adresse de ses services.
                          (link?.url ?? (own ? "" : (module?.url ?? ""))),
                  }}
                  symbol={(module ?? outside)?.name}
                  onOpen={rememberService}
                  onRenew={renewAccess}
                  {...(module
                    ? management(module)
                    : {
                        details: (
                          <p className="text-muted">
                            {outside
                              ? t("services.outside")
                              : t("services.managed")}
                            {outside?.message ? (
                              <span className="block font-mono text-xs break-all">
                                {outside.message}
                              </span>
                            ) : null}
                          </p>
                        ),
                      })}
                />
              )}
            />
          )}
        </div>
      </Panel>

      <Panel bare title={t("offers.title")}>
        <div className="flex flex-col gap-4">
          {installError ? (
            <Alert level="warning" title={t("base.notLaunched")}>
              {t(installError)}
            </Alert>
          ) : null}
          {!busy && baseStage(base) === "failed" ? (
            <Alert level="critical" title={t("base.failed")}>
              {base?.error || t("base.failedText")}
            </Alert>
          ) : null}
          {controller.launching ||
          controller.waiting ||
          asked?.action === "install" ||
          installing ? (
            <p role="status" className="bg-paper px-5 py-4 text-sm">
              <span className="font-semibold">{t("offers.running")}</span>{" "}
              <span className="text-muted">{t("offers.runningText")}</span>
            </p>
          ) : null}
          {reason && clusters.data ? (
            <div className="bg-paper flex flex-col items-start gap-2 px-5 py-4 text-sm">
              <p className="text-muted">{t(reason)}</p>
              <Link href="/configuration" className={PANEL_LINK_CLASS}>
                {t("offers.configure")}
              </Link>
            </div>
          ) : state.status === "error" ? (
            <Alert level="warning" title={t("base.unavailable")}>
              {t(state.message)}
            </Alert>
          ) : clusters.error && !clusters.data ? (
            <Alert level="warning" title={t("base.unavailable")}>
              {t("services.unavailableText")}
            </Alert>
          ) : !bootstrap ? (
            <Loading label={t("base.loading")} />
          ) : offers.length === 0 ? (
            <EmptyState
              title={wanted ? t("services.noMatch") : t("offers.allInstalled")}
            />
          ) : (
            <PagedList
              key={query}
              label={t("offers.title")}
              items={offers}
              pageSize={PAGE_SIZE}
              className={LIST}
              keyOf={(entry) => entry.module.name}
              render={(entry) => (
                <OfferCard
                  offer={entry}
                  busy={busy}
                  loading={working(entry.module.name, "install")}
                  onInstall={() => setOffer(entry)}
                />
              )}
            />
          )}
        </div>
      </Panel>

      <ConfirmDialog
        open={offer !== null}
        title={t("offers.confirmTitle", {
          service: offer ? nameOf(offer.module) : "",
        })}
        description={t(
          offer?.added.length ? "offers.confirmTextAdds" : "offers.confirmText",
          {
            service: offer ? nameOf(offer.module) : "",
            memory: formatMemory(offer?.memoryBytes ?? 0, tag, t),
            modules: offer?.added.map(nameOf).join(", ") ?? "",
          },
        )}
        confirmLabel={t("offers.install")}
        onCancel={() => setOffer(null)}
        onConfirm={() => {
          if (offer) {
            install(offer.module.name);
          }
          setOffer(null);
        }}
      />
      {change ? (
        <ConfirmDialog
          open
          title={t(
            change.to !== "previous"
              ? "serviceUpdate.title"
              : "serviceUpdate.backTitle",
            {
              service: nameOf(change.module),
              version: change.module.previous ?? "",
            },
          )}
          description={t(
            change.to !== "previous"
              ? "serviceUpdate.text"
              : "serviceUpdate.backText",
            {
              service: nameOf(change.module),
              from: change.module.version ?? "",
              to: change.to,
            },
          )}
          confirmLabel={
            change.to !== "previous"
              ? t("serviceUpdate.action")
              : t("serviceUpdate.back", {
                  version: change.module.previous ?? "",
                })
          }
          tone={change.to !== "previous" ? "primary" : "danger"}
          onCancel={() => setChange(null)}
          onConfirm={() => {
            // La plus récente se demande par « new » : un agent plus ancien ne connaît pas les versions choisies.
            setAsked({
              module: change.module.name,
              action: change.to === "previous" ? "back" : "update",
            });
            controller.setVersion(
              change.module.name,
              change.to === change.module.available ? "new" : change.to,
            );
            setChange(null);
          }}
        >
          {change.to !== "previous" &&
          (change.module.choices?.length ?? 0) > 1 ? (
            <label className="mt-4 flex flex-col gap-1 text-sm">
              {t("serviceUpdate.choose")}
              <select
                value={change.to}
                onChange={(event) =>
                  setChange({ ...change, to: event.target.value })
                }
                className="border-line bg-surface focus-visible:outline-signal h-10 rounded-md border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {change.module.choices?.map((version) => (
                  <option key={version} value={version}>
                    {version === change.module.available
                      ? t("serviceUpdate.newest", { version })
                      : version}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </ConfirmDialog>
      ) : null}
      {joined?.connection ? (
        <ConnectionDialog
          module={joined}
          connection={joined.connection}
          service={nameOf(joined)}
          onClose={() => setJoining(null)}
        />
      ) : null}
      {tuning ? (
        <ServiceSettingsDialog
          module={tuning}
          service={nameOf(tuning)}
          managed={base?.memory !== undefined}
          onCancel={() => setTuning(null)}
          onSleep={() => {
            setAsked({ module: tuning.name, action: "manage" });
            controller.setAsleep(tuning.name, true);
            setTuning(null);
          }}
          onSave={(settings) => {
            setAsked({ module: tuning.name, action: "manage" });
            controller.setSettings(tuning.name, settings);
            setTuning(null);
          }}
        />
      ) : null}
      {governing && base?.memory ? (
        <MemoryPolicyDialog
          policy={base.memory}
          onCancel={() => setGoverning(false)}
          onSave={(policy) => {
            controller.setMemoryPolicy(policy);
            setGoverning(false);
          }}
        />
      ) : null}
      {leaving ? (
        <UninstallDialog
          service={nameOf(leaving)}
          erasable={leaving.erasable === true}
          onCancel={() => setLeaving(null)}
          onConfirm={(eraseData) => {
            controller.remove(leaving.name, eraseData);
            setLeaving(null);
          }}
        />
      ) : null}
    </>
  );
}

// Carte d'un service à installer : à quoi il sert, ce qu'il demande, et ce qui manque s'il ne tient pas.
function OfferCard({
  offer,
  busy,
  loading,
  onInstall,
}: {
  offer: ServiceOffer;
  busy: boolean;
  loading: boolean;
  onInstall: () => void;
}) {
  const { t, tag, locale } = useI18n();
  const titleOf = (module: BaseModule) => module.title?.[locale] ?? module.name;
  const name = titleOf(offer.module);
  const fits = offer.missingBytes === 0;
  return (
    <ServiceRow
      link={{
        name,
        description: offer.module.about?.[locale] ?? "",
        group: "",
        url: "",
      }}
      symbol={offer.module.name}
      details={
        <>
          <p>
            {t("offers.memory", {
              memory: formatMemory(offer.memoryBytes, tag, t),
            })}
          </p>
          {offer.added.length > 0 ? (
            <p className="text-muted">
              {t("offers.adds", {
                modules: offer.added.map(titleOf).join(", "),
              })}
            </p>
          ) : null}
          {fits ? null : (
            <p className="text-critical">
              {t("offers.missing", {
                memory: formatMemory(offer.missingBytes, tag, t),
              })}
            </p>
          )}
        </>
      }
      actions={
        <Button
          size="sm"
          aria-label={t("offers.installLabel", { service: name })}
          disabled={busy || !fits}
          loading={loading}
          onClick={onInstall}
        >
          {t("offers.install")}
        </Button>
      }
    />
  );
}
