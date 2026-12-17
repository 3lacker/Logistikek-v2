import { randomUUID } from "node:crypto";
import type { ZodType } from "zod";
import type {
  ColisStatus,
  ParcelEvent,
  ParcelEventType,
  SystemConfig,
  VilleConfig,
} from "@/lib/types";
import type { EffectiveActor } from "@/core/authorization/types";
import {
  canCreateParcel,
  canEditParcelPrice,
  hasPermission,
  isAdministrativeActor,
} from "@/core/authorization/policy";
import { AuthorizationError } from "@/core/authorization/errors";
import {
  ALL_COLIS_STATUSES,
  computeParcelSlaStatus,
  DEFAULT_EMBALLAGE_FEE,
  DEFAULT_FRAGILE_FEE,
  getNoResponseDayReason,
  parseBulkParcelsCsv,
  resolveHubAgenceForVille,
} from "@/lib/business/colis-rules";
import { normalizePhone } from "@/lib/utils";
import { zodFieldErrors } from "@/lib/validation";
import { getSystemConfig, getVilles } from "@/lib/system-config";
import {
  canActorTransitionColisStatus,
  canEditColis,
  canEditColisInfo,
  getAllowedStatusesForActor,
} from "./permissions";
import {
  StockUnavailableError,
  countColisRecords,
  findBlacklistMatchForPhone,
  findBoutiqueByName,
  getColisByCodesInternal as repoGetColisByCodes,
  getColisByIdOrCodeInternal as repoGetColisByIdOrCode,
  getColisCountsAndKpis,
  getScopedColisByIdOrCode,
  getScopedStockById,
  insertColisRecord,
  insertColisRecordsBatch,
  isTerminalColisStatus,
  listActiveBlacklistEntriesForCheck,
  queryColis,
  queryColisFilterOptions,
  queryColisFormOptions,
  queryEmballageOptions,
  queryScopedAgences,
  queryScopedBoutiques,
  queryScopedClients,
  trackingCodeExists,
  updateColisRecordTransaction,
  updateColisRecordsTransaction,
  type ColisUpdateStockAction,
} from "./repository";
import {
  colisBulkStatusSchema,
  colisCsvOptionsSchema,
  colisStatusUpdateSchema,
  createColisSchema,
  normalizeColisListQuery,
  updateColisSchema,
} from "./schemas";
import type {
  ApplyParcelWorkflowUpdateInput,
  ApplyParcelWorkflowUpdateResult,
  ColisBulkStatusError,
  ColisBulkStatusResult,
  ColisCreateInput,
  ColisCsvImportResult,
  ColisCsvImportRowError,
  ColisCsvPreviewResult,
  ColisCsvPreviewRow,
  ColisDetailResult,
  ColisFilterOptions,
  ColisFormOptions,
  ColisListQuery,
  ColisListResult,
  ColisRecord,
  ColisStatusUpdateInput,
  ColisStatusUpdateResult,
  ColisUpdateInput,
  StockOption,
  StockVariationOption,
} from "./types";

export type ColisServiceErrorCode =
  | "not_found"
  | "validation"
  | "conflict"
  | "invalid_transition"
  | "stock";

export class ColisServiceError extends Error {
  readonly code: ColisServiceErrorCode;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    message: string,
    code: ColisServiceErrorCode = "validation",
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ColisServiceError";
    this.code = code;
    if (fieldErrors !== undefined) this.fieldErrors = fieldErrors;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function requireColisActor(
  actor: EffectiveActor | null | undefined,
  permission: "colis.view" | "colis.add" | "colis.edit"
): EffectiveActor {
  if (!actor) {
    throw new AuthorizationError("Authentification requise.", {
      status: 401,
      permission,
    });
  }
  if (!hasPermission(actor, permission)) {
    throw new AuthorizationError(`Permission requise : ${permission}.`, {
      status: 403,
      permission,
    });
  }
  return actor;
}

function parseInput<T extends ZodType>(schema: T, input: unknown): T["_output"] {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new ColisServiceError(
      "Veuillez corriger les champs invalidés.",
      "validation",
      zodFieldErrors(parsed.error)
    );
  }
  return parsed.data;
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatHistoryTimestamp(date: Date = new Date()): string {
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export interface BuildParcelEventInput {
  eventType: ParcelEventType;
  actorName: string;
  actorRole: ParcelEvent["actorRole"];
  fromStatus?: ColisStatus;
  toStatus?: ColisStatus;
  location?: string;
  channel?: ParcelEvent["channel"];
  reasonCode?: string;
  note?: string;
  proofImageDataUrl?: string;
  signatureDataUrl?: string;
  timestamp?: string;
}

export function buildParcelEvent(input: BuildParcelEventInput): ParcelEvent {
  return {
    id: `evt-${randomUUID()}`,
    timestamp: input.timestamp ?? formatHistoryTimestamp(),
    eventType: input.eventType,
    ...(input.fromStatus !== undefined ? { fromStatus: input.fromStatus } : {}),
    ...(input.toStatus !== undefined ? { toStatus: input.toStatus } : {}),
    actorName: input.actorName,
    actorRole: input.actorRole,
    ...(input.location ? { location: input.location } : {}),
    channel: input.channel ?? "Web",
    ...(input.reasonCode ? { reasonCode: input.reasonCode } : {}),
    ...(input.note ? { note: input.note } : {}),
    ...(input.proofImageDataUrl ? { proofImageDataUrl: input.proofImageDataUrl } : {}),
    ...(input.signatureDataUrl ? { signatureDataUrl: input.signatureDataUrl } : {}),
  };
}

interface ActorIdentity {
  name: string;
  role: ParcelEvent["actorRole"];
}

function resolveActorIdentity(actor: EffectiveActor): ActorIdentity {
  if (actor.role === "client" || actor.role === "client_user") {
    return { name: actor.clientName || actor.displayName, role: "Client" };
  }
  if (actor.role === "livreur") {
    return { name: actor.livreurName || actor.displayName, role: "Livreur" };
  }
  if (actor.role === "ramasseur") {
    return { name: actor.ramasseurName || actor.displayName, role: "Ramasseur" };
  }
  if (actor.role === "agence") {
    return { name: actor.agenceName || actor.displayName, role: "Agence" };
  }
  return { name: actor.displayName, role: "Admin" };
}

async function generateAutoTrackingCode(): Promise<string> {
  let sequence = 1001 + (await countColisRecords());
  let candidate = `CD00${sequence}`;
  while (await trackingCodeExists(candidate)) {
    sequence += 1;
    candidate = `CD00${sequence}`;
  }
  return candidate;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/* -------------------------------------------------------------------------- */
/* Reads                                                                      */
/* -------------------------------------------------------------------------- */

export async function listColis(
  actor: EffectiveActor | null | undefined,
  query: ColisListQuery = {}
): Promise<ColisListResult> {
  const authorized = requireColisActor(actor, "colis.view");
  const normalized = normalizeColisListQuery(query);
  const villes = await getVilles();

  const first = await queryColis(authorized, normalized, villes);
  const totalPages = Math.max(1, Math.ceil(first.total / normalized.pageSize));
  const page = Math.min(Math.max(1, normalized.page), totalPages);
  const result =
    page === normalized.page
      ? first
      : await queryColis(authorized, { ...normalized, page }, villes);

  const [{ counts, kpis }, options] = await Promise.all([
    getColisCountsAndKpis(authorized, villes),
    queryColisFilterOptions(authorized, villes),
  ]);

  return {
    items: result.items,
    total: result.total,
    page,
    pageSize: normalized.pageSize,
    totalPages,
    counts,
    kpis,
    options,
  };
}

export async function getColisDetail(
  actor: EffectiveActor | null | undefined,
  idOrCode: string
): Promise<ColisDetailResult | null> {
  const authorized = requireColisActor(actor, "colis.view");
  const villes = await getVilles();
  const colis = await getScopedColisByIdOrCode(authorized, idOrCode, villes);
  if (!colis) return null;

  return {
    colis,
    history: Array.isArray(colis.history) ? [...colis.history] : [],
    sla: computeParcelSlaStatus(colis, villes),
    allowedStatuses: getAllowedStatusesForActor(authorized, colis),
    canEditInfo: canEditColisInfo(authorized, colis),
    canChangeStatus: canEditColis(authorized),
    allowOverride: false,
  };
}

export async function getColisFormOptions(
  actor: EffectiveActor | null | undefined
): Promise<ColisFormOptions> {
  const authorized = requireColisActor(actor, "colis.view");
  const villes = await getVilles();
  return queryColisFormOptions(authorized, villes);
}

export async function getColisFilterOptions(
  actor: EffectiveActor | null | undefined
): Promise<ColisFilterOptions> {
  const authorized = requireColisActor(actor, "colis.view");
  const villes = await getVilles();
  return queryColisFilterOptions(authorized, villes);
}

export async function getColisByIdOrCodeInternal(
  idOrCode: string
): Promise<ColisRecord | null> {
  return repoGetColisByIdOrCode(idOrCode);
}

export async function getColisByCodesInternal(
  codes: string[]
): Promise<ColisRecord[]> {
  return repoGetColisByCodes(codes);
}

/* -------------------------------------------------------------------------- */
/* Create / edit                                                              */
/* -------------------------------------------------------------------------- */

interface CreateReferences {
  villes: VilleConfig[];
  resolvedClient: string;
  boutique: string;
  agenceRamassage: string;
  typeColis: "Normal" | "Stock" | "Échange";
  stock?: StockOption;
  variation?: StockVariationOption;
  selectedEmballagePrix?: number;
}

async function resolveCreateReferences(
  actor: EffectiveActor,
  parsed: ReturnType<typeof createColisSchema.parse>
): Promise<CreateReferences> {
  const villes = await getVilles();
  const cityMatch = villes.find(
    (ville) => ville.ville.toLowerCase() === parsed.ville.trim().toLowerCase()
  );
  if (!cityMatch) {
    throw new ColisServiceError(`Ville inconnue (${parsed.ville}).`, "validation", {
      ville: [`Ville inconnue (${parsed.ville}).`],
    });
  }

  const isClient = actor.role === "client" || actor.role === "client_user";
  let resolvedClient: string;
  if (isClient) {
    resolvedClient = actor.clientName ?? "";
    if (!resolvedClient) {
      throw new ColisServiceError("Client introuvable pour ce compte.", "validation", {
        client: ["Client introuvable."],
      });
    }
    const allowedClients = await queryScopedClients(actor, villes);
    if (!allowedClients.some((client) => client.nom === resolvedClient)) {
      throw new ColisServiceError("Client introuvable pour ce compte.", "validation", {
        client: ["Client introuvable."],
      });
    }
  } else if (actor.role === "agence") {
    const requested = parsed.client?.trim();
    if (!requested) {
      throw new ColisServiceError("Client requis.", "validation", {
        client: ["Client requis."],
      });
    }
    resolvedClient = requested;
    const allowedClients = await queryScopedClients(actor, villes);
    if (!allowedClients.some((client) => client.nom === resolvedClient)) {
      throw new AuthorizationError(
        "Ce client est en dehors du périmètre de votre agence.",
        { status: 403, permission: "colis.add" }
      );
    }
  } else {
    throw new AuthorizationError(
      "Seuls les clients et les agences autorisées peuvent créer un colis.",
      { status: 403, permission: "colis.add" }
    );
  }

  const scopedBoutiques = await queryScopedBoutiques(actor, villes);
  let boutique = parsed.boutique?.trim();
  if (boutique) {
    const known = await findBoutiqueByName(boutique);
    if (known) {
      if (known.client !== resolvedClient) {
        throw new ColisServiceError(
          "Cette boutique n’appartient pas au client sélectionné.",
          "validation",
          { boutique: ["Boutique non rattachée à ce client."] }
        );
      }
      boutique = known.nom;
    }
  } else {
    boutique = scopedBoutiques.find((item) => item.client === resolvedClient)?.nom ?? "";
  }

  let agenceRamassage = parsed.agence_ramassage?.trim();
  if (actor.role === "agence") {
    if (!actor.agenceName) {
      throw new AuthorizationError("Agence introuvable pour ce compte.", {
        status: 403,
        permission: "colis.add",
      });
    }
    agenceRamassage = actor.agenceName;
  }
  if (!agenceRamassage) {
    agenceRamassage = resolveHubAgenceForVille(cityMatch.ville, villes);
  } else {
    const agences = await queryScopedAgences(actor, villes);
    if (!agences.some((agence) => agence.nom === agenceRamassage)) {
      throw new ColisServiceError("Agence de ramassage invalide.", "validation", {
        agence_ramassage: ["Agence de ramassage invalide."],
      });
    }
  }

  const typeColis: "Normal" | "Stock" | "Échange" =
    parsed.type_colis === "Échange" || parsed.echange
      ? "Échange"
      : parsed.type_colis === "Stock"
        ? "Stock"
        : "Normal";
  const stocks: {
    stock?: StockOption;
    variation?: StockVariationOption;
  } = {};
  if (typeColis === "Stock" && parsed.stockId) {
    const foundStock = await getScopedStockById(actor, parsed.stockId, villes);
    if (!foundStock) {
      throw new ColisServiceError(
        "Produit stock introuvable ou hors périmètre.",
        "validation",
        { stockId: ["Produit stock introuvable ou hors périmètre."] }
      );
    }
    if (foundStock.etat === "Archivé") {
      throw new ColisServiceError("Ce produit stock est archivé.", "validation", {
        stockId: ["Produit stock archivé."],
      });
    }
    if (foundStock.stock <= 0) {
      throw new ColisServiceError("Stock insuffisant pour ce produit.", "validation", {
        stockId: ["Stock insuffisant."],
      });
    }
    if (foundStock.variations.length > 0) {
      if (!parsed.stockVariationId) {
        throw new ColisServiceError("Variante stock requise.", "validation", {
          stockVariationId: ["Sélectionnez une variante."],
        });
      }
      const variation = foundStock.variations.find(
        (item) => item.id === parsed.stockVariationId
      );
      if (!variation) {
        throw new ColisServiceError("Variante stock invalide.", "validation", {
          stockVariationId: ["Variante introuvable."],
        });
      }
      if (variation.qte <= 0) {
        throw new ColisServiceError("Variante en rupture de stock.", "validation", {
          stockVariationId: ["Variante en rupture de stock."],
        });
      }
      stocks.variation = variation;
    } else if (parsed.stockVariationId) {
      throw new ColisServiceError("Variante stock invalide.", "validation", {
        stockVariationId: ["Variante invalide."],
      });
    }
    stocks.stock = foundStock;
  }

  let selectedEmballagePrix: number | undefined;
  if (parsed.emballage && parsed.emballageId) {
    const emballages = await queryEmballageOptions();
    const emballage = emballages.find((item) => item.id === parsed.emballageId);
    if (!emballage) {
      throw new ColisServiceError("Emballage invalide.", "validation", {
        emballageId: ["Emballage introuvable."],
      });
    }
    selectedEmballagePrix = emballage.prix;
  }

  const blacklistMatch = await findBlacklistMatchForPhone(parsed.telephone);
  if (blacklistMatch) {
    throw new ColisServiceError(
      `Le numéro ${parsed.telephone} est sur la liste noire (${blacklistMatch.raison}).`,
      "validation",
      { telephone: [`Numéro bloqué sur la liste noire (${blacklistMatch.raison}).`] }
    );
  }

  return {
    villes,
    resolvedClient,
    boutique: boutique ?? "",
    agenceRamassage,
    typeColis,
    ...stocks,
    ...(selectedEmballagePrix !== undefined ? { selectedEmballagePrix } : {}),
  };
}

export async function createColis(
  actor: EffectiveActor | null | undefined,
  input: ColisCreateInput
): Promise<ColisRecord> {
  const authorized = requireColisActor(actor, "colis.add");
  if (!canCreateParcel(authorized)) {
    throw new AuthorizationError(
      "Seuls les clients et les agences autorisées peuvent créer un colis.",
      { status: 403, permission: "colis.add" }
    );
  }
  const parsed = parseInput(createColisSchema, input);
  const refs = await resolveCreateReferences(authorized, parsed);
  const cityMatch = refs.villes.find(
    (ville) => ville.ville.toLowerCase() === parsed.ville.trim().toLowerCase()
  );
  const villeName = cityMatch?.ville ?? parsed.ville.trim();
  const identity = resolveActorIdentity(authorized);
  const nowDate = todayDate();

  let codeSuivi: string;
  if (parsed.code_suivi) {
    if (await trackingCodeExists(parsed.code_suivi)) {
      throw new ColisServiceError("Ce code de suivi existe déjà.", "conflict", {
        code_suivi: ["Code de suivi déjà utilisé."],
      });
    }
    codeSuivi = parsed.code_suivi;
  } else {
    codeSuivi = await generateAutoTrackingCode();
  }

  const natureProduit =
    parsed.nature_produit ||
    (refs.stock
      ? `${refs.stock.produit}${refs.variation ? ` (${refs.variation.label})` : ""}`
      : "Articles divers");
  const fragileFee = parsed.fragile ? DEFAULT_FRAGILE_FEE : 0;
  const emballageFee = parsed.emballage
    ? (refs.selectedEmballagePrix ?? DEFAULT_EMBALLAGE_FEE)
    : 0;

  const createdEvent = buildParcelEvent({
    eventType: "created",
    actorName: identity.name,
    actorRole: identity.role,
    toStatus: "Nouveau",
    location: `Boutique ${refs.boutique || "—"}`,
    channel: "Web",
    note: `Colis créé (${natureProduit} · ${parsed.prix} Dhs${
      refs.typeColis === "Stock" ? " · Expédition depuis Stock" : ""
    })`,
  });

  const record: ColisRecord = {
    id: `colis-${randomUUID()}`,
    code_suivi: codeSuivi,
    destinataire: parsed.destinataire,
    telephone: parsed.telephone,
    client: refs.resolvedClient,
    boutique: refs.boutique,
    status: "Nouveau",
    etat_facturation: "Non Facturé",
    ville: villeName,
    prix: parsed.prix,
    date_creation: nowDate,
    date_modification: nowDate,
    adresse: parsed.adresse,
    nature_produit: natureProduit,
    ...(parsed.remarque ? { remarque: parsed.remarque } : {}),
    fragile: parsed.fragile,
    emballage: parsed.emballage,
    echange: refs.typeColis === "Échange",
    frais_fragile: fragileFee,
    frais_emballage: emballageFee,
    ouverture: parsed.ouverture,
    essayage: parsed.essayage,
    type_colis: refs.typeColis,
    agence: resolveHubAgenceForVille(villeName, refs.villes),
    agence_ramassage: refs.agenceRamassage,
    ...(refs.stock ? { stockId: refs.stock.id } : {}),
    ...(refs.variation ? { stockVariationId: refs.variation.id } : {}),
    messages: [],
    history: [createdEvent],
  };

  try {
    return await insertColisRecord(record, {
      ...(refs.stock
        ? {
            reserveStock: {
              stockId: refs.stock.id,
              ...(refs.variation ? { variationId: refs.variation.id } : {}),
            },
          }
        : {}),
    });
  } catch (error) {
    if (error instanceof StockUnavailableError) {
      throw new ColisServiceError(
        "Impossible de réserver le stock sélectionné.",
        "stock",
        { stockId: ["Produit stock introuvable ou rupture."] }
      );
    }
    throw error;
  }
}

export async function updateColis(
  actor: EffectiveActor | null | undefined,
  id: string,
  input: ColisUpdateInput
): Promise<ColisRecord> {
  const authorized = requireColisActor(actor, "colis.edit");
  const parsed = parseInput(updateColisSchema, input);
  const villes = await getVilles();
  const existing = await repoGetColisByIdOrCode(id);
  if (!existing) throw new ColisServiceError("Colis introuvable.", "not_found");
  const scoped = await getScopedColisByIdOrCode(authorized, existing.id, villes);
  if (!scoped) {
    throw new AuthorizationError("Ce colis est en dehors de votre périmètre.", {
      status: 403,
      permission: "colis.edit",
    });
  }
  if (
    (authorized.role === "client" || authorized.role === "client_user") &&
    scoped.status !== "Nouveau" &&
    scoped.status !== "Attente De Ramassage"
  ) {
    throw new AuthorizationError(
      "Les informations d’un colis ne peuvent plus être modifiées après son ramassage.",
      { status: 403, permission: "colis.edit" }
    );
  }

  const changes: Partial<ColisRecord> = {};
  if (parsed.destinataire !== undefined) changes.destinataire = parsed.destinataire;
  if (parsed.adresse !== undefined) changes.adresse = parsed.adresse;
  if (parsed.nature_produit !== undefined) changes.nature_produit = parsed.nature_produit;

  if (parsed.telephone !== undefined && parsed.telephone !== scoped.telephone) {
    const match = await findBlacklistMatchForPhone(parsed.telephone);
    if (match) {
      throw new ColisServiceError(
        `Le numéro ${parsed.telephone} est sur la liste noire (${match.raison}).`,
        "validation",
        { telephone: [`Numéro bloqué sur la liste noire (${match.raison}).`] }
      );
    }
    changes.telephone = parsed.telephone;
  }

  if (parsed.ville !== undefined) {
    const cityMatch = villes.find(
      (ville) => ville.ville.toLowerCase() === parsed.ville!.trim().toLowerCase()
    );
    if (!cityMatch) {
      throw new ColisServiceError(`Ville inconnue (${parsed.ville}).`, "validation", {
        ville: [`Ville inconnue (${parsed.ville}).`],
      });
    }
    changes.ville = cityMatch.ville;
  }

  if (parsed.boutique !== undefined) {
    const known = await findBoutiqueByName(parsed.boutique);
    if (known) {
      if (known.client !== scoped.client) {
        throw new ColisServiceError(
          "Cette boutique n’appartient pas au client du colis.",
          "validation",
          { boutique: ["Boutique non rattachée à ce client."] }
        );
      }
      changes.boutique = known.nom;
    } else {
      changes.boutique = parsed.boutique;
    }
  }

  if (parsed.prix !== undefined && parsed.prix !== scoped.prix) {
    if (!canEditParcelPrice(authorized)) {
      throw new AuthorizationError(
        "Seul un administrateur peut modifier le prix d’un colis.",
        { status: 403, permission: "colis.edit" }
      );
    }
    changes.prix = parsed.prix;
  }

  if (parsed.fragile !== undefined) changes.fragile = parsed.fragile;
  if (parsed.emballage !== undefined) changes.emballage = parsed.emballage;
  if (parsed.ouverture !== undefined) changes.ouverture = parsed.ouverture;
  if (parsed.essayage !== undefined) changes.essayage = parsed.essayage;

  if (parsed.type_colis !== undefined) {
    changes.type_colis = parsed.type_colis;
    if (parsed.type_colis === "Échange") changes.echange = true;
    else if (parsed.echange !== undefined) changes.echange = parsed.echange;
    else if (scoped.echange) changes.echange = false;
  } else if (parsed.echange !== undefined) {
    changes.echange = parsed.echange;
  }

  if (Object.prototype.hasOwnProperty.call(input, "remarque")) {
    changes.remarque = parsed.remarque;
  }

  const identity = resolveActorIdentity(authorized);
  const updateEvent = buildParcelEvent({
    eventType: "status_change",
    actorName: identity.name,
    actorRole: identity.role,
    fromStatus: scoped.status,
    toStatus: scoped.status,
    location: scoped.ville,
    channel: "Web",
    note: "Informations du colis mises à jour",
  });

  const saved = await updateColisRecordTransaction(scoped.id, (current) => ({
    ...current,
    ...changes,
    date_modification: todayDate(),
    history: [...(current.history || []), updateEvent],
  }));
  if (!saved) throw new ColisServiceError("Colis introuvable.", "not_found");
  return saved;
}

/* -------------------------------------------------------------------------- */
/* Status transitions                                                         */
/* -------------------------------------------------------------------------- */

interface PreparedStatusTransition {
  effectiveStatus: ColisStatus;
  patch: Partial<ColisRecord>;
  event: ParcelEvent;
  restoreStock: boolean;
}

interface PrepareTransitionOptions {
  actor: EffectiveActor;
  systemConfig: SystemConfig;
  input: ColisStatusUpdateInput;
}

const DELIVERY_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/;

function assertValidEvidenceDataUrl(
  value: string | undefined,
  label: string,
  field: "proofImageDataUrl" | "signatureDataUrl"
): void {
  if (value === undefined) return;
  if (typeof value !== "string" || !DELIVERY_IMAGE_DATA_URL_RE.test(value)) {
    throw new ColisServiceError(
      `${label} invalide (image PNG, JPEG ou WebP base64 requise).`,
      "validation",
      { [field]: [`${label} invalide.`] }
    );
  }
}

function enforceDeliveryEvidencePolicy(
  systemConfig: SystemConfig,
  input: ColisStatusUpdateInput,
  effectiveStatus: ColisStatus
): void {
  if (effectiveStatus !== "Livré") return;
  assertValidEvidenceDataUrl(input.proofImageDataUrl, "Preuve photo", "proofImageDataUrl");
  assertValidEvidenceDataUrl(input.signatureDataUrl, "Signature", "signatureDataUrl");

  if (systemConfig.requireDeliveryOtp === true) {
    throw new ColisServiceError(
      "Confirmation de livraison impossible : l’exigence OTP (requireDeliveryOtp) est active mais aucun mécanisme OTP vérifiable côté serveur n’est disponible. Désactivez cette exigence ou configurez une passerelle OTP.",
      "validation"
    );
  }
  const requireProof = systemConfig.requireDeliveryProof !== false;
  const requireSignature = systemConfig.requireDeliverySignature === true;
  const hasProof = Boolean(input.proofImageDataUrl);
  const hasSignature = Boolean(input.signatureDataUrl);
  if (requireProof && !hasProof && !hasSignature) {
    throw new ColisServiceError(
      "Preuve de livraison requise : fournissez une photo ou une signature du destinataire.",
      "validation",
      {
        proofImageDataUrl: ["Photo ou signature requise."],
        signatureDataUrl: ["Photo ou signature requise."],
      }
    );
  }
  if (requireSignature && !hasSignature) {
    throw new ColisServiceError(
      "Signature du destinataire requise par la configuration.",
      "validation",
      { signatureDataUrl: ["Signature du destinataire requise."] }
    );
  }
}

function transitionDeniedMessage(
  actor: EffectiveActor,
  existing: ColisRecord,
  requestedStatus: ColisStatus
): string {
  if (actor.apiPrincipal === true) {
    return `Transition de statut non autorisée pour le principal API (${existing.status} → ${requestedStatus}).`;
  }
  if (actor.role === "admin") {
    return "Un administrateur réel ne peut pas modifier le statut opérationnel d’un colis ; impersonifiez un rôle opérationnel.";
  }
  if (actor.role === "client" || actor.role === "client_user") {
    return "Les comptes clients ne peuvent pas modifier le statut des colis.";
  }
  if (actor.role === "ramasseur") {
    return "Les ramasseurs ne modifient pas directement le statut des colis (workflow ramassage interne uniquement).";
  }
  if ((actor.role === "agence" || actor.role === "agent") && requestedStatus === "Livré") {
    return "La confirmation de livraison est réservée aux livreurs.";
  }
  return `Impossible de passer le colis ${existing.code_suivi} de "${existing.status}" à "${requestedStatus}".`;
}

function prepareStatusTransition(
  existing: ColisRecord,
  requestedStatus: ColisStatus,
  options: PrepareTransitionOptions
): PreparedStatusTransition {
  const { actor, systemConfig, input } = options;
  if (!canActorTransitionColisStatus(actor, existing.status, requestedStatus)) {
    throw new ColisServiceError(
      transitionDeniedMessage(actor, existing, requestedStatus),
      "invalid_transition"
    );
  }

  const oldAttempts = existing.noResponseAttemptCount || 0;
  let nextAttempts = oldAttempts;
  let effectiveStatus: ColisStatus = requestedStatus;
  if (requestedStatus === "Pas de réponse" || requestedStatus === "Injoignable") {
    nextAttempts = oldAttempts + 1;
    const maximum = Math.max(1, Math.floor(systemConfig.maxNoResponseAttempts ?? 3));
    effectiveStatus = nextAttempts >= maximum ? "Retourné" : "Retourné à l'agence";
  } else if (requestedStatus === "Refusé") {
    effectiveStatus = "Retour en transit";
  }

  if (effectiveStatus === "Livré" && actor.role !== "livreur") {
    throw new ColisServiceError(
      "Seul un livreur peut confirmer la livraison d’un colis.",
      "invalid_transition"
    );
  }
  enforceDeliveryEvidencePolicy(systemConfig, input, effectiveStatus);

  const reasonCode = input.reasonCode ?? input.motif_report;
  const motifReport = input.motif_report ?? input.reasonCode;
  const note = input.note;
  const dateReportee = input.date_reportee;
  const fallbackReason =
    requestedStatus === "Pas de réponse"
      ? getNoResponseDayReason(oldAttempts, systemConfig.maxNoResponseAttempts ?? 3)
      : undefined;
  const eventReason = reasonCode ?? fallbackReason;
  const eventType: ParcelEventType =
    requestedStatus === "Reporté"
      ? "reschedule"
      : requestedStatus.includes("Retour") || requestedStatus === "Retourné"
        ? "return"
        : "status_change";

  const identity = resolveActorIdentity(actor);
  const channel = input.channel || (actor.role === "livreur" ? "Mobile" : "Web");
  const event = buildParcelEvent({
    eventType,
    actorName: identity.name,
    actorRole: identity.role,
    fromStatus: existing.status,
    toStatus: effectiveStatus,
    location: existing.ville,
    channel,
    ...(eventReason ? { reasonCode: eventReason } : {}),
    note:
      note ||
      (dateReportee
        ? `Reporté au ${dateReportee}`
        : `Statut demandé: ${requestedStatus} → ${effectiveStatus}`),
    ...(input.proofImageDataUrl ? { proofImageDataUrl: input.proofImageDataUrl } : {}),
    ...(input.signatureDataUrl ? { signatureDataUrl: input.signatureDataUrl } : {}),
  });

  const patch: Partial<ColisRecord> = {
    status: effectiveStatus,
    ...(nextAttempts > oldAttempts ? { noResponseAttemptCount: nextAttempts } : {}),
    ...(note ? { remarque: note } : {}),
    ...(motifReport !== undefined ? { motif_report: motifReport } : {}),
    ...(dateReportee !== undefined ? { date_reportee: dateReportee } : {}),
    date_modification: todayDate(),
    ...(effectiveStatus === "Livré" ? { date_livraison: todayDate() } : {}),
    ...(input.proofImageDataUrl ? { proofImageDataUrl: input.proofImageDataUrl } : {}),
    ...(input.signatureDataUrl ? { signatureDataUrl: input.signatureDataUrl } : {}),
  };

  const restoreStock = Boolean(
    existing.stockId &&
      (effectiveStatus === "Retourné" || effectiveStatus === "Annulé") &&
      !existing.stockRestored
  );
  if (restoreStock) {
    patch.stockRestored = true;
    patch.stockRestoredAt = new Date().toISOString();
  }
  return { effectiveStatus, patch, event, restoreStock };
}

function stockActionFor(
  prepared: PreparedStatusTransition,
  parcel: ColisRecord
): ColisUpdateStockAction | undefined {
  if (!prepared.restoreStock || !parcel.stockId) return undefined;
  return {
    type: "restore",
    stockId: parcel.stockId,
    ...(parcel.stockVariationId ? { variationId: parcel.stockVariationId } : {}),
  };
}

export async function updateColisStatus(
  actor: EffectiveActor | null | undefined,
  id: string,
  status: ColisStatus,
  input: Omit<ColisStatusUpdateInput, "status"> = {}
): Promise<ColisStatusUpdateResult> {
  const authorized = requireColisActor(actor, "colis.edit");
  const parsed = parseInput(colisStatusUpdateSchema, { ...input, status });
  const [villes, systemConfig] = await Promise.all([getVilles(), getSystemConfig()]);
  const existing = await repoGetColisByIdOrCode(id);
  if (!existing) throw new ColisServiceError("Colis introuvable.", "not_found");
  const scoped = await getScopedColisByIdOrCode(authorized, existing.id, villes);
  if (!scoped) {
    throw new AuthorizationError("Ce colis est en dehors de votre périmètre.", {
      status: 403,
      permission: "colis.edit",
    });
  }
  const prepared = prepareStatusTransition(scoped, parsed.status, {
    actor: authorized,
    systemConfig,
    input: parsed,
  });
  const saved = await updateColisRecordTransaction(
    scoped.id,
    (current) => ({
      ...current,
      ...prepared.patch,
      history: [...(current.history || []), prepared.event],
    }),
    stockActionFor(prepared, scoped)
  );
  if (!saved) throw new ColisServiceError("Colis introuvable.", "not_found");
  return { colis: saved, effectiveStatus: prepared.effectiveStatus };
}

export async function bulkUpdateColisStatus(
  actor: EffectiveActor | null | undefined,
  ids: string[],
  status: ColisStatus,
  note?: string
): Promise<ColisBulkStatusResult> {
  const authorized = requireColisActor(actor, "colis.edit");
  if (
    authorized.apiPrincipal === true ||
    (authorized.role !== "agence" && authorized.role !== "agent")
  ) {
    throw new AuthorizationError(
      "La mise à jour groupée de statut est réservée aux agences et agents.",
      { status: 403, permission: "colis.edit" }
    );
  }
  const parsed = parseInput(colisBulkStatusSchema, { ids, status, note });
  const [villes, systemConfig] = await Promise.all([getVilles(), getSystemConfig()]);

  const skipped: string[] = [];
  const errors: ColisBulkStatusError[] = [];
  const preparedItems: Array<{
    record: ColisRecord;
    prepared: PreparedStatusTransition;
  }> = [];

  for (const id of parsed.ids) {
    const record = await repoGetColisByIdOrCode(id);
    if (!record) {
      skipped.push(id);
      errors.push({ id, message: "Colis introuvable." });
      continue;
    }
    if (isTerminalColisStatus(record.status)) {
      skipped.push(id);
      errors.push({
        id,
        message: `Colis ${record.code_suivi} dans un statut terminal (${record.status}).`,
      });
      continue;
    }
    const scoped = await getScopedColisByIdOrCode(authorized, record.id, villes);
    if (!scoped) {
      skipped.push(id);
      errors.push({ id, message: "Colis hors de votre périmètre." });
      continue;
    }
    try {
      const prepared = prepareStatusTransition(scoped, parsed.status, {
        actor: authorized,
        systemConfig,
        input: {
          status: parsed.status,
          ...(parsed.note ? { note: parsed.note } : {}),
        },
      });
      preparedItems.push({ record: scoped, prepared });
    } catch (error) {
      if (error instanceof ColisServiceError) {
        skipped.push(id);
        errors.push({ id, message: error.message });
      } else {
        throw error;
      }
    }
  }

  if (preparedItems.length === 0) return { updated: [], skipped, errors };

  const updated = await updateColisRecordsTransaction(
    preparedItems.map(({ record, prepared }) => ({
      id: record.id,
      updater: (current: ColisRecord) => ({
        ...current,
        ...prepared.patch,
        history: [...(current.history || []), prepared.event],
      }),
      stockAction: stockActionFor(prepared, record),
    }))
  );
  return { updated, skipped, errors };
}

/* -------------------------------------------------------------------------- */
/* CSV preview / import                                                       */
/* -------------------------------------------------------------------------- */

interface CsvContext {
  villes: VilleConfig[];
  client: string;
  boutique: string;
}

async function resolveCsvContext(
  actor: EffectiveActor,
  rawOptions: { client?: string; boutique?: string } | undefined
): Promise<CsvContext> {
  const options = parseInput(colisCsvOptionsSchema, rawOptions ?? {});
  const villes = await getVilles();
  let resolvedClient: string;

  if (actor.role === "client" || actor.role === "client_user") {
    resolvedClient = actor.clientName ?? "";
    if (!resolvedClient) {
      throw new ColisServiceError("Client introuvable pour ce compte.", "validation", {
        client: ["Client introuvable."],
      });
    }
  } else if (actor.role === "agence") {
    const requested = options.client?.trim();
    if (!requested) {
      throw new ColisServiceError("Client cible requis.", "validation", {
        client: ["Sélectionnez un client."],
      });
    }
    resolvedClient = requested;
    const allowed = await queryScopedClients(actor, villes);
    if (!allowed.some((client) => client.nom === resolvedClient)) {
      throw new AuthorizationError(
        "Ce client est en dehors du périmètre de votre agence.",
        { status: 403, permission: "colis.add" }
      );
    }
  } else {
    throw new AuthorizationError(
      "Seuls les clients et les agences autorisées peuvent importer des colis.",
      { status: 403, permission: "colis.add" }
    );
  }

  let boutique = options.boutique?.trim();
  if (boutique) {
    const known = await findBoutiqueByName(boutique);
    if (!known) {
      throw new ColisServiceError("Boutique introuvable.", "validation", {
        boutique: ["Boutique introuvable."],
      });
    }
    if (known.client !== resolvedClient) {
      throw new ColisServiceError(
        "Cette boutique n’appartient pas au client sélectionné.",
        "validation",
        { boutique: ["Boutique non rattachée à ce client."] }
      );
    }
    boutique = known.nom;
  } else {
    const scopedBoutiques = await queryScopedBoutiques(actor, villes);
    boutique =
      scopedBoutiques.find((item) => item.client === resolvedClient)?.nom ?? "";
  }
  return { villes, client: resolvedClient, boutique };
}

async function buildCsvPreview(
  rawCsv: string,
  context: CsvContext
): Promise<ColisCsvPreviewResult> {
  if (typeof rawCsv !== "string" || rawCsv.trim() === "") {
    return {
      rows: [],
      summary: { total: 0, importable: 0, blacklisted: 0, invalid: 0 },
      client: context.client,
      boutique: context.boutique,
    };
  }
  if (rawCsv.length > 1_000_000) {
    throw new ColisServiceError("Fichier CSV trop volumineux (max 1 Mo).", "validation", {
      csvText: ["Fichier CSV trop volumineux."],
    });
  }
  const blacklist = await listActiveBlacklistEntriesForCheck();
  const parsedRows = parseBulkParcelsCsv(rawCsv, context.villes, blacklist);
  if (parsedRows.length > 2000) {
    throw new ColisServiceError("Trop de lignes CSV (max 2000).", "validation", {
      csvText: ["Trop de lignes CSV."],
    });
  }
  const rows: ColisCsvPreviewRow[] = parsedRows.map((row) => {
    const blacklisted = Boolean(row.blacklistedReason);
    const errors = [...row.errors];
    if (row.blacklistedReason) {
      errors.push(`Numéro blacklisté : ${row.blacklistedReason}`);
    }
    const importable = row.valid && !blacklisted;
    return { ...row, errors, valid: importable, blacklisted, importable };
  });
  const importableCount = rows.filter((row) => row.importable).length;
  const blacklistedCount = rows.filter((row) => row.blacklisted).length;
  const invalidCount = rows.filter((row) => !row.valid && !row.blacklisted).length;
  return {
    rows,
    summary: {
      total: rows.length,
      importable: importableCount,
      blacklisted: blacklistedCount,
      invalid: invalidCount,
    },
    client: context.client,
    boutique: context.boutique,
  };
}

export async function previewColisCsv(
  actor: EffectiveActor | null | undefined,
  rawCsv: string,
  options: { client?: string; boutique?: string } = {}
): Promise<ColisCsvPreviewResult> {
  const authorized = requireColisActor(actor, "colis.add");
  if (!canCreateParcel(authorized)) {
    throw new AuthorizationError(
      "Seuls les clients et les agences autorisées peuvent importer des colis.",
      { status: 403, permission: "colis.add" }
    );
  }
  const context = await resolveCsvContext(authorized, options);
  return buildCsvPreview(rawCsv, context);
}

export async function importColisCsv(
  actor: EffectiveActor | null | undefined,
  rawCsv: string,
  options: { client?: string; boutique?: string } = {}
): Promise<ColisCsvImportResult> {
  const authorized = requireColisActor(actor, "colis.add");
  if (!canCreateParcel(authorized)) {
    throw new AuthorizationError(
      "Seuls les clients et les agences autorisées peuvent importer des colis.",
      { status: 403, permission: "colis.add" }
    );
  }
  if (typeof rawCsv !== "string" || rawCsv.trim() === "") {
    throw new ColisServiceError("Contenu CSV requis.", "validation", {
      csvText: ["Contenu CSV requis."],
    });
  }
  const context = await resolveCsvContext(authorized, options);
  const preview = await buildCsvPreview(rawCsv, context);
  const importable = preview.rows.filter((row) => row.importable);
  const rejected: ColisCsvImportRowError[] = preview.rows
    .filter((row) => !row.importable)
    .map((row) => ({
      line: row.line,
      errors: row.errors.length > 0 ? row.errors : ["Ligne invalide"],
      ...(row.blacklistedReason ? { blacklistedReason: row.blacklistedReason } : {}),
    }));

  if (importable.length === 0) {
    return {
      imported: 0,
      created: [],
      rejected,
      summary: preview.summary,
    };
  }

  const identity = resolveActorIdentity(authorized);
  const nowDate = todayDate();
  const recordList = await buildCsvImportRecords(
    importable,
    context,
    identity,
    nowDate
  );
  const created = await insertColisRecordsBatch(recordList);
  return {
    imported: created.length,
    created,
    rejected,
    summary: preview.summary,
  };
}

async function buildCsvImportRecords(
  rows: ColisCsvPreviewRow[],
  context: CsvContext,
  identity: ActorIdentity,
  nowDate: string
): Promise<ColisRecord[]> {
  let sequence = 1001 + (await countColisRecords());
  const used = new Set<string>();
  const created: ColisRecord[] = [];
  for (const row of rows) {
    let code = `CD00${sequence}`;
    while (used.has(code) || (await trackingCodeExists(code))) {
      sequence += 1;
      code = `CD00${sequence}`;
    }
    used.add(code);
    sequence += 1;
    const normalizedPhone = normalizePhone(row.telephone) || row.telephone;
    created.push({
      id: `colis-csv-${randomUUID()}`,
      code_suivi: code,
      destinataire: row.destinataire,
      telephone: normalizedPhone,
      client: context.client,
      boutique: context.boutique,
      status: "Nouveau",
      etat_facturation: "Non Facturé",
      ville: row.ville,
      prix: row.prix,
      date_creation: nowDate,
      date_modification: nowDate,
      adresse: row.adresse,
      nature_produit: row.nature_produit || "Colis standard",
      fragile: row.fragile,
      emballage: false,
      echange: false,
      frais_fragile: row.fragile ? DEFAULT_FRAGILE_FEE : 0,
      frais_emballage: 0,
      ouverture: row.ouverture,
      essayage: false,
      type_colis: "Normal",
      agence: row.hubAgence,
      ...(identity.role === "Agence" ? { agence_ramassage: identity.name } : {}),
      history: [
        buildParcelEvent({
          eventType: "created",
          actorName: identity.name,
          actorRole: identity.role,
          toStatus: "Nouveau",
          location: `Import CSV · ${context.boutique || context.client}`,
          channel: "Web",
          note: `Créé via import CSV (${row.nature_produit || "Colis standard"} · ${row.prix} Dhs)`,
        }),
      ],
      messages: [],
    });
  }
  return created;
}

/* -------------------------------------------------------------------------- */
/* Internal workflow helper                                                   */
/* -------------------------------------------------------------------------- */

export async function applyParcelWorkflowUpdate(
  input: ApplyParcelWorkflowUpdateInput
): Promise<ApplyParcelWorkflowUpdateResult> {
  const codes = Array.from(
    new Set(
      (Array.isArray(input.codes) ? input.codes : [])
        .filter((code): code is string => typeof code === "string")
        .map((code) => code.trim())
        .filter(Boolean)
    )
  );
  if (codes.length === 0) return { updated: [], skipped: [] };
  if (input.status && !ALL_COLIS_STATUSES.includes(input.status)) {
    throw new ColisServiceError("Statut invalide.", "validation");
  }

  const parcels = await repoGetColisByCodes(codes);
  const byCode = new Map(
    parcels.map((parcel) => [parcel.code_suivi.trim().toUpperCase(), parcel])
  );
  const skipped: string[] = [];
  const updates: Array<{
    id: string;
    updater: (current: ColisRecord) => ColisRecord;
  }> = [];
  const today = todayDate();

  for (const code of codes) {
    const parcel = byCode.get(code.toUpperCase());
    if (!parcel) {
      skipped.push(code);
      continue;
    }
    if (input.allowedFrom && !input.allowedFrom.includes(parcel.status)) {
      skipped.push(code);
      continue;
    }

    const patch: Partial<ColisRecord> = input.patch ? { ...input.patch } : {};
    const patchedStatus =
      typeof patch.status === "string" ? (patch.status as ColisStatus) : undefined;
    delete patch.id;
    delete patch.code_suivi;
    delete patch.stockRestored;
    delete patch.stockRestoredAt;
    delete patch.status;
    const nextStatus = input.status ?? patchedStatus;

    const shouldAddEvent = Boolean(
      input.event ||
        ((input.status || patchedStatus) &&
          nextStatus !== undefined &&
          nextStatus !== parcel.status)
    );
    const buildNext = (current: ColisRecord): ColisRecord => {
      const history = Array.isArray(current.history) ? [...current.history] : [];
      if (shouldAddEvent) {
        const baseEvent = input.event ?? {
          eventType: "status_change" as const,
          actorName: "Système",
          actorRole: "Admin" as const,
          channel: "Web" as const,
        };
        history.push(
          buildParcelEvent({
            ...baseEvent,
            fromStatus: current.status,
            ...(nextStatus !== undefined ? { toStatus: nextStatus } : {}),
          })
        );
      }
      return {
        ...current,
        ...patch,
        ...(input.status ? { status: input.status } : {}),
        ...(patchedStatus ? { status: patchedStatus } : {}),
        date_modification: patch.date_modification ?? today,
        ...(nextStatus === "Livré" &&
        !patch.date_livraison &&
        current.status !== "Livré"
          ? { date_livraison: today }
          : {}),
        history,
      };
    };
    updates.push({ id: parcel.id, updater: buildNext });
  }

  if (updates.length === 0) return { updated: [], skipped };
  const updated = await updateColisRecordsTransaction(updates);
  return { updated, skipped };
}

/* -------------------------------------------------------------------------- */
/* Parcel messages                                                            */
/* -------------------------------------------------------------------------- */

export async function addColisMessage(
  actor: EffectiveActor | null | undefined,
  id: string,
  text: string
): Promise<ColisRecord> {
  const authorized = requireColisActor(actor, "colis.edit");
  const messageText = typeof text === "string" ? text.trim() : "";
  if (!messageText) {
    throw new ColisServiceError("Message requis.", "validation", {
      text: ["Message requis."],
    });
  }
  if (messageText.length > 2000) {
    throw new ColisServiceError("Message trop long (max 2000).", "validation", {
      text: ["Message trop long (max 2000)."],
    });
  }
  const villes = await getVilles();
  const existing = await repoGetColisByIdOrCode(id);
  if (!existing) throw new ColisServiceError("Colis introuvable.", "not_found");
  const scoped = await getScopedColisByIdOrCode(authorized, existing.id, villes);
  if (!scoped) {
    throw new AuthorizationError("Ce colis est en dehors de votre périmètre.", {
      status: 403,
      permission: "colis.edit",
    });
  }
  const identity = resolveActorIdentity(authorized);
  const now = new Date();
  const message = {
    sender: identity.name,
    text: messageText,
    date: formatHistoryTimestamp(now),
  };
  const event = buildParcelEvent({
    eventType: "message",
    actorName: identity.name,
    actorRole: identity.role,
    location: scoped.ville,
    channel: "Web",
    note: messageText,
    timestamp: message.date,
  });
  const saved = await updateColisRecordTransaction(scoped.id, (current) => ({
    ...current,
    messages: [...(current.messages || []), message],
    history: [...(current.history || []), event],
  }));
  if (!saved) throw new ColisServiceError("Colis introuvable.", "not_found");
  return saved;
}

export { isNonEmptyString as hasNonEmptyText };
export function isColisTerminalStatus(status: ColisStatus): boolean {
  return isTerminalColisStatus(status);
}
export function isAdminOverrideActor(actor: EffectiveActor | null): boolean {
  return isAdministrativeActor(actor);
}
export type { StockOption, EffectiveActor };
