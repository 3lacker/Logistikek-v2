import type { Prisma, ProductStock } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { resolveHubAgenceForVille } from "@/lib/business/colis-rules";
import { getEmballages } from "@/lib/system-config";
import type { VilleConfig } from "@/lib/types";
import type { EffectiveActor } from "@/core/authorization/types";
import type {
  AgenceOption,
  BoutiqueOption,
  ClientOption,
  ColisFilterOptions,
  ColisFormOptions,
  StockOption,
  StockVariationOption,
  VilleOption,
} from "../types";
import {
  getColisScopeWhere,
  resolveAgentZoneMatches,
} from "./prisma-scopes";

function mapVilleOption(ville: VilleConfig): VilleOption {
  return {
    id: ville.id,
    ville: ville.ville,
    region: ville.region,
    ...(ville.hubAgence !== undefined ? { hubAgence: ville.hubAgence } : {}),
    prixLivraison: ville.prixLivraison,
    prixRetour: ville.prixRetour,
    ...(ville.prixAnnulation !== undefined ? { prixAnnulation: ville.prixAnnulation } : {}),
    delaiHeures: ville.delaiHeures,
    ...(ville.tarifConfigured !== undefined ? { tarifConfigured: ville.tarifConfigured } : {}),
    active: ville.active,
  };
}

function cityFilters(cities: string[]): Prisma.StringFilter[] {
  return cities.map((city) => ({ equals: city, mode: "insensitive" as const }));
}

async function queryScopedClientsUncached(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<ClientOption[]> {
  if (!actor) return [];
  const where: Prisma.ClientAccountWhereInput = {};

  if (actor.role === "admin") {
    // all
  } else if (actor.role === "client" || actor.role === "client_user") {
    if (!actor.clientName) return [];
    where.nom = actor.clientName;
  } else if (actor.role === "agent") {
    const matches = await resolveAgentZoneMatches(actor.zone, villes);
    if (!matches.unrestricted) {
      if (matches.cities.length === 0) return [];
      where.OR = cityFilters(matches.cities).map((filter) => ({ ville: filter }));
    }
  } else if (actor.role === "agence") {
    if (!actor.agenceName) return [];
    const hubCities = villes
      .filter(
        (ville) =>
          resolveHubAgenceForVille(ville.ville, villes) === actor.agenceName ||
          ville.hubAgence === actor.agenceName
      )
      .map((ville) => ville.ville);
    where.OR = [
      { agenceName: actor.agenceName },
      ...(hubCities.length > 0
        ? cityFilters(hubCities).map((filter) => ({ ville: filter }))
        : []),
      {
        colis: {
          some: {
            OR: [
              { agence: actor.agenceName },
              { agenceRamassage: actor.agenceName },
            ],
          },
        },
      },
    ];
  } else {
    return [];
  }

  const rows = await prisma.clientAccount.findMany({
    where,
    select: { nom: true, ville: true, agenceName: true },
    orderBy: { nom: "asc" },
  });
  return rows
    .filter((row) => row.nom.trim() !== "")
    .map((row) => ({
      nom: row.nom,
      ...(row.ville ? { ville: row.ville } : {}),
      ...(row.agenceName ? { agence: row.agenceName } : {}),
    }));
}

const queryScopedClientsCached = unstable_cache(
  queryScopedClientsUncached,
  ["colis-scoped-clients"],
  { revalidate: 120, tags: ["colis-lookups"] }
);

export async function queryScopedClients(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<ClientOption[]> {
  try {
    return await queryScopedClientsCached(actor, villes);
  } catch {
    return queryScopedClientsUncached(actor, villes);
  }
}

async function queryScopedBoutiquesUncached(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<BoutiqueOption[]> {
  if (!actor) return [];

  if (actor.role === "livreur" || actor.role === "ramasseur") {
    const scope = await getColisScopeWhere(actor, villes);
    const where: Prisma.ColisWhereInput = {
      AND: [{ boutique: { not: "" } }, ...(scope ? [scope] : [])],
    };
    const rows = await prisma.colis.findMany({
      where,
      select: { boutique: true, clientName: true },
      distinct: ["boutique", "clientName"],
      orderBy: { boutique: "asc" },
    });
    return rows
      .filter((row) => row.boutique.trim() !== "" && row.clientName.trim() !== "")
      .map((row) => ({ nom: row.boutique, client: row.clientName }));
  }

  const where: Prisma.BoutiqueWhereInput = { nom: { not: "" } };
  if (actor.role === "admin") {
    // all
  } else if (actor.role === "client" || actor.role === "client_user") {
    if (!actor.clientName) return [];
    where.clientName = actor.clientName;
  } else if (actor.role === "agent") {
    const matches = await resolveAgentZoneMatches(actor.zone, villes);
    const scopedClients = await queryScopedClients(actor, villes);
    const clauses: Prisma.BoutiqueWhereInput[] = [];
    if (!matches.unrestricted && matches.cities.length > 0) {
      clauses.push(
        ...cityFilters(matches.cities).map((filter) => ({ ville: filter }))
      );
    }
    if (scopedClients.length > 0) {
      clauses.push({
        clientName: { in: scopedClients.map((client) => client.nom) },
      });
    }
    if (clauses.length === 0) return [];
    where.OR = clauses;
  } else if (actor.role === "agence") {
    const scopedClients = await queryScopedClients(actor, villes);
    if (scopedClients.length === 0) return [];
    where.clientName = { in: scopedClients.map((client) => client.nom) };
  } else {
    return [];
  }

  const rows = await prisma.boutique.findMany({
    where,
    select: { nom: true, clientName: true, ville: true },
    orderBy: { nom: "asc" },
  });
  return rows
    .filter((row) => row.nom.trim() !== "" && row.clientName.trim() !== "")
    .map((row) => ({
      nom: row.nom,
      client: row.clientName,
      ...(row.ville ? { ville: row.ville } : {}),
    }));
}

const queryScopedBoutiquesCached = unstable_cache(
  queryScopedBoutiquesUncached,
  ["colis-scoped-boutiques"],
  { revalidate: 120, tags: ["colis-lookups"] }
);

export async function queryScopedBoutiques(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<BoutiqueOption[]> {
  try {
    return await queryScopedBoutiquesCached(actor, villes);
  } catch {
    return queryScopedBoutiquesUncached(actor, villes);
  }
}

export interface LivreurOptionRecord {
  nom: string;
  agence?: string;
  region?: string;
}

async function queryScopedLivreursUncached(
  actor: EffectiveActor | null,
  _villes: VilleConfig[]
): Promise<LivreurOptionRecord[]> {
  if (!actor) return [];
  const where: Prisma.LivreurWhereInput = { nom: { not: "" } };

  if (actor.role === "admin") {
    // all
  } else if (actor.role === "agent") {
    const matches = await resolveAgentZoneMatches(actor.zone, _villes);
    if (!matches.unrestricted) {
      const clauses: Prisma.LivreurWhereInput[] = [];
      if (matches.agencies.length > 0) {
        clauses.push({ agenceName: { in: matches.agencies } });
      }
      if (matches.regions.length > 0) {
        clauses.push({ region: { in: matches.regions } });
      }
      if (clauses.length === 0) return [];
      where.OR = clauses;
    }
  } else if (actor.role === "agence") {
    if (!actor.agenceName) return [];
    where.agenceName = actor.agenceName;
  } else if (actor.role === "livreur") {
    if (!actor.livreurName) return [];
    where.nom = actor.livreurName;
  } else {
    return [];
  }

  const rows = await prisma.livreur.findMany({
    where,
    select: { nom: true, agenceName: true, region: true },
    orderBy: { nom: "asc" },
  });
  return rows
    .filter((row) => row.nom.trim() !== "")
    .map((row) => ({
      nom: row.nom,
      ...(row.agenceName ? { agence: row.agenceName } : {}),
      ...(row.region ? { region: row.region } : {}),
    }));
}

const queryScopedLivreursCached = unstable_cache(
  queryScopedLivreursUncached,
  ["colis-scoped-livreurs"],
  { revalidate: 120, tags: ["colis-lookups"] }
);

export async function queryScopedLivreurs(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<LivreurOptionRecord[]> {
  try {
    return await queryScopedLivreursCached(actor, villes);
  } catch {
    return queryScopedLivreursUncached(actor, villes);
  }
}

export async function queryScopedAgences(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<AgenceOption[]> {
  if (!actor) return [];
  const where: Prisma.AgenceWhereInput = { nom: { not: "" } };

  if (
    actor.role === "admin" ||
    actor.role === "client" ||
    actor.role === "client_user"
  ) {
    // all
  } else if (actor.role === "agence") {
    if (!actor.agenceName) return [];
    where.nom = actor.agenceName;
  } else if (actor.role === "agent") {
    const matches = await resolveAgentZoneMatches(actor.zone, villes);
    if (!matches.unrestricted) {
      const clauses: Prisma.AgenceWhereInput[] = [];
      if (matches.agencies.length > 0) {
        clauses.push({ nom: { in: matches.agencies } });
      }
      if (matches.regions.length > 0) {
        clauses.push({ region: { in: matches.regions } });
      }
      if (clauses.length === 0) return [];
      where.OR = clauses;
    }
  } else if (actor.role === "livreur" || actor.role === "ramasseur") {
    if (!actor.agenceName) return [];
    where.nom = actor.agenceName;
  } else {
    return [];
  }

  const rows = await prisma.agence.findMany({
    where,
    select: { nom: true, region: true },
    orderBy: { nom: "asc" },
  });
  return rows
    .filter((row) => row.nom.trim() !== "")
    .map((row) => ({
      nom: row.nom,
      ...(row.region ? { region: row.region } : {}),
    }));
}

function parseVariations(raw: string): StockVariationOption[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry): StockVariationOption | null => {
        if (!entry || typeof entry !== "object") return null;
        const item = entry as Record<string, unknown>;
        const id = typeof item.id === "string" ? item.id : "";
        if (!id) return null;
        return {
          id,
          label: typeof item.label === "string" ? item.label : "",
          sku: typeof item.sku === "string" ? item.sku : "",
          qte:
            typeof item.qte === "number" && Number.isFinite(item.qte) ? item.qte : 0,
        };
      })
      .filter((entry): entry is StockVariationOption => Boolean(entry));
  } catch {
    return [];
  }
}

function mapStockRow(row: ProductStock): StockOption {
  return {
    id: row.id,
    ref: row.sku,
    client: row.clientName,
    agence: row.boutiqueName,
    produit: row.nom,
    stock: row.quantite,
    en_cours: 0,
    livre: 0,
    prix: row.prixUnitaire,
    etat: row.etat,
    status: "Reçu",
    variations: parseVariations(row.variations),
  };
}

async function getAgencyClientNames(agenceName: string): Promise<string[]> {
  const clients = await prisma.clientAccount.findMany({
    where: {
      OR: [
        { agenceName },
        {
          colis: {
            some: { OR: [{ agence: agenceName }, { agenceRamassage: agenceName }] },
          },
        },
      ],
    },
    select: { nom: true },
  });
  return clients.map((client) => client.nom);
}

async function getStockScopeWhere(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<Prisma.ProductStockWhereInput | null | undefined> {
  if (!actor) return null;
  if (actor.role === "admin") return undefined;
  if (actor.role === "client" || actor.role === "client_user") {
    if (!actor.clientName) return null;
    return { clientName: actor.clientName };
  }
  if (actor.role === "agent") {
    const scopedClients = await queryScopedClients(actor, villes);
    const matches = await resolveAgentZoneMatches(actor.zone, villes);
    const clauses: Prisma.ProductStockWhereInput[] = [];
    if (scopedClients.length > 0) {
      clauses.push({ clientName: { in: scopedClients.map((client) => client.nom) } });
    }
    if (!matches.unrestricted) {
      for (const name of [...matches.cities, ...matches.agencies]) {
        clauses.push({ boutiqueName: { equals: name, mode: "insensitive" } });
      }
    }
    if (clauses.length === 0) return null;
    return { OR: clauses };
  }
  if (actor.role === "agence" || actor.role === "ramasseur") {
    if (!actor.agenceName) return null;
    const names = await getAgencyClientNames(actor.agenceName);
    return {
      OR: [
        ...(names.length > 0 ? [{ clientName: { in: names } }] : []),
        { boutiqueName: actor.agenceName },
      ],
    };
  }
  return null;
}

export async function queryScopedStocks(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<StockOption[]> {
  const where = await getStockScopeWhere(actor, villes);
  if (where === null) return [];
  const rows = await prisma.productStock.findMany({
    where,
    orderBy: { nom: "asc" },
  });
  return rows.map(mapStockRow);
}

export async function getScopedStockById(
  actor: EffectiveActor | null,
  stockId: string,
  villes: VilleConfig[]
): Promise<StockOption | null> {
  const safeId = typeof stockId === "string" ? stockId.trim() : "";
  if (!safeId) return null;
  const scope = await getStockScopeWhere(actor, villes);
  if (scope === null) return null;
  const row = await prisma.productStock.findFirst({
    where: { AND: [{ id: safeId }, ...(scope ? [scope] : [])] },
  });
  return row ? mapStockRow(row) : null;
}

export async function queryEmballageOptions(): Promise<
  { id: string; nom: string; dimensions: string; prix: number; active: boolean }[]
> {
  const emballages = await getEmballages();
  return emballages
    .filter((item) => item.active !== false)
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((item) => ({
      id: item.id,
      nom: item.nom,
      dimensions: item.dimensions,
      prix: item.prix,
      active: item.active !== false,
    }));
}

export async function queryColisFilterOptions(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<ColisFilterOptions> {
  const [clients, boutiques, livreurs] = await Promise.all([
    queryScopedClients(actor, villes),
    queryScopedBoutiques(actor, villes),
    queryScopedLivreurs(actor, villes),
  ]);
  return {
    villes: villes.map(mapVilleOption),
    clients: clients.map((client) => client.nom),
    boutiques: boutiques.map((boutique) => boutique.nom),
    livreurs: livreurs.map((livreur) => livreur.nom),
  };
}

export async function queryColisFormOptions(
  actor: EffectiveActor | null,
  villes: VilleConfig[]
): Promise<ColisFormOptions> {
  const [clients, boutiques, agences, stocks, emballages] = await Promise.all([
    queryScopedClients(actor, villes),
    queryScopedBoutiques(actor, villes),
    queryScopedAgences(actor, villes),
    queryScopedStocks(actor, villes),
    queryEmballageOptions(),
  ]);
  return {
    villes: villes.map(mapVilleOption),
    clients,
    boutiques,
    agences,
    stocks,
    emballages,
  };
}

