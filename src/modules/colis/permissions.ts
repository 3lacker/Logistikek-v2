import {
  hasPermission,
  canCreateParcel,
  canEditParcelPrice,
  isAdministrativeActor,
} from "@/core/authorization/policy";
import {
  getAllowedNextStatuses,
  getLivreurNextStatuses,
  isValidLivreurStatusTransition,
  isValidStatusTransition,
} from "@/lib/business/colis-rules";
import type { ColisStatus, Permission } from "@/lib/types";
import type { EffectiveActor } from "@/core/authorization/types";
import type { ColisRecord } from "./types";

export const COLIS_PERMISSIONS = {
  view: "colis.view",
  add: "colis.add",
  edit: "colis.edit",
} as const satisfies Record<string, Permission>;

export type ColisPermission =
  (typeof COLIS_PERMISSIONS)[keyof typeof COLIS_PERMISSIONS];

export const COLIS_PERMISSION_LIST: readonly Permission[] = [
  COLIS_PERMISSIONS.view,
  COLIS_PERMISSIONS.add,
  COLIS_PERMISSIONS.edit,
];

export function canViewColis(actor: EffectiveActor | null | undefined): boolean {
  return hasPermission(actor ?? null, COLIS_PERMISSIONS.view);
}

export function canAddColis(actor: EffectiveActor | null | undefined): boolean {
  return canCreateParcel(actor ?? null);
}

export function canEditColis(actor: EffectiveActor | null | undefined): boolean {
  return hasPermission(actor ?? null, COLIS_PERMISSIONS.edit);
}

export function canEditColisPrice(actor: EffectiveActor | null | undefined): boolean {
  return canEditParcelPrice(actor ?? null);
}

export function isApiPrincipalActor(
  actor: EffectiveActor | null | undefined
): boolean {
  return actor?.apiPrincipal === true;
}

export function isRealNonImpersonatingAdminActor(
  actor: EffectiveActor | null | undefined
): boolean {
  return isAdministrativeActor(actor ?? null);
}

export function canOverrideColisTransitions(
  _actor: EffectiveActor | null | undefined
): boolean {
  return false;
}

export function isClientColisActor(actor: EffectiveActor | null | undefined): boolean {
  return actor?.role === "client" || actor?.role === "client_user";
}

export function isAgenceColisActor(actor: EffectiveActor | null | undefined): boolean {
  return actor?.role === "agence";
}

export function canBulkUpdateColisStatus(
  actor: EffectiveActor | null | undefined
): boolean {
  if (!actor || !canEditColis(actor) || isApiPrincipalActor(actor)) return false;
  return actor.role === "agence" || actor.role === "agent";
}

export function canEditColisInfo(
  actor: EffectiveActor | null | undefined,
  colis: Pick<ColisRecord, "status">
): boolean {
  if (!canEditColis(actor)) return false;
  if (isClientColisActor(actor)) {
    return colis.status === "Nouveau" || colis.status === "Attente De Ramassage";
  }
  return true;
}

export function getApiPrincipalNextStatuses(currentStatus: ColisStatus): ColisStatus[] {
  if (currentStatus === "Nouveau") return ["Attente De Ramassage", "Annulé"];
  if (currentStatus === "Attente De Ramassage") return ["Annulé"];
  return [];
}

export function getAllowedStatusesForActor(
  actor: EffectiveActor | null | undefined,
  colis: Pick<ColisRecord, "status">
): ColisStatus[] {
  if (!actor || !canEditColis(actor)) return [];
  if (isApiPrincipalActor(actor)) {
    return getApiPrincipalNextStatuses(colis.status);
  }
  if (isRealNonImpersonatingAdminActor(actor)) return [];
  if (actor.role === "client" || actor.role === "client_user") return [];
  if (actor.role === "livreur") {
    return getLivreurNextStatuses(colis.status).filter(
      (status) =>
        status !== colis.status &&
        isValidLivreurStatusTransition(colis.status, status)
    );
  }
  if (actor.role === "agence" || actor.role === "agent") {
    if (colis.status === "Livré") return [];
    return getAllowedNextStatuses(colis.status, false).all.filter(
      (status) => status !== colis.status && status !== "Livré"
    );
  }
  if (actor.role === "ramasseur") return [];
  return [];
}

export function canActorTransitionColisStatus(
  actor: EffectiveActor | null | undefined,
  from: ColisStatus,
  to: ColisStatus
): boolean {
  if (!actor || !canEditColis(actor)) return false;
  if (isApiPrincipalActor(actor)) {
    return getApiPrincipalNextStatuses(from).includes(to);
  }
  if (isRealNonImpersonatingAdminActor(actor)) return false;
  if (actor.role === "client" || actor.role === "client_user") return false;
  if (actor.role === "livreur") {
    return isValidLivreurStatusTransition(from, to);
  }
  if (actor.role === "agence" || actor.role === "agent") {
    if (to === "Livré") return false;
    return isValidStatusTransition(from, to, false);
  }
  if (actor.role === "ramasseur") return false;
  return false;
}

export function getColisPermissionSnapshot(
  actor: EffectiveActor | null | undefined
): {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canEditPrice: boolean;
  canBulkStatus: boolean;
  canOverride: boolean;
} {
  return {
    canView: canViewColis(actor),
    canCreate: canAddColis(actor),
    canEdit: canEditColis(actor),
    canEditPrice: canEditColisPrice(actor),
    canBulkStatus: canBulkUpdateColisStatus(actor),
    canOverride: false,
  };
}
