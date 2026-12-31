import type { Locale } from "@/i18n";
import type { Member, MemberRole } from "./members";

// Niveau d'accès qu'un rôle donne sur un service, du plus faible au plus fort (GET /api/members).
export const ACCESS_LEVELS = ["read", "use", "administer"] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

// Service dont l'accès se règle dans la console : ses niveaux, du plus faible au plus fort, et le rôle de chacun.
export interface ServiceAccess {
  service: string;
  name: string;
  levels: { level: AccessLevel; role: string }[];
}

// Service de la console elle-même : un superadmin ne peut pas s'en retirer l'administration (l'API le refuse aussi).
export const CONSOLE_SERVICE = "console";

// Services et niveaux proposés par les rôles ; la console d'abord, puis l'ordre alphabétique.
// Un service qui n'est pas installé n'est pas proposé.
// Un rôle sans service connu n'apparaît pas ici : il se règle dans l'onglet Membres.
export function serviceAccess(
  roles: MemberRole[],
  locale: Locale,
): ServiceAccess[] {
  const services = new Map<string, ServiceAccess>();
  for (const level of ACCESS_LEVELS) {
    for (const role of roles) {
      if (!role.service || role.level !== level || role.installed === false) {
        continue;
      }
      const known = services.get(role.service) ?? {
        service: role.service,
        name: role.serviceTitle?.[locale] ?? role.service,
        levels: [],
      };
      known.levels.push({ level, role: role.key });
      services.set(role.service, known);
    }
  }
  return [...services.values()].sort(
    (a, b) =>
      Number(b.service === CONSOLE_SERVICE) -
        Number(a.service === CONSOLE_SERVICE) ||
      a.name.localeCompare(b.name, "fr"),
  );
}

// Rôles à proposer : ceux des services installés, et ceux que le membre a déjà, pour pouvoir les retirer.
export function offeredRoles(
  roles: MemberRole[],
  held: string[] = [],
): MemberRole[] {
  return roles.filter(
    (role) => role.installed !== false || held.includes(role.key),
  );
}

// Niveau le plus fort d'un membre sur un service ; null s'il n'y a pas accès.
export function accessLevel(
  member: Member,
  access: ServiceAccess,
): AccessLevel | null {
  return (
    access.levels.findLast(({ role }) => member.roles.includes(role))?.level ??
    null
  );
}

// Rôles du membre une fois ce niveau choisi : ceux du service jusqu'à ce niveau, les autres services inchangés.
// Pourquoi garder les niveaux inférieurs : administrer la console ne suffit pas à l'ouvrir, il faut aussi « portal ».
export function rolesWithAccess(
  member: Member,
  access: ServiceAccess,
  level: AccessLevel | null,
): string[] {
  const own = access.levels.map(({ role }) => role);
  const last = access.levels.findIndex((entry) => entry.level === level);
  return [
    ...member.roles.filter((role) => !own.includes(role)),
    ...own.slice(0, last + 1),
  ];
}
