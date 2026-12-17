import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/core/authorization/policy";
import { computeParcelSlaStatus } from "@/lib/business/colis-rules";
import type { ColisStatus, VilleConfig } from "@/lib/types";
import type { EffectiveActor } from "@/core/authorization/types";
import type {
  ColisKpis,
  ColisQuickCounts,
  ColisRecord,
  ColisSortField,
  NormalizedColisListQuery,
} from "../types";
import { toColisRecord, type ColisWithRelations } from "./mappers";
import {
  getColisScopeWhere,
  impossibleColisWhere,
} from "./prisma-scopes";

const TERMINAL_STATUSES: readonly ColisStatus[] = ["Livré", "Retourné", "Annulé"];
const KPI_EN_COURS_STATUSES: readonly ColisStatus[] = [
  "En cours de livraison",
  "Nouveau",
  "Attente De Ramassage",
  "Ramassé",
  "Entrepôt",
  "Expédié",
  "Reçu livreur",
  "Reçu par agence",
  "Préparé",
];
const KPI_ECHOUE_STATUSES: readonly ColisStatus[] = [
  "Refusé",
  "Annulé",
  "Retourné",
  "Injoignable",
  "Pas de réponse",
];
const RETOURS_STATUSES: readonly ColisStatus[] = [
  "Refusé",
  "Annulé",
  "Retourné",
  "Retourné à l'agence",
  "Retourné à l'agence Principale",
  "Retour en transit",
  "Retour expédié",
];

export const colisInclude = {
  events: { orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }] },
  messages: { orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }] },
} satisfies Prisma.ColisInclude;

const SORT_MAP: Record<ColisSortField, { field: string; direction: "asc" | "desc" }> = {
  recent: { field: "dateCreation", direction: "desc" },
  date_creation: { field: "dateCreation", direction: "desc" },
  date_modification: { field: "dateModification", direction: "desc" },
  date_livraison: { field: "dateLivraison", direction: "desc" },
  code_suivi: { field: "codeSuivi", direction: "asc" },
  destinataire: { field: "destinataire", direction: "asc" },
  client: { field: "clientName", direction: "asc" },
  boutique: { field: "boutique", direction: "asc" },
  ville: { field: "ville", direction: "asc" },
  prix: { field: "prix", direction: "desc" },
  status: { field: "status", direction: "asc" },
  livreur: { field: "livreur", direction: "asc" },
};

function quickTabStatuses(tab: NormalizedColisListQuery["quickTab"]): ColisStatus[] | null {
  switch (tab) {
    case "nouveau":
      return ["Nouveau"];
    case "ramassage":
      return ["Attente De Ramassage", "Ramassé"];
    case "entrepot":
      return ["Entrepôt", "Préparé", "Expédié", "Reçu par agence"];
    case "encours":
      return ["En cours de livraison", "Reçu livreur"];
    case "reporte":
      return ["Reporté", "Injoignable", "Pas de réponse"];
    case "livres":
      return ["Livré"];
    case "retours":
      return [...RETOURS_STATUSES];
    default:
      return null;
  }
}

function buildDateFilter(
  query: NormalizedColisListQuery
): Prisma.ColisWhereInput | undefined {
  if (!query.dateFrom && !query.dateTo) return undefined;
  const range: Prisma.StringFilter = {
    ...(query.dateFrom ? { gte: query.dateFrom } : {}),
    ...(query.dateTo ? { lte: `${query.dateTo}T23:59:59.999Z` } : {}),
  };
  if (query.dateType === "date_creation") return { dateCreation: range };
  if (query.dateType === "date_livraison") return { dateLivraison: range };
  return {
    OR: [
      { dateModification: range },
      { dateModification: null, dateCreation: range },
    ],
  };
}

function buildNonSlaConditions(
  query: NormalizedColisListQuery
): Prisma.ColisWhereInput[] {
  const conditions: Prisma.ColisWhereInput[] = [];
  if (query.status !== "Tous") conditions.push({ status: query.status });
  if (query.ville) conditions.push({ ville: { equals: query.ville, mode: "insensitive" } });
  if (query.client) {
    conditions.push({ clientName: { equals: query.client, mode: "insensitive" } });
  }
  if (query.boutique) {
    conditions.push({ boutique: { equals: query.boutique, mode: "insensitive" } });
  }
  if (query.livreur) {
    conditions.push({ livreur: { equals: query.livreur, mode: "insensitive" } });
  }
  const dateFilter = buildDateFilter(query);
  if (dateFilter) conditions.push(dateFilter);
  if (query.retard !== "Tous") conditions.push({ retard: query.retard === "Oui" });
  if (query.quickTab !== "all" && query.quickTab !== "sla") {
    const statuses = quickTabStatuses(query.quickTab);
    if (statuses) conditions.push({ status: { in: statuses } });
  }
  const term = query.q?.trim();
  if (term) {
    conditions.push({
      OR: [
        { codeSuivi: { contains: term, mode: "insensitive" } },
        { destinataire: { contains: term, mode: "insensitive" } },
        { telephone: { contains: term, mode: "insensitive" } },
        { clientName: { contains: term, mode: "insensitive" } },
        { boutique: { contains: term, mode: "insensitive" } },
        { ville: { contains: term, mode: "insensitive" } },
      ],
    });
  }
  return conditions;
}

async function buildColisWhere(
  actor: EffectiveActor | null | undefined,
  query: NormalizedColisListQuery,
  villes: VilleConfig[]
): Promise<Prisma.ColisWhereInput> {
  const scopeWhere = await getColisScopeWhere(actor, villes);
  const conditions: Prisma.ColisWhereInput[] = [];
  if (scopeWhere) conditions.push(scopeWhere);
  conditions.push(...buildNonSlaConditions(query));

  const needsSla =
    query.quickTab === "sla" || query.sla !== "Tous" || query.quickTab === "all";
  if (needsSla && query.sla === "Tous" && query.quickTab !== "all") {
    return conditions.length > 0 ? { AND: conditions } : {};
  }

  if (query.quickTab === "sla" || query.sla !== "Tous") {
    const candidates = await prisma.colis.findMany({
      where: conditions.length > 0 ? { AND: conditions } : {},
      select: {
        id: true,
        status: true,
        ville: true,
        dateCreation: true,
        retard: true,
        dateReportee: true,
      },
    });
    const matchedIds = candidates
      .filter((row) => {
        if (TERMINAL_STATUSES.includes(row.status as ColisStatus)) {
          return query.quickTab !== "sla" && query.sla === "Non";
        }
        const sla = computeParcelSlaStatus(
          {
            status: row.status as ColisStatus,
            ville: row.ville,
            date_creation: row.dateCreation,
            retard: row.retard,
            date_reportee: row.dateReportee ?? undefined,
          },
          villes
        );
        if (query.quickTab === "sla" && !sla.isOverdue) return false;
        if (query.sla === "Oui") return sla.isOverdue;
        if (query.sla === "Non") return !sla.isOverdue;
        return true;
      })
      .map((row) => row.id);
    conditions.push(
      matchedIds.length > 0
        ? { id: { in: matchedIds } }
        : impossibleColisWhere()
    );
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}

function buildOrderBy(
  query: NormalizedColisListQuery
): Prisma.ColisOrderByWithRelationInput[] {
  const base = SORT_MAP[query.sort] ?? SORT_MAP.recent;
  const field = base.field as keyof Prisma.ColisOrderByWithRelationInput;
  const direction = query.direction === "asc" ? "asc" : "desc";
  return [{ [field]: direction } as Prisma.ColisOrderByWithRelationInput, { id: "asc" }];
}

export async function queryColis(
  actor: EffectiveActor | null,
  query: NormalizedColisListQuery,
  villes: VilleConfig[]
): Promise<{ items: ColisRecord[]; total: number }> {
  const where = await buildColisWhere(actor, query, villes);
  const [total, rows] = await prisma.$transaction([
    prisma.colis.count({ where }),
    prisma.colis.findMany({
      where,
      orderBy: buildOrderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: colisInclude,
    }),
  ]);
  return { items: rows.map(toColisRecord), total };
}

export async function getColisCountsAndKpis(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<{ counts: ColisQuickCounts; kpis: ColisKpis }> {
  if (!actor || !hasPermission(actor, "colis.view")) {
    const emptyCounts: ColisQuickCounts = {
      all: 0,
      nouveau: 0,
      ramassage: 0,
      entrepot: 0,
      encours: 0,
      reporte: 0,
      livres: 0,
      retours: 0,
      sla: 0,
    };
    return {
      counts: emptyCounts,
      kpis: {
        total: 0,
        enCours: 0,
        livres: 0,
        echoues: 0,
        retours: 0,
        retardsSla: 0,
        totalCod: 0,
        deliveredCod: 0,
      },
    };
  }

  const scopeWhere = await getColisScopeWhere(actor, villes);
  const groups = await prisma.colis.groupBy({
    by: ["status"],
    where: scopeWhere,
    _count: { _all: true },
    _sum: { prix: true },
  });

  const byStatus = new Map<string, { count: number; prix: number }>();
  for (const group of groups) {
    byStatus.set(group.status, {
      count: group._count._all,
      prix: group._sum.prix ?? 0,
    });
  }
  const countStatuses = (statuses: readonly ColisStatus[]): number =>
    statuses.reduce((sum, status) => sum + (byStatus.get(status)?.count ?? 0), 0);
  const priceStatuses = (statuses: readonly ColisStatus[]): number =>
    statuses.reduce((sum, status) => sum + (byStatus.get(status)?.prix ?? 0), 0);

  const total = [...byStatus.values()].reduce((sum, entry) => sum + entry.count, 0);
  const totalCod = [...byStatus.values()].reduce((sum, entry) => sum + entry.prix, 0);

  const slaCandidates = await prisma.colis.findMany({
    where: {
      AND: [
        ...(scopeWhere ? [scopeWhere] : []),
        { status: { notIn: [...TERMINAL_STATUSES] } },
      ],
    },
    select: {
      status: true,
      ville: true,
      dateCreation: true,
      retard: true,
      dateReportee: true,
    },
  });
  const slaCount = slaCandidates.filter(
    (row) =>
      computeParcelSlaStatus(
        {
          status: row.status as ColisStatus,
          ville: row.ville,
          date_creation: row.dateCreation,
          retard: row.retard,
          date_reportee: row.dateReportee ?? undefined,
        },
        villes
      ).isOverdue
  ).length;

  const counts: ColisQuickCounts = {
    all: total,
    nouveau: byStatus.get("Nouveau")?.count ?? 0,
    ramassage: countStatuses(["Attente De Ramassage", "Ramassé"]),
    entrepot: countStatuses(["Entrepôt", "Préparé", "Expédié", "Reçu par agence"]),
    encours: countStatuses(["En cours de livraison", "Reçu livreur"]),
    reporte: countStatuses(["Reporté", "Injoignable", "Pas de réponse"]),
    livres: byStatus.get("Livré")?.count ?? 0,
    retours: countStatuses(RETOURS_STATUSES),
    sla: slaCount,
  };

  return {
    counts,
    kpis: {
      total,
      enCours: countStatuses(KPI_EN_COURS_STATUSES),
      livres: counts.livres,
      echoues: countStatuses(KPI_ECHOUE_STATUSES),
      retours: counts.retours,
      retardsSla: slaCount,
      totalCod: Math.round(totalCod * 100) / 100,
      deliveredCod: Math.round(priceStatuses(["Livré"]) * 100) / 100,
    },
  };
}

export async function getColisByIdOrCodeInternal(
  idOrCode: string
): Promise<ColisRecord | null> {
  const trimmed = typeof idOrCode === "string" ? idOrCode.trim() : "";
  if (!trimmed) return null;
  const row = await prisma.colis.findFirst({
    where: {
      OR: [
        { id: trimmed },
        { codeSuivi: { equals: trimmed, mode: "insensitive" } },
      ],
    },
    include: colisInclude,
  });
  return row ? toColisRecord(row) : null;
}

export async function getColisByCodesInternal(
  codes: readonly string[]
): Promise<ColisRecord[]> {
  const normalized: string[] = [];
  for (const code of codes) {
    if (typeof code !== "string") continue;
    const upper = code.trim().toUpperCase();
    if (upper && !normalized.includes(upper)) normalized.push(upper);
  }
  if (normalized.length === 0) return [];
  const lower = normalized.map((code) => code.toLowerCase());
  const rows = await prisma.colis.findMany({
    where: {
      OR: [
        { codeSuivi: { in: normalized } },
        { codeSuivi: { in: lower } },
      ],
    },
    include: colisInclude,
  });
  const byCode = new Map<string, ColisRecord>();
  for (const row of rows) {
    const mapped = toColisRecord(row);
    byCode.set(mapped.code_suivi.trim().toUpperCase(), mapped);
  }
  return normalized
    .map((code) => byCode.get(code))
    .filter((record): record is ColisRecord => Boolean(record));
}

export async function getScopedColisByIdOrCode(
  actor: EffectiveActor | null,
  idOrCode: string,
  villes: VilleConfig[]
): Promise<ColisRecord | null> {
  const trimmed = typeof idOrCode === "string" ? idOrCode.trim() : "";
  if (!trimmed) return null;
  const scope = await getColisScopeWhere(actor, villes);
  const row = await prisma.colis.findFirst({
    where: {
      AND: [
        ...(scope ? [scope] : []),
        {
          OR: [
            { id: trimmed },
            { codeSuivi: { equals: trimmed, mode: "insensitive" } },
          ],
        },
      ],
    },
    include: colisInclude,
  });
  return row ? toColisRecord(row) : null;
}

export async function trackingCodeExists(code: string): Promise<boolean> {
  const row = await prisma.colis.findFirst({
    where: { codeSuivi: { equals: code.trim(), mode: "insensitive" } },
    select: { id: true },
  });
  return Boolean(row);
}

export async function countColisRecords(): Promise<number> {
  return prisma.colis.count();
}

export function isTerminalColisStatus(status: ColisStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export type { ColisWithRelations };
