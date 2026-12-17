import type { Permission } from "@/core/authorization/catalogue/permissionCatalog";

export type { Permission };

export const USER_ROLES = [
  "admin", "agent", "agence", "client", "client_user", "livreur", "ramasseur",
] as const;

export type UserRoleMode = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRoleMode {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

/* -------------------------------------------------------------------------- */
/* Parcels                                                                    */
/* -------------------------------------------------------------------------- */

export type ColisStatus =
  | "Nouveau"
  | "Attente De Ramassage"
  | "Ramassé"
  | "En cours de livraison"
  | "Livré"
  | "Reporté"
  | "Injoignable"
  | "Retourné"
  | "Refusé"
  | "Annulé"
  | "Entrepôt"
  | "Pas de réponse"
  | "Préparé"
  | "Expédié"
  | "Reçu livreur"
  | "Reçu par agence"
  | "Retourné à l'agence"
  | "Retourné à l'agence Principale"
  | "Retour en transit"
  | "Retour expédié";

export type BillingStatus = "Non Facturé" | "Facturé" | "Payé";

export interface ColisMessage {
  sender: string;
  text: string;
  date: string;
}

export type ParcelEventType =
  | "created"
  | "status_change"
  | "dispatch"
  | "scan"
  | "message"
  | "billing"
  | "reschedule"
  | "return";

export interface ParcelEvent {
  id: string;
  timestamp: string;
  eventType: ParcelEventType;
  fromStatus?: ColisStatus;
  toStatus?: ColisStatus;
  actorName: string;
  actorRole:
    | "Admin"
    | "Client"
    | "Livreur"
    | "Ramasseur"
    | "Agence"
    | "Destinataire"
    | "API";
  location?: string;
  channel: "Web" | "Mobile" | "Scanner" | "API" | "Portail Suivi";
  reasonCode?: string;
  note?: string;
  proofImageDataUrl?: string;
  signatureDataUrl?: string;
}

export interface ParcelSlaResult {
  isOverdue: boolean;
  expectedHours: number;
  elapsedHours: number;
  remainingHours: number;
  hubAgence?: string;
}

export interface Colis {
  id: string;
  code_suivi: string;
  destinataire: string;
  telephone: string;
  client: string;
  boutique: string;
  status: ColisStatus;
  etat_facturation: BillingStatus;
  ville: string;
  prix: number;
  date_creation: string;
  date_modification?: string;
  date_livraison?: string;
  adresse: string;
  nature_produit: string;
  remarque?: string;
  fragile?: boolean;
  emballage?: boolean;
  echange?: boolean;
  frais_fragile?: number;
  frais_emballage?: number;
  ouverture?: boolean;
  essayage?: boolean;
  type_colis?: "Normal" | "Stock" | "Échange";
  retard?: boolean;
  livreur?: string;
  agence?: string;
  agence_ramassage?: string;
  motif_report?: string;
  date_reportee?: string;
  messages?: ColisMessage[];
  history?: ParcelEvent[];
  stockId?: string;
  stockVariationId?: string;
  proofImageDataUrl?: string;
  signatureDataUrl?: string;
  noResponseAttemptCount?: number;
}

/* -------------------------------------------------------------------------- */
/* Documents & configuration                                                  */
/* -------------------------------------------------------------------------- */

export interface DocumentBranding {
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
}

export interface FactureLivreurConfig {
  prefix: string;
  autoValidateOnDeposit: boolean;
  requireReceiptAttachment: boolean;
  showQrOnInvoice: boolean;
  settlementDelayDays: number;
  footerNote: string;
}

export interface SystemConfig {
  companyName: string;
  logoDataUrl?: string;
  companyActivity?: string;
  legalDisclaimer?: string;
  address?: string;
  website?: string;
  whatsapp?: string;
  instagram?: string;
  facebook?: string;
  twitter?: string;
  youtube?: string;
  ramadanStart: string;
  ramadanEnd: string;
  supportPhone: string;
  supportEmail?: string;
  defaultCommission: number;
  maxNoResponseAttempts?: number;
  factureLivreurConfig?: FactureLivreurConfig;
  requireDeliveryProof?: boolean;
  requireDeliverySignature?: boolean;
  requireDeliveryOtp?: boolean;
}

export interface VilleConfig {
  id: string;
  ville: string;
  region: string;
  hubAgence?: string;
  agences?: string[];
  prixLivraison: number;
  prixRetour: number;
  prixAnnulation?: number;
  delaiHeures: number;
  tarifConfigured?: boolean;
  active: boolean;
}

export interface EmballageConfig {
  id: string;
  nom: string;
  dimensions: string;
  prix: number;
  stock: number;
  imageDataUrl?: string;
  active: boolean;
}

export interface BlacklistEntry {
  id: string;
  telephone: string;
  raison: string;
  description: string;
  blackliste_par: string;
  date: string;
  expiration: string;
  statut: "Actif" | "Inactif";
}

export interface StockVariation {
  id: string;
  label: string;
  sku: string;
  qte: number;
}
