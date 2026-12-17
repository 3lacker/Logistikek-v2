import type {
  Colis as PrismaColis,
  ColisMessage as PrismaColisMessage,
  ParcelEvent as PrismaParcelEvent,
  Prisma,
} from "@prisma/client";
import type {
  BillingStatus,
  ColisMessage,
  ColisStatus,
  ParcelEvent,
  ParcelEventType,
} from "@/lib/types";
import type { ColisRecord } from "../types";

export type ColisWithRelations = PrismaColis & {
  events: PrismaParcelEvent[];
  messages: PrismaColisMessage[];
};

const KNOWN_EVENT_TYPES: ReadonlySet<string> = new Set<ParcelEventType>([
  "created",
  "status_change",
  "dispatch",
  "scan",
  "message",
  "billing",
  "reschedule",
  "return",
]);

const ACTOR_ROLE_MAP: Record<string, ParcelEvent["actorRole"]> = {
  admin: "Admin",
  client: "Client",
  livreur: "Livreur",
  ramasseur: "Ramasseur",
  agence: "Agence",
  destinataire: "Destinataire",
  api: "API",
};

function normalizeEventType(value: string): ParcelEventType {
  const lowered = value.trim().toLowerCase();
  if (KNOWN_EVENT_TYPES.has(lowered)) return lowered as ParcelEventType;
  if (lowered === "status") return "status_change";
  return "status_change";
}

function normalizeActorRole(value: string): ParcelEvent["actorRole"] {
  const mapped = ACTOR_ROLE_MAP[value.trim().toLowerCase()];
  if (mapped) return mapped;
  if (
    value === "Admin" ||
    value === "Client" ||
    value === "Livreur" ||
    value === "Ramasseur" ||
    value === "Agence" ||
    value === "Destinataire" ||
    value === "API"
  ) {
    return value;
  }
  return "Admin";
}

function normalizeChannel(value: string): ParcelEvent["channel"] {
  if (
    value === "Web" ||
    value === "Mobile" ||
    value === "Scanner" ||
    value === "API" ||
    value === "Portail Suivi"
  ) {
    return value;
  }
  if (value === "web") return "Web";
  if (value === "mobile") return "Mobile";
  if (value === "scanner") return "Scanner";
  if (value === "api") return "API";
  return "Web";
}

export function toParcelEvent(row: PrismaParcelEvent): ParcelEvent {
  return {
    id: row.id,
    timestamp: row.timestamp,
    eventType: normalizeEventType(row.eventType),
    ...(row.fromStatus ? { fromStatus: row.fromStatus as ColisStatus } : {}),
    ...(row.toStatus ? { toStatus: row.toStatus as ColisStatus } : {}),
    actorName: row.actorName,
    actorRole: normalizeActorRole(row.actorRole),
    ...(row.location ? { location: row.location } : {}),
    channel: normalizeChannel(row.channel),
    ...(row.reasonCode ? { reasonCode: row.reasonCode } : {}),
    ...(row.note ? { note: row.note } : {}),
    ...(row.proofImageDataUrl ? { proofImageDataUrl: row.proofImageDataUrl } : {}),
    ...(row.signatureDataUrl ? { signatureDataUrl: row.signatureDataUrl } : {}),
  };
}

export function toColisMessage(row: PrismaColisMessage): ColisMessage {
  return { sender: row.sender, text: row.text, date: row.date };
}

export function toColisRecord(row: ColisWithRelations): ColisRecord {
  const stockRestored = Boolean(
    row.stockId && (row.status === "Retourné" || row.status === "Annulé")
  );
  return {
    id: row.id,
    code_suivi: row.codeSuivi,
    destinataire: row.destinataire,
    telephone: row.telephone,
    client: row.clientName,
    boutique: row.boutique,
    status: row.status as ColisStatus,
    etat_facturation: row.etatFacturation as BillingStatus,
    ville: row.ville,
    prix: row.prix,
    date_creation: row.dateCreation,
    ...(row.dateModification ? { date_modification: row.dateModification } : {}),
    ...(row.dateLivraison ? { date_livraison: row.dateLivraison } : {}),
    adresse: row.adresse,
    nature_produit: row.natureProduit,
    ...(row.remarque ? { remarque: row.remarque } : {}),
    fragile: row.fragile,
    emballage: row.emballage,
    echange: row.echange,
    ...(row.fraisFragile !== null ? { frais_fragile: row.fraisFragile } : {}),
    ...(row.fraisEmballage !== null ? { frais_emballage: row.fraisEmballage } : {}),
    ouverture: row.ouverture,
    essayage: row.essayage,
    type_colis: (row.typeColis as ColisRecord["type_colis"]) ?? "Normal",
    retard: row.retard,
    ...(row.livreur ? { livreur: row.livreur } : {}),
    ...(row.agence ? { agence: row.agence } : {}),
    ...(row.agenceRamassage ? { agence_ramassage: row.agenceRamassage } : {}),
    ...(row.motifReport ? { motif_report: row.motifReport } : {}),
    ...(row.dateReportee ? { date_reportee: row.dateReportee } : {}),
    ...(row.stockId ? { stockId: row.stockId } : {}),
    ...(row.stockVariationId ? { stockVariationId: row.stockVariationId } : {}),
    ...(row.proofImageDataUrl ? { proofImageDataUrl: row.proofImageDataUrl } : {}),
    ...(row.signatureDataUrl ? { signatureDataUrl: row.signatureDataUrl } : {}),
    noResponseAttemptCount: row.noResponseAttemptCount,
    history: row.events.map(toParcelEvent),
    messages: row.messages.map(toColisMessage),
    ...(stockRestored
      ? { stockRestored: true, stockRestoredAt: row.updatedAt.toISOString() }
      : {}),
  };
}

export function colisCreateData(
  record: ColisRecord
): Prisma.ColisUncheckedCreateInput {
  return {
    id: record.id,
    codeSuivi: record.code_suivi,
    destinataire: record.destinataire,
    telephone: record.telephone,
    clientName: record.client,
    boutique: record.boutique,
    status: record.status,
    etatFacturation: record.etat_facturation,
    ville: record.ville,
    prix: record.prix,
    dateCreation: record.date_creation,
    dateModification: record.date_modification ?? null,
    dateLivraison: record.date_livraison ?? null,
    adresse: record.adresse,
    natureProduit: record.nature_produit,
    remarque: record.remarque ?? null,
    fragile: Boolean(record.fragile),
    emballage: Boolean(record.emballage),
    echange: Boolean(record.echange),
    fraisFragile: record.frais_fragile ?? null,
    fraisEmballage: record.frais_emballage ?? null,
    ouverture: Boolean(record.ouverture),
    essayage: Boolean(record.essayage),
    typeColis: record.type_colis ?? "Normal",
    retard: Boolean(record.retard),
    livreur: record.livreur ?? null,
    agence: record.agence ?? null,
    agenceRamassage: record.agence_ramassage ?? null,
    motifReport: record.motif_report ?? null,
    dateReportee: record.date_reportee ?? null,
    stockId: record.stockId ?? null,
    stockVariationId: record.stockVariationId ?? null,
    proofImageDataUrl: record.proofImageDataUrl ?? null,
    signatureDataUrl: record.signatureDataUrl ?? null,
    noResponseAttemptCount: record.noResponseAttemptCount ?? 0,
  };
}

export function colisUpdateData(record: ColisRecord): Prisma.ColisUncheckedUpdateInput {
  return {
    codeSuivi: record.code_suivi,
    destinataire: record.destinataire,
    telephone: record.telephone,
    clientName: record.client,
    boutique: record.boutique,
    status: record.status,
    etatFacturation: record.etat_facturation,
    ville: record.ville,
    prix: record.prix,
    dateCreation: record.date_creation,
    dateModification: record.date_modification ?? null,
    dateLivraison: record.date_livraison ?? null,
    adresse: record.adresse,
    natureProduit: record.nature_produit,
    remarque: record.remarque ?? null,
    fragile: Boolean(record.fragile),
    emballage: Boolean(record.emballage),
    echange: Boolean(record.echange),
    fraisFragile: record.frais_fragile ?? null,
    fraisEmballage: record.frais_emballage ?? null,
    ouverture: Boolean(record.ouverture),
    essayage: Boolean(record.essayage),
    typeColis: record.type_colis ?? "Normal",
    retard: Boolean(record.retard),
    livreur: record.livreur ?? null,
    agence: record.agence ?? null,
    agenceRamassage: record.agence_ramassage ?? null,
    motifReport: record.motif_report ?? null,
    dateReportee: record.date_reportee ?? null,
    stockId: record.stockId ?? null,
    stockVariationId: record.stockVariationId ?? null,
    proofImageDataUrl: record.proofImageDataUrl ?? null,
    signatureDataUrl: record.signatureDataUrl ?? null,
    noResponseAttemptCount: record.noResponseAttemptCount ?? 0,
  };
}
