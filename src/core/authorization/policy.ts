import type { Permission } from "@/lib/types";
import type { EffectiveActor } from "./types";

const PREREQUISITES: Partial<Record<Permission, Permission>> = {
  "colis.add": "colis.view",
  "colis.edit": "colis.view",
};

export function isAdministrativeActor(actor: EffectiveActor | null | undefined): boolean {
  return Boolean(actor?.isRealAdmin && actor.role === "admin" && !actor.isImpersonating);
}

export function hasPermission(
  actor: EffectiveActor | null | undefined,
  permission: Permission
): boolean {
  if (!actor) return false;
  if (actor.role === "admin" && !actor.isImpersonating) return true;

  const set = new Set<Permission>(actor.permissions);
  if (!set.has(permission)) return false;
  const prerequisite = PREREQUISITES[permission];
  if (prerequisite && !set.has(prerequisite)) return false;
  return true;
}

export function canCreateParcel(actor: EffectiveActor | null | undefined): boolean {
  if (!actor || actor.isRealAdmin) return false;
  const allowedRole =
    actor.role === "client" || actor.role === "client_user" || actor.role === "agence";
  return allowedRole && hasPermission(actor, "colis.add");
}

export function canEditParcelPrice(actor: EffectiveActor | null | undefined): boolean {
  return isAdministrativeActor(actor);
}
