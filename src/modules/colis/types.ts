import type {
  BlacklistEntry,
  Colis,
  ColisMessage,
  ColisStatus,
  DocumentBranding,
  EmballageConfig,
  ParcelEvent,
  ParcelEventType,
  ParcelSlaResult,
  SystemConfig,
  VilleConfig,
} from "@/lib/types";
import type { EffectiveActor } from "@/core/authorization/types";

export type {
  BlacklistEntry,
  Colis,
  ColisMessage,
  ColisStatus,
  DocumentBranding,
  EmballageConfig,
  EffectiveActor,
  ParcelEvent,
  ParcelEventType,
  ParcelSlaResult,
  SystemConfig,
  VilleConfig,
};

export type ColisRecord = Colis & {
  stockRestored?: boolean;
  stockRestoredAt?: string;
};

export type QuickColisTab =
  | "all"
  | "nouveau"
  | "ramassage"
  | "entrepot"
  | "encours"
  | "reporte"
  | "livres"
  | "retours"
  | "sla";

export type ColisSortField =
  | "recent"
  | "date_creation"
  | "date_modification"
  | "date_livraison"
  | "code_suivi"
  | "destinataire"
  | "client"
  | "boutique"
  | "ville"
  | "prix"
  | "status"
  | "livreur";

export type ColisDateType = "date_creation" | "date_modification" | "date_livraison";
export type ColisSortDirection = "asc" | "desc";
export type ColisTriFilter = "Tous" | "Oui" | "Non";

export interface ColisListQuery {
  q?: string;
  search?: string;
  status?: ColisStatus | "Tous";
  quickTab?: QuickColisTab;
  ville?: string;
  client?: string;
  vendeur?: string;
  boutique?: string;
  livreur?: string;
  dateType?: ColisDateType;
  dateFrom?: string;
  date_from?: string;
  dateTo?: string;
  date_to?: string;
  retard?: ColisTriFilter;
  sla?: ColisTriFilter;
  page?: number;
  pageSize?: number;
  sort?: ColisSortField;
  direction?: ColisSortDirection;
}

export interface NormalizedColisListQuery {
  q?: string;
  status: ColisStatus | "Tous";
  quickTab: QuickColisTab;
  ville?: string;
  client?: string;
  boutique?: string;
  livreur?: string;
  dateType: ColisDateType;
  dateFrom?: string;
  dateTo?: string;
  retard: ColisTriFilter;
  sla: ColisTriFilter;
  page: number;
  pageSize: number;
  sort: ColisSortField;
  direction: ColisSortDirection;
}

export interface ColisQuickCounts {
  all: number;
  nouveau: number;
  ramassage: number;
  entrepot: number;
  encours: number;
  reporte: number;
  livres: number;
  retours: number;
  sla: number;
}

export interface ColisKpis {
  total: number;
  enCours: number;
  livres: number;
  echoues: number;
  retours: number;
  retardsSla: number;
  totalCod: number;
  deliveredCod: number;
}

export type VilleOption = Pick<
  VilleConfig,
  | "id"
  | "ville"
  | "region"
  | "hubAgence"
  | "prixLivraison"
  | "prixRetour"
  | "prixAnnulation"
  | "delaiHeures"
  | "tarifConfigured"
  | "active"
>;

export interface ClientOption {
  nom: string;
  ville?: string;
  agence?: string;
}

export interface BoutiqueOption {
  nom: string;
  client: string;
  ville?: string;
}

export interface AgenceOption {
  nom: string;
  region?: string;
}

export interface StockVariationOption {
  id: string;
  label: string;
  sku: string;
  qte: number;
}

export interface StockOption {
  id: string;
  ref: string;
  client: string;
  agence: string;
  produit: string;
  stock: number;
  en_cours: number;
  livre: number;
  prix: number;
  etat: string;
  status: string;
  variations: StockVariationOption[];
}

export interface EmballageOption {
  id: string;
  nom: string;
  dimensions: string;
  prix: number;
  active: boolean;
}

export interface ColisFormOptions {
  villes: VilleOption[];
  clients: ClientOption[];
  boutiques: BoutiqueOption[];
  agences: AgenceOption[];
  stocks: StockOption[];
  emballages: EmballageOption[];
}

export interface ColisFilterOptions {
  villes: VilleOption[];
  clients: string[];
  boutiques: string[];
  livreurs: string[];
}

export interface ColisListResult {
  items: ColisRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: ColisQuickCounts;
  kpis: ColisKpis;
  options: ColisFilterOptions;
}

export interface ColisListRow {
  colis: ColisRecord;
  sla: ParcelSlaResult;
  allowedStatuses: ColisStatus[];
  canEditInfo: boolean;
  canChangeStatus: boolean;
}

export interface ColisDetailResult {
  colis: ColisRecord;
  history: ParcelEvent[];
  sla: ParcelSlaResult;
  allowedStatuses: ColisStatus[];
  canEditInfo: boolean;
  canChangeStatus: boolean;
  allowOverride: boolean;
}

export interface ColisCreateInput {
  code_suivi?: string;
  destinataire: string;
  telephone: string;
  ville: string;
  adresse: string;
  prix: number;
  nature_produit?: string;
  boutique?: string;
  client?: string;
  agence_ramassage?: string;
  type_colis?: "Normal" | "Stock" | "Échange";
  fragile?: boolean;
  emballage?: boolean;
  emballageId?: string;
  echange?: boolean;
  ouverture?: boolean;
  essayage?: boolean;
  remarque?: string;
  stockId?: string;
  stockVariationId?: string;
  frais_fragile?: number;
  frais_emballage?: number;
}

export interface ColisUpdateInput {
  destinataire?: string;
  telephone?: string;
  ville?: string;
  adresse?: string;
  boutique?: string;
  prix?: number;
  nature_produit?: string;
  remarque?: string;
  fragile?: boolean;
  emballage?: boolean;
  echange?: boolean;
  ouverture?: boolean;
  essayage?: boolean;
  type_colis?: "Normal" | "Stock" | "Échange";
}

export interface ColisStatusUpdateInput {
  status: ColisStatus;
  note?: string;
  reasonCode?: string;
  motif_report?: string;
  date_reportee?: string;
  proofImageDataUrl?: string;
  signatureDataUrl?: string;
  channel?: ParcelEvent["channel"];
  allowOverride?: boolean;
}

export interface ColisBulkStatusError {
  id: string;
  message: string;
}

export interface ColisBulkStatusResult {
  updated: ColisRecord[];
  skipped: string[];
  errors: ColisBulkStatusError[];
}

export interface ColisStatusUpdateResult {
  colis: ColisRecord;
  effectiveStatus: ColisStatus;
}

export interface ColisCsvPreviewRow {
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
  blacklisted: boolean;
  importable: boolean;
}

export interface ColisCsvSummary {
  total: number;
  importable: number;
  blacklisted: number;
  invalid: number;
}

export interface ColisCsvPreviewResult {
  rows: ColisCsvPreviewRow[];
  summary: ColisCsvSummary;
  client: string;
  boutique: string;
}

export interface ColisCsvImportRowError {
  line: number;
  errors: string[];
  blacklistedReason?: string;
}

export interface ColisCsvImportResult {
  imported: number;
  created: ColisRecord[];
  rejected: ColisCsvImportRowError[];
  summary: ColisCsvSummary;
}

export interface ColisCsvPreviewActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  preview?: ColisCsvPreviewResult;
}

export interface ColisCsvImportActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  result?: ColisCsvImportResult;
}

export const INITIAL_CSV_PREVIEW_STATE: ColisCsvPreviewActionState = { ok: false };
export const INITIAL_CSV_IMPORT_STATE: ColisCsvImportActionState = { ok: false };

export interface ApplyParcelWorkflowUpdateInput {
  codes: string[];
  status?: ColisStatus;
  patch?: Partial<ColisRecord>;
  event?: Omit<ParcelEvent, "id" | "timestamp" | "fromStatus" | "toStatus">;
  allowedFrom?: ColisStatus[];
  setStockRestored?: boolean;
}

export interface ApplyParcelWorkflowUpdateResult {
  updated: ColisRecord[];
  skipped: string[];
}

export type { EffectiveActor as ColisActor };
