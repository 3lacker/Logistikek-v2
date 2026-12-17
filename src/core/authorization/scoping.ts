import type { Colis } from "@/lib/types";
import type { EffectiveActor } from "./types";

function normalizeZoneValue(value: string | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Exact normalized token matching: "Casablanca" matches "Agence Casablanca",
 * but "Casa" does not. Missing / "Global" zone grants unrestricted access.
 */
export function matchesAgentZone(
  zone: string | undefined,
  ...candidates: (string | undefined)[]
): boolean {
  const target = normalizeZoneValue(zone);
  if (!target || target === "global") return true;
  const targetTokens = target.split(" ");

  return candidates.some((candidate) => {
    const normalized = normalizeZoneValue(candidate);
    if (!normalized) return false;
    if (normalized === target) return true;
    const candidateTokens = new Set(normalized.split(" "));
    return targetTokens.every((token) => candidateTokens.has(token));
  });
}

export function findCityMeta(
  ville: string | undefined,
  villes?: { ville: string; region: string; hubAgence?: string }[]
): { ville: string; region: string; hubAgence?: string } | undefined {
  if (!ville || !villes) return undefined;
  const target = normalizeZoneValue(ville);
  return villes.find((item) => normalizeZoneValue(item.ville) === target);
}

export function isColisInActorZone(
  colis: Pick<Colis, "ville" | "agence" | "agence_ramassage">,
  zone: string | undefined,
  villes?: { ville: string; region: string; hubAgence?: string }[]
): boolean {
  const villeMeta = findCityMeta(colis.ville, villes);
  return matchesAgentZone(
    zone,
    colis.ville,
    colis.agence,
    colis.agence_ramassage,
    villeMeta?.region,
    villeMeta?.hubAgence
  );
}

export function canActorAccessColis(
  actor: EffectiveActor | null,
  colis: Pick<Colis, "client" | "agence" | "agence_ramassage" | "livreur" | "ville">,
  options: {
    assignedCodes?: ReadonlySet<string>;
    villes?: { ville: string; region: string; hubAgence?: string }[];
    codeSuivi?: string;
  } = {}
): boolean {
  if (!actor) return false;
  if (actor.role === "admin") return true;
  if (actor.role === "agent") {
    return isColisInActorZone(colis, actor.zone, options.villes);
  }
  if (actor.role === "client" || actor.role === "client_user") {
    return colis.client === actor.clientName;
  }
  if (actor.role === "agence") {
    return (
      colis.agence === actor.agenceName ||
      colis.agence_ramassage === actor.agenceName
    );
  }
  if (actor.role === "livreur") return colis.livreur === actor.livreurName;
  if (actor.role === "ramasseur") {
    return Boolean(options.codeSuivi && options.assignedCodes?.has(options.codeSuivi));
  }
  return false;
}
