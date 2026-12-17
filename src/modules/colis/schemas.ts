import { z } from "zod";
import {
  idSchema,
  moneyAmountSchema,
  normalizeSearchParams,
  phoneSchema,
  type RawSearchParams,
} from "@/lib/validation";
import type {
  ColisDateType,
  ColisListQuery,
  ColisSortDirection,
  ColisSortField,
  ColisStatus,
  ColisTriFilter,
  NormalizedColisListQuery,
  QuickColisTab,
} from "./types";

export const COLIS_STATUS_VALUES = [
  "Nouveau",
  "Attente De Ramassage",
  "Ramassé",
  "Préparé",
  "Entrepôt",
  "Expédié",
  "Reçu par agence",
  "Reçu livreur",
  "En cours de livraison",
  "Livré",
  "Reporté",
  "Pas de réponse",
  "Injoignable",
  "Refusé",
  "Annulé",
  "Retour en transit",
  "Retour expédié",
  "Retourné à l'agence",
  "Retourné à l'agence Principale",
  "Retourné",
] as const satisfies readonly ColisStatus[];

export const QUICK_COLIS_TABS = [
  "all",
  "nouveau",
  "ramassage",
  "entrepot",
  "encours",
  "reporte",
  "livres",
  "retours",
  "sla",
] as const satisfies readonly QuickColisTab[];

export const COLIS_SORT_FIELDS = [
  "recent",
  "date_creation",
  "date_modification",
  "date_livraison",
  "code_suivi",
  "destinataire",
  "client",
  "boutique",
  "ville",
  "prix",
  "status",
  "livreur",
] as const satisfies readonly ColisSortField[];

export const COLIS_DATE_TYPES = [
  "date_creation",
  "date_modification",
  "date_livraison",
] as const satisfies readonly ColisDateType[];

export const COLIS_TRI_FILTERS = [
  "Tous",
  "Oui",
  "Non",
] as const satisfies readonly ColisTriFilter[];

export const COLIS_PAGE_SIZES = [10, 20, 25, 50] as const;
export const DEFAULT_COLIS_PAGE_SIZE = 10;
export const MAX_COLIS_PAGE_SIZE = 100;
export const DEFAULT_COLIS_SORT: ColisSortField = "recent";
export const DEFAULT_COLIS_DIRECTION: ColisSortDirection = "desc";

export const BULK_COLIS_STATUSES: ColisStatus[] = [
  "Nouveau",
  "Attente De Ramassage",
  "Ramassé",
  "Entrepôt",
  "Préparé",
  "Expédié",
  "Reçu par agence",
  "Reçu livreur",
  "En cours de livraison",
  "Livré",
  "Reporté",
  "Injoignable",
  "Pas de réponse",
  "Refusé",
  "Annulé",
  "Retourné",
];

export const PARCEL_EVENT_CHANNELS = [
  "Web",
  "Mobile",
  "Scanner",
  "API",
  "Portail Suivi",
] as const;

const STATUS_SET: ReadonlySet<string> = new Set(COLIS_STATUS_VALUES);
const QUICK_TAB_SET: ReadonlySet<string> = new Set(QUICK_COLIS_TABS);
const SORT_FIELD_SET: ReadonlySet<string> = new Set(COLIS_SORT_FIELDS);
const DATE_TYPE_SET: ReadonlySet<string> = new Set(COLIS_DATE_TYPES);

function emptyToUndefined(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return value;
}

function optionalTrimmed(maxLength: number, label = "Valeur") {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .max(maxLength, `${label} trop long (max ${maxLength})`)
      .transform((value) => value.trim())
      .optional()
  );
}

function requiredTrimmed(maxLength: number, label: string) {
  return z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z
      .string({ error: `${label} requis` })
      .min(1, `${label} requis`)
      .max(maxLength, `${label} trop long (max ${maxLength})`)
  );
}

function formBoolean(defaultValue = false) {
  return z.preprocess((value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
      const lowered = value.trim().toLowerCase();
      if (["on", "true", "1", "oui", "yes"].includes(lowered)) return true;
      if (["off", "false", "0", "non", "no", ""].includes(lowered)) return false;
    }
    return defaultValue;
  }, z.boolean({ error: "Valeur booléenne invalide" }));
}

function optionalFormBoolean() {
  return z.preprocess((value) => {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
      const lowered = value.trim().toLowerCase();
      if (["on", "true", "1", "oui", "yes"].includes(lowered)) return true;
      if (["off", "false", "0", "non", "no"].includes(lowered)) return false;
    }
    return value;
  }, z.boolean({ error: "Valeur booléenne invalide" }).optional());
}

function optionalMoney() {
  return z.preprocess(
    (value) =>
      value === undefined || value === null || value === "" ? undefined : value,
    moneyAmountSchema.optional()
  );
}

function optionalPhone() {
  return z.preprocess(
    (value) =>
      value === undefined || value === null || value === "" ? undefined : value,
    phoneSchema.optional()
  );
}

function optionalDateString(label = "Date") {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} invalide (format AAAA-MM-JJ)`)
      .refine((value) => {
        const parsed = new Date(`${value}T00:00:00Z`);
        return (
          !Number.isNaN(parsed.getTime()) &&
          parsed.toISOString().slice(0, 10) === value
        );
      }, `${label} invalide`)
      .optional()
  );
}

function optionalImageDataUrl(label: string, maxLength = 600_000) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .max(maxLength, `${label} trop volumineuse`)
      .refine(
        (value) =>
          /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/.test(value),
        `${label} invalide (image PNG, JPEG ou WebP requise)`
      )
      .optional()
  );
}

const colisTypeSchema = z.enum(["Normal", "Stock", "Échange"], {
  error: "Type de colis invalide",
});

const codeSuiviSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .min(3, "Code de suivi trop court")
    .max(64, "Code de suivi trop long")
    .regex(/^[A-Za-z0-9_-]+$/, "Code de suivi invalide")
    .transform((value) => value.toUpperCase())
    .optional()
);

export const createColisSchema = z.object({
  code_suivi: codeSuiviSchema,
  destinataire: requiredTrimmed(200, "Destinataire"),
  telephone: phoneSchema,
  ville: requiredTrimmed(120, "Ville"),
  adresse: requiredTrimmed(500, "Adresse"),
  prix: moneyAmountSchema,
  nature_produit: optionalTrimmed(300, "Nature du produit"),
  boutique: optionalTrimmed(200, "Boutique"),
  client: optionalTrimmed(200, "Client"),
  agence_ramassage: optionalTrimmed(200, "Agence de ramassage"),
  type_colis: colisTypeSchema.optional(),
  fragile: formBoolean(false),
  emballage: formBoolean(false),
  emballageId: optionalTrimmed(128, "Emballage"),
  echange: formBoolean(false),
  ouverture: formBoolean(false),
  essayage: formBoolean(false),
  remarque: optionalTrimmed(1000, "Remarque"),
  stockId: optionalTrimmed(128, "Produit stock"),
  stockVariationId: optionalTrimmed(128, "Variante stock"),
  frais_fragile: optionalMoney(),
  frais_emballage: optionalMoney(),
});

export const updateColisSchema = z.object({
  destinataire: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z
      .string()
      .min(1, "Destinataire requis")
      .max(200, "Destinataire trop long")
      .optional()
  ),
  telephone: optionalPhone(),
  ville: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.string().min(1, "Ville requise").max(120, "Ville trop longue").optional()
  ),
  adresse: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.string().min(1, "Adresse requise").max(500, "Adresse trop longue").optional()
  ),
  boutique: optionalTrimmed(200, "Boutique"),
  prix: optionalMoney(),
  nature_produit: optionalTrimmed(300, "Nature du produit"),
  remarque: optionalTrimmed(1000, "Remarque"),
  fragile: optionalFormBoolean(),
  emballage: optionalFormBoolean(),
  echange: optionalFormBoolean(),
  ouverture: optionalFormBoolean(),
  essayage: optionalFormBoolean(),
  type_colis: colisTypeSchema.optional(),
});

export const colisUpdateActionSchema = updateColisSchema.extend({ id: idSchema });

export const colisIdFormSchema = z.object({ id: idSchema });

export const colisStatusUpdateSchema = z.object({
  status: z.enum(COLIS_STATUS_VALUES, { error: "Statut invalide" }),
  note: optionalTrimmed(1000, "Note"),
  reasonCode: optionalTrimmed(500, "Motif"),
  motif_report: optionalTrimmed(500, "Motif de report"),
  date_reportee: optionalDateString("Date reportée"),
  proofImageDataUrl: optionalImageDataUrl("Preuve photo"),
  signatureDataUrl: optionalImageDataUrl("Signature"),
  channel: z.enum(PARCEL_EVENT_CHANNELS).optional(),
  allowOverride: optionalFormBoolean(),
});

export const colisStatusActionSchema = colisStatusUpdateSchema.extend({
  id: idSchema,
});

const bulkIdsSchema = z.preprocess(
  (value) => {
    if (Array.isArray(value)) {
      return value
        .map((entry) =>
          typeof entry === "string" ? entry.trim() : String(entry ?? "").trim()
        )
        .filter(Boolean);
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith("[")) {
        try {
          const parsed: unknown = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed
              .map((entry) => String(entry ?? "").trim())
              .filter(Boolean);
          }
        } catch {
          // fall through to comma splitting
        }
      }
      return trimmed
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    }
    return value;
  },
  z
    .array(z.string().trim().min(1).max(128))
    .min(1, "Sélection de colis requise")
    .max(500, "Trop de colis sélectionnés (max 500)")
);

export const colisBulkStatusSchema = z.object({
  ids: bulkIdsSchema,
  status: z.enum(COLIS_STATUS_VALUES, { error: "Statut invalide" }),
  note: optionalTrimmed(1000, "Note"),
});

export const colisMessageSchema = z.object({
  id: idSchema,
  text: requiredTrimmed(2000, "Message"),
});

export const colisCsvOptionsSchema = z.object({
  client: optionalTrimmed(200, "Client"),
  boutique: optionalTrimmed(200, "Boutique"),
});

export const colisCsvImportSchema = z.object({
  csvText: z
    .string({ error: "Contenu CSV requis" })
    .trim()
    .min(1, "Contenu CSV requis")
    .max(1_000_000, "Fichier CSV trop volumineux (max 1 Mo)"),
  client: optionalTrimmed(200, "Client"),
  boutique: optionalTrimmed(200, "Boutique"),
});

const formPhoneSchema = z
  .string()
  .trim()
  .min(1, "Téléphone requis")
  .refine((value) => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 9 && digits.length <= 15;
  }, "Numéro de téléphone invalide");

const formPriceSchema = z
  .number({ error: "Montant invalide" })
  .finite("Montant invalide")
  .min(0, "Le montant doit être positif");

export const colisCreateFormSchema = z.object({
  code_suivi: z
    .string()
    .trim()
    .max(64, "Code de suivi trop long")
    .refine(
      (value) => value === "" || /^[A-Za-z0-9_-]+$/.test(value),
      "Code de suivi invalide"
    ),
  destinataire: z.string().trim().min(1, "Destinataire requis").max(200, "Destinataire trop long"),
  telephone: formPhoneSchema,
  ville: z.string().trim().min(1, "Ville requise").max(120, "Ville trop longue"),
  adresse: z.string().trim().min(1, "Adresse requise").max(500, "Adresse trop longue"),
  prix: formPriceSchema,
  nature_produit: z.string().trim().max(300, "Nature du produit trop longue"),
  client: z.string().trim().max(200),
  boutique: z.string().trim().max(200),
  agence_ramassage: z.string().trim().max(200),
  type_colis: colisTypeSchema,
  echange: z.boolean(),
  fragile: z.boolean(),
  emballage: z.boolean(),
  emballageId: z.string().trim().max(128),
  ouverture: z.boolean(),
  essayage: z.boolean(),
  remarque: z.string().trim().max(1000, "Remarque trop longue"),
  stockId: z.string().trim().max(128),
  stockVariationId: z.string().trim().max(128),
});

export const colisEditFormSchema = z.object({
  destinataire: z.string().trim().min(1, "Destinataire requis").max(200, "Destinataire trop long"),
  telephone: formPhoneSchema,
  ville: z.string().trim().min(1, "Ville requise").max(120, "Ville trop longue"),
  adresse: z.string().trim().min(1, "Adresse requise").max(500, "Adresse trop longue"),
  boutique: z.string().trim().max(200),
  prix: formPriceSchema.optional(),
  nature_produit: z.string().trim().max(300, "Nature du produit trop longue"),
  remarque: z.string().trim().max(1000, "Remarque trop longue"),
  fragile: z.boolean(),
  emballage: z.boolean(),
  ouverture: z.boolean(),
  essayage: z.boolean(),
  type_colis: colisTypeSchema,
});

export type ColisCreateFormValues = z.output<typeof colisCreateFormSchema>;
export type ColisEditFormValues = z.output<typeof colisEditFormSchema>;
export type ColisCreateSchemaValues = z.output<typeof createColisSchema>;
export type ColisUpdateSchemaValues = z.output<typeof updateColisSchema>;
export type ColisStatusUpdateSchemaValues = z.output<typeof colisStatusUpdateSchema>;

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isInteger(numeric) || numeric < 1) return fallback;
  if (max !== undefined && numeric > max) return max;
  return numeric;
}

function parseDirection(value: unknown): ColisSortDirection {
  return value === "asc" ? "asc" : DEFAULT_COLIS_DIRECTION;
}

function parseDateType(value: unknown): ColisDateType {
  if (typeof value === "string" && DATE_TYPE_SET.has(value)) return value as ColisDateType;
  return "date_creation";
}

function parseTri(value: unknown): ColisTriFilter {
  return value === "Oui" || value === "Non" ? value : "Tous";
}

function parseDateParam(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== trimmed
  ) {
    return undefined;
  }
  return trimmed;
}

function parseFilterString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "Tous" || trimmed === "Toutes" || trimmed === "__all__") {
    return undefined;
  }
  return trimmed.slice(0, 200);
}

type ColisListQueryInput = { [K in keyof ColisListQuery]?: unknown };

function trimOptional(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function normalizeColisListQuery(
  query: ColisListQueryInput = {}
): NormalizedColisListQuery {
  const rawQSource = query.q ?? query.search;
  const rawQ = typeof rawQSource === "string" ? rawQSource.trim().slice(0, 120) : "";
  const rawClient = trimOptional(query.client ?? query.vendeur);
  const rawVille = trimOptional(query.ville);
  const rawBoutique = trimOptional(query.boutique);
  const rawLivreur = trimOptional(query.livreur);
  const dateFrom = parseDateParam(query.dateFrom ?? query.date_from);
  const dateTo = parseDateParam(query.dateTo ?? query.date_to);
  const pageSize = parsePositiveInt(
    query.pageSize,
    DEFAULT_COLIS_PAGE_SIZE,
    MAX_COLIS_PAGE_SIZE
  );

  return {
    ...(rawQ ? { q: rawQ } : {}),
    status:
      typeof query.status === "string" && STATUS_SET.has(query.status)
        ? (query.status as ColisStatus)
        : "Tous",
    quickTab:
      typeof query.quickTab === "string" && QUICK_TAB_SET.has(query.quickTab)
        ? (query.quickTab as QuickColisTab)
        : "all",
    ...(parseFilterString(rawVille) ? { ville: parseFilterString(rawVille) } : {}),
    ...(parseFilterString(rawClient) ? { client: parseFilterString(rawClient) } : {}),
    ...(parseFilterString(rawBoutique) ? { boutique: parseFilterString(rawBoutique) } : {}),
    ...(parseFilterString(rawLivreur) ? { livreur: parseFilterString(rawLivreur) } : {}),
    dateType: parseDateType(query.dateType),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
    retard: parseTri(query.retard),
    sla: parseTri(query.sla),
    page: parsePositiveInt(query.page, 1),
    pageSize,
    sort:
      typeof query.sort === "string" && SORT_FIELD_SET.has(query.sort)
        ? (query.sort as ColisSortField)
        : DEFAULT_COLIS_SORT,
    direction: parseDirection(query.direction),
  };
}

export function parseColisListQuery(
  params: RawSearchParams | URLSearchParams
): NormalizedColisListQuery {
  const raw = normalizeSearchParams(params);
  return normalizeColisListQuery({
    q: raw.q ?? raw.search,
    status: raw.status,
    quickTab: raw.quickTab ?? raw.quick_tab ?? raw.tab,
    ville: raw.ville,
    client: raw.client ?? raw.vendeur,
    boutique: raw.boutique,
    livreur: raw.livreur,
    dateType: raw.dateType ?? raw.date_type,
    dateFrom: raw.dateFrom ?? raw.date_from,
    dateTo: raw.dateTo ?? raw.date_to,
    retard: raw.retard,
    sla: raw.sla,
    page: raw.page,
    pageSize: raw.pageSize ?? raw.page_size,
    sort: raw.sort,
    direction: raw.direction,
  });
}

export function buildColisQueryParams(
  query: NormalizedColisListQuery
): Record<string, string | undefined> {
  return {
    ...(query.q ? { q: query.q } : {}),
    ...(query.status !== "Tous" ? { status: query.status } : {}),
    ...(query.quickTab !== "all" ? { quickTab: query.quickTab } : {}),
    ...(query.ville ? { ville: query.ville } : {}),
    ...(query.client ? { client: query.client } : {}),
    ...(query.boutique ? { boutique: query.boutique } : {}),
    ...(query.livreur ? { livreur: query.livreur } : {}),
    ...(query.dateType !== "date_creation" ? { dateType: query.dateType } : {}),
    ...(query.dateFrom ? { dateFrom: query.dateFrom } : {}),
    ...(query.dateTo ? { dateTo: query.dateTo } : {}),
    ...(query.retard !== "Tous" ? { retard: query.retard } : {}),
    ...(query.sla !== "Tous" ? { sla: query.sla } : {}),
    ...(query.sort !== DEFAULT_COLIS_SORT ? { sort: query.sort } : {}),
    ...(query.direction !== DEFAULT_COLIS_DIRECTION ? { direction: query.direction } : {}),
    ...(query.pageSize !== DEFAULT_COLIS_PAGE_SIZE
      ? { pageSize: String(query.pageSize) }
      : {}),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}
