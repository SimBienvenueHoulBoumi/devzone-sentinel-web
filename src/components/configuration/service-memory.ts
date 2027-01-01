import type { BaseModuleStatus } from "@/models";

// Délais proposés avant la veille automatique, en secondes ; 0 : jamais.
const IDLE_CHOICES = [0, 1_800, 7_200, 28_800, 86_400];

// Un service est signalé au-delà de ces seuils : assez de mémoire pour que la libérer compte, et un jour entier sans visite.
const LARGE_BYTES = 1024 ** 3;
const UNUSED_MS = 24 * 3_600_000;

// Limites de mémoire proposées, en pour cent.
const LIMIT_CHOICES = [50, 60, 70, 80, 90];

// Limites à proposer, avec celle en place si elle a été choisie autrement.
export function limitChoices(current: number): number[] {
  return [...new Set([...LIMIT_CHOICES, current])].sort((a, b) => a - b);
}

// Délais à proposer, avec celui en place s'il a été choisi autrement.
export function idleChoices(current: number): number[] {
  return [...new Set([...IDLE_CHOICES, current])].sort((a, b) => a - b);
}

// Durée en toutes lettres : « 2 heures », « 30 minutes ».
export function formatDuration(seconds: number, tag: string): string {
  const [value, unit] =
    seconds % 3_600 === 0
      ? [seconds / 3_600, "hour"]
      : [Math.round(seconds / 60), "minute"];
  return new Intl.NumberFormat(tag, {
    style: "unit",
    unit,
    unitDisplay: "long",
  }).format(value);
}

// Temps écoulé, arrondi vers le bas à une unité lisible ; null en deçà de cinq minutes, trop court pour être dit.
export function formatElapsed(since: Date, now: Date, tag: string) {
  const seconds = Math.floor((now.getTime() - since.getTime()) / 1_000);
  if (!(seconds >= 300)) {
    return null;
  }
  if (seconds >= 2 * 86_400) {
    return new Intl.NumberFormat(tag, {
      style: "unit",
      unit: "day",
      unitDisplay: "long",
    }).format(Math.floor(seconds / 86_400));
  }
  const unit = seconds >= 3_600 ? 3_600 : 60;
  return formatDuration(Math.floor(seconds / unit) * unit, tag);
}

// Services qui occupent beaucoup de mémoire sans servir, et que rien n'endormira.
export function unusedServices(
  modules: BaseModuleStatus[],
  now: Date,
): BaseModuleStatus[] {
  return modules.filter(
    ({ asleep, idleAfter, idleSince, memory = 0 }) =>
      !asleep &&
      idleAfter === 0 &&
      memory >= LARGE_BYTES &&
      idleSince !== undefined &&
      now.getTime() - Date.parse(idleSince) >= UNUSED_MS,
  );
}
