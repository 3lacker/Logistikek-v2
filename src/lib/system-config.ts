import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import type { EmballageConfig, SystemConfig, VilleConfig } from "@/lib/types";
import {
  DEFAULT_EMBALLAGES,
  DEFAULT_SYSTEM_CONFIG,
  DEFAULT_VILLES,
} from "@/lib/system-config-defaults";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function normalizeSystemConfig(raw: unknown): SystemConfig {
  if (!isRecord(raw)) return { ...DEFAULT_SYSTEM_CONFIG };
  const base = DEFAULT_SYSTEM_CONFIG;
  return {
    companyName: nonEmptyString(raw.companyName) ?? base.companyName,
    companyActivity: nonEmptyString(raw.companyActivity),
    legalDisclaimer: nonEmptyString(raw.legalDisclaimer),
    logoDataUrl: nonEmptyString(raw.logoDataUrl),
    supportEmail: nonEmptyString(raw.supportEmail) ?? base.supportEmail,
    address: nonEmptyString(raw.address) ?? base.address,
    supportPhone: nonEmptyString(raw.supportPhone) ?? base.supportPhone,
    website: nonEmptyString(raw.website) ?? base.website,
    whatsapp: nonEmptyString(raw.whatsapp) ?? base.whatsapp,
    instagram: nonEmptyString(raw.instagram) ?? base.instagram,
    facebook: nonEmptyString(raw.facebook) ?? base.facebook,
    twitter: nonEmptyString(raw.twitter),
    youtube: nonEmptyString(raw.youtube),
    ramadanStart: nonEmptyString(raw.ramadanStart) ?? base.ramadanStart,
    ramadanEnd: nonEmptyString(raw.ramadanEnd) ?? base.ramadanEnd,
    defaultCommission:
      typeof raw.defaultCommission === "number" && Number.isFinite(raw.defaultCommission)
        ? raw.defaultCommission
        : base.defaultCommission,
    maxNoResponseAttempts:
      typeof raw.maxNoResponseAttempts === "number" &&
      Number.isFinite(raw.maxNoResponseAttempts) &&
      raw.maxNoResponseAttempts >= 1
        ? Math.floor(raw.maxNoResponseAttempts)
        : base.maxNoResponseAttempts,
    factureLivreurConfig: base.factureLivreurConfig,
    requireDeliveryProof:
      typeof raw.requireDeliveryProof === "boolean"
        ? raw.requireDeliveryProof
        : base.requireDeliveryProof,
    requireDeliverySignature:
      typeof raw.requireDeliverySignature === "boolean"
        ? raw.requireDeliverySignature
        : base.requireDeliverySignature,
    requireDeliveryOtp:
      typeof raw.requireDeliveryOtp === "boolean"
        ? raw.requireDeliveryOtp
        : base.requireDeliveryOtp,
  };
}

function normalizeVille(raw: unknown): VilleConfig | null {
  if (!isRecord(raw)) return null;
  const ville = nonEmptyString(raw.ville);
  if (!ville) return null;
  return {
    id: nonEmptyString(raw.id) ?? `v-${ville}`,
    ville,
    region: nonEmptyString(raw.region) ?? "",
    ...(nonEmptyString(raw.hubAgence) ? { hubAgence: nonEmptyString(raw.hubAgence) } : {}),
    ...(Array.isArray(raw.agences)
      ? { agences: raw.agences.filter((item): item is string => typeof item === "string") }
      : {}),
    prixLivraison:
      typeof raw.prixLivraison === "number" && Number.isFinite(raw.prixLivraison)
        ? raw.prixLivraison
        : 0,
    prixRetour:
      typeof raw.prixRetour === "number" && Number.isFinite(raw.prixRetour)
        ? raw.prixRetour
        : 0,
    ...(typeof raw.prixAnnulation === "number" ? { prixAnnulation: raw.prixAnnulation } : {}),
    delaiHeures:
      typeof raw.delaiHeures === "number" && Number.isFinite(raw.delaiHeures)
        ? raw.delaiHeures
        : 24,
    ...(typeof raw.tarifConfigured === "boolean"
      ? { tarifConfigured: raw.tarifConfigured }
      : {}),
    active: raw.active !== false,
  };
}

function normalizeEmballage(raw: unknown): EmballageConfig | null {
  if (!isRecord(raw)) return null;
  const nom = nonEmptyString(raw.nom);
  if (!nom) return null;
  return {
    id: nonEmptyString(raw.id) ?? `emb-${nom}`,
    nom,
    dimensions: nonEmptyString(raw.dimensions) ?? "",
    prix: typeof raw.prix === "number" && Number.isFinite(raw.prix) ? raw.prix : 0,
    stock: typeof raw.stock === "number" && Number.isFinite(raw.stock) ? raw.stock : 0,
    ...(nonEmptyString(raw.imageDataUrl) ? { imageDataUrl: nonEmptyString(raw.imageDataUrl) } : {}),
    active: raw.active !== false,
  };
}

async function readConfigRow() {
  return prisma.systemConfiguration.findUnique({ where: { id: "default" } });
}

export async function getSystemConfig(): Promise<SystemConfig> {
  const row = await readConfigRow();
  if (!row) return { ...DEFAULT_SYSTEM_CONFIG };
  return normalizeSystemConfig(parseJson(row.systemConfig));
}

async function getVillesUncached(): Promise<VilleConfig[]> {
  const row = await readConfigRow();
  const parsed = row ? parseJson(row.villes) : null;
  if (Array.isArray(parsed)) {
    const villes = parsed
      .map(normalizeVille)
      .filter((item): item is VilleConfig => Boolean(item));
    if (villes.length > 0) return villes;
  }
  return DEFAULT_VILLES.map((ville) => ({ ...ville }));
}

const getVillesCached = unstable_cache(
  getVillesUncached,
  ["system-villes"],
  { revalidate: 300, tags: ["system-config", "colis-lookups"] }
);

export async function getVilles(): Promise<VilleConfig[]> {
  try {
    return await getVillesCached();
  } catch {
    return getVillesUncached();
  }
}

export async function getEmballages(): Promise<EmballageConfig[]> {
  const row = await readConfigRow();
  const parsed = row ? parseJson(row.emballages) : null;
  if (Array.isArray(parsed)) {
    const emballages = parsed
      .map(normalizeEmballage)
      .filter((item): item is EmballageConfig => Boolean(item));
    if (emballages.length > 0) return emballages;
  }
  return DEFAULT_EMBALLAGES.map((emballage) => ({ ...emballage }));
}
