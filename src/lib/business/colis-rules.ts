import type {
  BlacklistEntry,
  ParcelSlaResult,
  Colis,
  ColisStatus,
  SystemConfig,
  VilleConfig,
} from "@/lib/types";
import { isPhoneBlacklisted, normalizePhone } from "@/lib/utils";

export const ALL_COLIS_STATUSES: ColisStatus[] = [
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
];

const FORWARD_TRANSITIONS: Record<ColisStatus, ColisStatus[]> = {
  Nouveau: ["Attente De Ramassage", "Ramassé", "Entrepôt", "Annulé"],
  "Attente De Ramassage": ["Ramassé", "Entrepôt", "Annulé"],
  Ramassé: ["Préparé", "Entrepôt", "Expédié", "Reçu livreur"],
  Préparé: ["Entrepôt", "Expédié", "Reçu livreur"],
  Entrepôt: ["Expédié", "Reçu livreur", "En cours de livraison", "Retour expédié"],
  Expédié: ["Reçu par agence", "Entrepôt", "Retour en transit"],
  "Reçu par agence": ["Reçu livreur", "En cours de livraison", "Retourné à l'agence"],
  "Reçu livreur": [
    "En cours de livraison",
    "Livré",
    "Reporté",
    "Pas de réponse",
    "Injoignable",
    "Refusé",
  ],
  "En cours de livraison": [
    "Livré",
    "Reporté",
    "Pas de réponse",
    "Injoignable",
    "Refusé",
    "Retour en transit",
    "Retourné à l'agence",
    "Retourné",
  ],
  Reporté: [
    "En cours de livraison",
    "Reçu livreur",
    "Livré",
    "Refusé",
    "Annulé",
    "Retourné à l'agence",
  ],
  "Pas de réponse": [
    "En cours de livraison",
    "Reporté",
    "Livré",
    "Injoignable",
    "Refusé",
    "Retourné à l'agence",
  ],
  Injoignable: ["En cours de livraison", "Reporté", "Refusé", "Retourné à l'agence"],
  Refusé: [
    "Retour en transit",
    "Retourné à l'agence",
    "Retourné à l'agence Principale",
    "Retourné",
  ],
  Annulé: ["Retourné à l'agence", "Retourné"],
  "Retour en transit": [
    "Retourné à l'agence",
    "Retourné à l'agence Principale",
    "Retour expédié",
    "Retourné",
  ],
  "Retour expédié": ["Retourné à l'agence Principale", "Retourné"],
  "Retourné à l'agence": [
    "Retourné à l'agence Principale",
    "Retour en transit",
    "Retour expédié",
    "Retourné",
  ],
  "Retourné à l'agence Principale": ["Retour expédié", "Retourné"],
  Livré: [],
  Retourné: [],
};

const LIVREUR_CANCELLABLE_STATUSES: ReadonlySet<ColisStatus> = new Set([
  "Reçu livreur",
  "En cours de livraison",
  "Reporté",
  "Pas de réponse",
  "Injoignable",
]);

const LIVREUR_HIDDEN_STATUSES: ReadonlySet<ColisStatus> = new Set([
  "Retour en transit",
  "Retourné à l'agence",
  "Retourné",
]);

const EXCEPTION_STATUSES: ColisStatus[] = [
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
];

const TERMINAL_STATUSES: ReadonlySet<ColisStatus> = new Set([
  "Livré",
  "Retourné",
  "Annulé",
]);

export function getLivreurNextStatuses(currentStatus: ColisStatus): ColisStatus[] {
  const next = (FORWARD_TRANSITIONS[currentStatus] || []).filter(
    (status) => !LIVREUR_HIDDEN_STATUSES.has(status)
  );
  if (LIVREUR_CANCELLABLE_STATUSES.has(currentStatus) && !next.includes("Annulé")) {
    next.push("Annulé");
  }
  return next;
}

export function isValidLivreurStatusTransition(
  from: ColisStatus,
  to: ColisStatus
): boolean {
  return (
    isValidStatusTransition(from, to) ||
    (to === "Annulé" && LIVREUR_CANCELLABLE_STATUSES.has(from))
  );
}

export function getNoResponseDayReason(
  attemptCount: number,
  maximumAttempts: number
): string {
  const maximum = Number.isFinite(maximumAttempts)
    ? Math.max(1, Math.floor(maximumAttempts))
    : 3;
  const completedAttempts = Number.isFinite(attemptCount)
    ? Math.max(0, Math.floor(attemptCount))
    : 0;
  const day = Math.min(completedAttempts + 1, maximum);
  return `${day === 1 ? "1er" : `${day}e`} jour sans réponse (${day}/${maximum})`;
}

export function getAllowedNextStatuses(
  currentStatus: ColisStatus,
  allowOverride = false
): {
  recommended: ColisStatus[];
  exceptions: ColisStatus[];
  all: ColisStatus[];
} {
  const next = FORWARD_TRANSITIONS[currentStatus] || [];
  const recommended = next.filter((status) => !EXCEPTION_STATUSES.includes(status));
  if (allowOverride) {
    return {
      recommended,
      exceptions: EXCEPTION_STATUSES.filter((status) => status !== currentStatus),
      all: ALL_COLIS_STATUSES.filter((status) => status !== currentStatus),
    };
  }
  return {
    recommended,
    exceptions: next.filter((status) => EXCEPTION_STATUSES.includes(status)),
    all: next,
  };
}

export function isValidStatusTransition(
  from: ColisStatus,
  to: ColisStatus,
  allowOverride = false
): boolean {
  if (from === to || allowOverride) return true;
  return (FORWARD_TRANSITIONS[from] || []).includes(to);
}

export function isColisEligibleForExpedition(
  colis: Colis,
  maximumNoResponseAttempts: number
): boolean {
  const attempts = colis.noResponseAttemptCount || 0;
  if (attempts >= Math.max(1, Math.floor(maximumNoResponseAttempts || 3))) return false;
  return [
    "Ramassé",
    "Retourné à l'agence",
    "Reporté",
    "Pas de réponse",
    "Injoignable",
  ].includes(colis.status);
}

export function resolveHubAgenceForVille(
  ville: string,
  villes: VilleConfig[]
): string {
  const match = villes.find(
    (item) => item.ville.toLowerCase() === ville.trim().toLowerCase()
  );
  if (match?.hubAgence) return match.hubAgence;
  if (match?.region === "Rabat-Sale-Kenitra") return "Agence Rabat";
  if (match?.region === "Tanger-Tetouan-Al Hoceima") return "Agence Tanger";
  return "Agence Casablanca";
}

export const COLIS_SLA_REFERENCE_ISO = "2026-05-27T18:00:00Z";

function resolveSlaOverdueFlag(
  colis: Pick<Colis, "retard" | "date_reportee">,
  elapsedHours: number,
  expectedHours: number,
  refMs: number
): boolean {
  const isOverdue = Boolean(colis.retard) || elapsedHours > expectedHours;
  if (!colis.date_reportee) return isOverdue;
  const repMs = Date.parse(`${colis.date_reportee}T23:59:59Z`);
  if (Number.isNaN(repMs)) return isOverdue;
  if (refMs > repMs) return true;
  if (!colis.retard) return false;
  return isOverdue;
}

export function computeParcelSlaStatus(
  colis: Pick<
    Colis,
    "status" | "ville" | "date_creation" | "retard" | "date_reportee"
  >,
  villes: VilleConfig[],
  referenceDateIso = COLIS_SLA_REFERENCE_ISO
): ParcelSlaResult {
  const cityConfig = villes.find(
    (item) => item.ville.toLowerCase() === colis.ville.trim().toLowerCase()
  );
  const expectedHours = cityConfig?.delaiHeures ?? 48;
  const hubAgence = cityConfig?.hubAgence || resolveHubAgenceForVille(colis.ville, villes);

  if (TERMINAL_STATUSES.has(colis.status)) {
    return {
      isOverdue: false,
      expectedHours,
      elapsedHours: 0,
      remainingHours: expectedHours,
      hubAgence,
    };
  }

  const refMs = Date.parse(referenceDateIso) || Date.parse(COLIS_SLA_REFERENCE_ISO);
  const dateToken = colis.date_creation.includes("T")
    ? colis.date_creation
    : `${colis.date_creation}T09:00:00Z`;
  const createdMs = Date.parse(dateToken);
  const elapsedHours = Number.isNaN(createdMs)
    ? 0
    : Math.max(0, Math.round((refMs - createdMs) / 3600000));
  const isOverdue = resolveSlaOverdueFlag(colis, elapsedHours, expectedHours, refMs);

  return {
    isOverdue,
    expectedHours,
    elapsedHours,
    remainingHours: expectedHours - elapsedHours,
    hubAgence,
  };
}

export function extractDocumentBranding(config: SystemConfig): {
  companyName: string;
  logoDataUrl?: string;
  companyActivity?: string;
  legalDisclaimer?: string;
  email?: string;
  address?: string;
  phone: string;
  website?: string;
  whatsapp?: string;
  instagram?: string;
  facebook?: string;
  twitter?: string;
  youtube?: string;
} {
  return {
    companyName: config.companyName || "Logistikek",
    logoDataUrl: config.logoDataUrl || undefined,
    companyActivity: config.companyActivity || undefined,
    legalDisclaimer: config.legalDisclaimer || undefined,
    email: config.supportEmail || undefined,
    address: config.address || undefined,
    phone: config.supportPhone || "",
    website: config.website || undefined,
    whatsapp: config.whatsapp || undefined,
    instagram: config.instagram || undefined,
    facebook: config.facebook || undefined,
    twitter: config.twitter || undefined,
    youtube: config.youtube || undefined,
  };
}

export const DEFAULT_FRAGILE_FEE = 5;
export const DEFAULT_EMBALLAGE_FEE = 8;

export interface ParsedBulkParcelRow {
  line: number;
  destinataire: string;
  telephone: string;
  ville: string;
  adresse: string;
  prix: number;
  nature_produit: string;
  fragile: boolean;
  ouverture: boolean;
  hubAgence: string;
  valid: boolean;
  errors: string[];
  blacklistedReason?: string;
}

function isTruthyFlag(rawValue: string): boolean {
  const lowered = rawValue.toLowerCase();
  return lowered === "oui" || rawValue === "1" || lowered === "true";
}

function validateCsvFields(
  destinataire: string,
  telephone: string,
  rawVille: string,
  adresse: string,
  prix: number,
  cityMatch: VilleConfig | undefined
): string[] {
  const errors: string[] = [];
  if (!destinataire) errors.push("Destinataire manquant");
  const cleanPhone = normalizePhone(telephone);
  if (!cleanPhone || cleanPhone.length < 9) errors.push("Téléphone invalide");
  if (!cityMatch) errors.push(`Ville inconnue (${rawVille || "?"})`);
  if (!adresse) errors.push("Adresse manquante");
  if (Number.isNaN(prix) || prix < 0) errors.push("Montant invalide");
  return errors;
}

function parseCsvLine(
  lineText: string,
  lineNumber: number,
  villes: VilleConfig[],
  blacklist: BlacklistEntry[]
): ParsedBulkParcelRow {
  const separator = lineText.includes(";") ? ";" : ",";
  const cols = lineText.split(separator).map((part) => part.trim());
  const destinataire = cols[0] || "";
  const telephone = cols[1] || "";
  const rawVille = cols[2] || "";
  const adresse = cols[3] || "";
  const rawPrix = cols[4] || "0";
  const nature_produit = cols[5] || "Colis standard";
  const rawFragile = cols[6] || "";
  const rawOuverture = cols[7] || "";
  const cityMatch = villes.find(
    (item) => item.ville.toLowerCase() === rawVille.trim().toLowerCase()
  );
  const ville = cityMatch ? cityMatch.ville : rawVille;
  const prix = Number(rawPrix.replace(/[^\d.]/g, ""));
  const errors = validateCsvFields(
    destinataire,
    telephone,
    rawVille,
    adresse,
    prix,
    cityMatch
  );
  const blacklisted = isPhoneBlacklisted(telephone, blacklist);
  return {
    line: lineNumber,
    destinataire,
    telephone,
    ville,
    adresse,
    prix: Number.isNaN(prix) ? 0 : prix,
    nature_produit,
    fragile: isTruthyFlag(rawFragile),
    ouverture: isTruthyFlag(rawOuverture),
    hubAgence: resolveHubAgenceForVille(ville, villes),
    valid: errors.length === 0,
    errors,
    blacklistedReason: blacklisted
      ? `${blacklisted.raison} (${blacklisted.telephone})`
      : undefined,
  };
}

export function parseBulkParcelsCsv(
  rawText: string,
  villes: VilleConfig[],
  blacklist: BlacklistEntry[]
): ParsedBulkParcelRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const firstLower = lines[0].toLowerCase();
  const startIndex =
    firstLower.includes("destinataire") && firstLower.includes("telephone") ? 1 : 0;
  return lines
    .slice(startIndex)
    .map((lineText, idx) =>
      parseCsvLine(lineText, startIndex + idx + 1, villes, blacklist)
    );
}
