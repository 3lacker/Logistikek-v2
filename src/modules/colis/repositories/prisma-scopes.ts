import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/core/authorization/policy";
import { matchesAgentZone } from "@/core/authorization/scoping";
import type { EffectiveActor } from "@/core/authorization/types";
import type { VilleConfig } from "@/lib/types";

export function impossibleColisWhere(): Prisma.ColisWhereInput {
  return { id: { equals: "__forbidden_or_empty__" } };
}

export interface AgentZoneMatches {
  unrestricted: boolean;
  cities: string[];
  agencies: string[];
  regions: string[];
}

export async function resolveAgentZoneMatches(
  zone: string | undefined,
  villes: VilleConfig[]
): Promise<AgentZoneMatches> {
  if (!zone) return { unrestricted: true, cities: [], agencies: [], regions: [] };
  const normalized = zone
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (!normalized || normalized === "global") {
    return { unrestricted: true, cities: [], agencies: [], regions: [] };
  }

  const cities = new Set<string>();
  const agencies = new Set<string>();
  const regions = new Set<string>();

  for (const ville of villes) {
    if (matchesAgentZone(zone, ville.ville, ville.region, ville.hubAgence)) {
      cities.add(ville.ville);
      if (ville.region) regions.add(ville.region);
      if (ville.hubAgence) agencies.add(ville.hubAgence);
    }
    if (ville.hubAgence && matchesAgentZone(zone, ville.hubAgence)) {
      agencies.add(ville.hubAgence);
    }
  }

  const dbAgences = await prisma.agence.findMany({
    select: { nom: true, region: true },
  });
  for (const agence of dbAgences) {
    if (matchesAgentZone(zone, agence.nom, agence.region)) {
      agencies.add(agence.nom);
      if (agence.region && matchesAgentZone(zone, agence.region)) {
        regions.add(agence.region);
      }
    }
  }

  return {
    unrestricted: false,
    cities: [...cities],
    agencies: [...agencies],
    regions: [...regions],
  };
}

export function stringInInsensitive(
  values: string[]
): Prisma.StringFilter | undefined {
  if (values.length === 0) return undefined;
  return { in: values, mode: "insensitive" };
}

export async function getRamasseurAssignedCodes(
  actor: EffectiveActor
): Promise<string[]> {
  if (!actor.ramasseurName) return [];
  const bons = await prisma.bonRamassage.findMany({
    where: { ramasseurName: actor.ramasseurName },
    select: { colisCodes: true },
  });
  const codes = new Set<string>();
  for (const bon of bons) {
    try {
      const parsed: unknown = JSON.parse(bon.colisCodes);
      if (!Array.isArray(parsed)) continue;
      for (const entry of parsed) {
        if (typeof entry === "string" && entry.trim()) {
          codes.add(entry.trim().toUpperCase());
        }
      }
    } catch {
      // ignore malformed stored array
    }
  }
  return [...codes];
}

export async function getColisScopeWhere(
  actor: EffectiveActor | null | undefined,
  villes: VilleConfig[]
): Promise<Prisma.ColisWhereInput | undefined> {
  if (!actor || !hasPermission(actor, "colis.view")) return impossibleColisWhere();
  if (actor.role === "admin") return undefined;

  if (actor.role === "agent") {
    const matches = await resolveAgentZoneMatches(actor.zone, villes);
    if (matches.unrestricted) return undefined;
    const or: Prisma.ColisWhereInput[] = [];
    for (const city of matches.cities) {
      or.push({ ville: { equals: city, mode: "insensitive" } });
    }
    for (const agency of matches.agencies) {
      or.push({ agence: { equals: agency, mode: "insensitive" } });
      or.push({ agenceRamassage: { equals: agency, mode: "insensitive" } });
    }
    if (or.length === 0) return impossibleColisWhere();
    return { OR: or };
  }

  if (actor.role === "client" || actor.role === "client_user") {
    if (!actor.clientName) return impossibleColisWhere();
    return { clientName: actor.clientName };
  }

  if (actor.role === "agence") {
    if (!actor.agenceName) return impossibleColisWhere();
    return {
      OR: [
        { agence: actor.agenceName },
        { agenceRamassage: actor.agenceName },
      ],
    };
  }

  if (actor.role === "livreur") {
    if (!actor.livreurName) return impossibleColisWhere();
    return { livreur: actor.livreurName };
  }

  if (actor.role === "ramasseur") {
    if (!actor.ramasseurName) return impossibleColisWhere();
    const codes = await getRamasseurAssignedCodes(actor);
    if (codes.length === 0) return impossibleColisWhere();
    const lower = codes.map((code) => code.toLowerCase());
    return {
      OR: [
        { codeSuivi: { in: codes } },
        { codeSuivi: { in: lower } },
      ],
    };
  }

  return impossibleColisWhere();
}
