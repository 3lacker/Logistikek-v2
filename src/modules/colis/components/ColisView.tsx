import Link from "next/link";
import { AlertTriangle, Download } from "lucide-react";
import type { EffectiveActor } from "@/core/authorization/types";
import type { RawSearchParams } from "@/lib/validation";
import { computeParcelSlaStatus, extractDocumentBranding } from "@/lib/business/colis-rules";
import { formatMAD } from "@/lib/utils";
import { KpiGrid, type KpiCardProps } from "@/components/shared/kpi";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSystemConfig } from "@/lib/system-config";
import {
  buildColisQueryParams,
  COLIS_PAGE_SIZES,
  COLIS_STATUS_VALUES,
  parseColisListQuery,
} from "../schemas";
import {
  canAddColis,
  canBulkUpdateColisStatus,
  canEditColis,
  canEditColisInfo,
  canEditColisPrice,
  canOverrideColisTransitions,
  getAllowedStatusesForActor,
  isClientColisActor,
} from "../permissions";
import { getColisFormOptions, listColis } from "../service";
import type { ColisListRow, NormalizedColisListQuery, QuickColisTab } from "../types";
import { AddColisDialog } from "./AddColisDialog";
import { ColisTableClient } from "./ColisTableClient";

const FIELD_CLASS =
  "h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600";

const QUICK_TABS: Array<{ id: QuickColisTab; label: string; danger?: boolean }> = [
  { id: "all", label: "Tous" },
  { id: "nouveau", label: "Nouveau" },
  { id: "ramassage", label: "Ramassage" },
  { id: "entrepot", label: "Entrepôt & Transit" },
  { id: "encours", label: "En cours" },
  { id: "reporte", label: "Reporté / Relance" },
  { id: "livres", label: "Livrés" },
  { id: "retours", label: "Retours" },
  { id: "sla", label: "Retard SLA", danger: true },
];

function buildColisHref(
  query: NormalizedColisListQuery,
  overrides: Partial<NormalizedColisListQuery>
): string {
  const merged: NormalizedColisListQuery = { ...query, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(buildColisQueryParams(merged))) {
    if (value !== undefined && value !== "") params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/colis?${qs}` : "/colis";
}

function withCurrentOption(options: readonly string[], current?: string): string[] {
  if (!current || options.includes(current)) return [...options];
  return [current, ...options];
}

function QuickTabs({
  query,
  counts,
}: {
  query: NormalizedColisListQuery;
  counts: Record<QuickColisTab, number>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {QUICK_TABS.map((tab) => {
        const active = query.quickTab === tab.id;
        const count = counts[tab.id];
        return (
          <Link
            key={tab.id}
            href={buildColisHref(query, { quickTab: tab.id, page: 1 })}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? tab.danger
                  ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                  : "border-slate-900 bg-slate-900 text-white shadow-sm"
                : tab.danger && count > 0
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.danger && <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function ColisFiltersForm({
  query,
  clients,
  boutiques,
  livreurs,
  villes,
  isClientScoped,
}: {
  query: NormalizedColisListQuery;
  clients: string[];
  boutiques: string[];
  livreurs: string[];
  villes: string[];
  isClientScoped: boolean;
}) {
  const clientOptions = withCurrentOption(clients, query.client);
  const boutiqueOptions = withCurrentOption(boutiques, query.boutique);
  const livreurOptions = withCurrentOption(livreurs, query.livreur);
  const villeOptions = withCurrentOption(villes, query.ville);
  const pageSizeOptions = COLIS_PAGE_SIZES.includes(
    query.pageSize as (typeof COLIS_PAGE_SIZES)[number]
  )
    ? [...COLIS_PAGE_SIZES]
    : [...COLIS_PAGE_SIZES, query.pageSize].sort((a, b) => a - b);

  return (
    <form
      method="get"
      action="/colis"
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs print:hidden"
    >
      {query.quickTab !== "all" && <input type="hidden" name="quickTab" value={query.quickTab} />}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-6">
        <div className="col-span-2 lg:col-span-2">
          <Label htmlFor="colis-q" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Recherche
          </Label>
          <Input
            id="colis-q"
            type="search"
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Code, destinataire, téléphone, ville..."
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <Label htmlFor="colis-ville" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Ville
          </Label>
          <Select name="ville" defaultValue={query.ville ?? undefined}>
            <SelectTrigger id="colis-ville" className={FIELD_CLASS}>
              <SelectValue placeholder="Toutes les villes" />
            </SelectTrigger>
            <SelectContent>
              {villeOptions.map((ville) => (
                <SelectItem key={ville} value={ville}>
                  {ville}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!isClientScoped && (
          <div>
            <Label htmlFor="colis-client" className="mb-1 block text-[11px] font-semibold text-slate-500">
              Client / Vendeur
            </Label>
            <Select name="client" defaultValue={query.client ?? undefined}>
              <SelectTrigger id="colis-client" className={FIELD_CLASS}>
                <SelectValue placeholder="Tous les clients" />
              </SelectTrigger>
              <SelectContent>
                {clientOptions.map((client) => (
                  <SelectItem key={client} value={client}>
                    {client}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div>
          <Label htmlFor="colis-boutique" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Boutique
          </Label>
          <Select name="boutique" defaultValue={query.boutique ?? undefined}>
            <SelectTrigger id="colis-boutique" className={FIELD_CLASS}>
              <SelectValue placeholder="Toutes les boutiques" />
            </SelectTrigger>
            <SelectContent>
              {boutiqueOptions.map((boutique) => (
                <SelectItem key={boutique} value={boutique}>
                  {boutique}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-livreur" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Livreur
          </Label>
          <Select name="livreur" defaultValue={query.livreur ?? undefined}>
            <SelectTrigger id="colis-livreur" className={FIELD_CLASS}>
              <SelectValue placeholder="Tous les livreurs" />
            </SelectTrigger>
            <SelectContent>
              {livreurOptions.map((livreur) => (
                <SelectItem key={livreur} value={livreur}>
                  {livreur}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-status" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Statut
          </Label>
          <Select name="status" defaultValue={query.status}>
            <SelectTrigger id="colis-status" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tous">Tous les statuts</SelectItem>
              {COLIS_STATUS_VALUES.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-retard" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Retard
          </Label>
          <Select name="retard" defaultValue={query.retard}>
            <SelectTrigger id="colis-retard" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tous">Tous</SelectItem>
              <SelectItem value="Oui">Oui</SelectItem>
              <SelectItem value="Non">Non</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-sla" className="mb-1 block text-[11px] font-semibold text-slate-500">
            SLA
          </Label>
          <Select name="sla" defaultValue={query.sla}>
            <SelectTrigger id="colis-sla" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tous">Tous</SelectItem>
              <SelectItem value="Oui">En retard</SelectItem>
              <SelectItem value="Non">Dans les délais</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-date-type" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Type de date
          </Label>
          <Select name="dateType" defaultValue={query.dateType}>
            <SelectTrigger id="colis-date-type" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date_creation">Date création</SelectItem>
              <SelectItem value="date_modification">Date modification</SelectItem>
              <SelectItem value="date_livraison">Date livraison</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-date-from" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Date début
          </Label>
          <Input
            id="colis-date-from"
            type="date"
            name="dateFrom"
            defaultValue={query.dateFrom ?? ""}
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <Label htmlFor="colis-date-to" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Date fin
          </Label>
          <Input
            id="colis-date-to"
            type="date"
            name="dateTo"
            defaultValue={query.dateTo ?? ""}
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <Label htmlFor="colis-sort" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Trier par
          </Label>
          <Select name="sort" defaultValue={query.sort}>
            <SelectTrigger id="colis-sort" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Plus récents</SelectItem>
              <SelectItem value="date_creation">Date création</SelectItem>
              <SelectItem value="date_modification">Date modification</SelectItem>
              <SelectItem value="date_livraison">Date livraison</SelectItem>
              <SelectItem value="code_suivi">Code d’envoi</SelectItem>
              <SelectItem value="destinataire">Destinataire</SelectItem>
              <SelectItem value="client">Client</SelectItem>
              <SelectItem value="boutique">Boutique</SelectItem>
              <SelectItem value="ville">Ville</SelectItem>
              <SelectItem value="prix">Montant</SelectItem>
              <SelectItem value="status">Statut</SelectItem>
              <SelectItem value="livreur">Livreur</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-direction" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Sens
          </Label>
          <Select name="direction" defaultValue={query.direction}>
            <SelectTrigger id="colis-direction" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Décroissant</SelectItem>
              <SelectItem value="asc">Croissant</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="colis-page-size" className="mb-1 block text-[11px] font-semibold text-slate-500">
            Par page
          </Label>
          <Select name="pageSize" defaultValue={String(query.pageSize)}>
            <SelectTrigger id="colis-page-size" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} / page
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" size="sm" className="h-9 flex-1 text-xs">
            Filtrer
          </Button>
          <Button asChild variant="secondary" size="sm" className="h-9 text-xs">
            <Link href="/colis">Réinitialiser</Link>
          </Button>
        </div>
      </div>
    </form>
  );
}

export async function ColisView({
  actor,
  searchParams,
}: {
  actor: EffectiveActor;
  searchParams: RawSearchParams;
}) {
  const query = parseColisListQuery(searchParams);
  const [result, formOptions, systemConfig] = await Promise.all([
    listColis(actor, query),
    getColisFormOptions(actor),
    getSystemConfig(),
  ]);

  const villes = formOptions.villes;
  const rows: ColisListRow[] = result.items.map((colis) => ({
    colis,
    sla: computeParcelSlaStatus(colis, villes),
    allowedStatuses: getAllowedStatusesForActor(actor, colis),
    canEditInfo: canEditColisInfo(actor, colis),
    canChangeStatus: canEditColis(actor),
  }));

  const canCreate = canAddColis(actor);
  const branding = extractDocumentBranding(systemConfig);
  const isClientScoped = isClientColisActor(actor);
  const maxNoResponseAttempts = systemConfig.maxNoResponseAttempts ?? 3;
  const countsByTab = result.counts as unknown as Record<QuickColisTab, number>;
  const kpiItems: KpiCardProps[] = [
    {
      id: "total",
      label: "Total colis",
      value: result.kpis.total,
      subtext: "Tous statuts dans votre périmètre",
      accent: "slate",
    },
    {
      id: "encours",
      label: "En cours",
      value: result.kpis.enCours,
      subtext: `${result.counts.encours} en livraison`,
      accent: "blue",
    },
    {
      id: "livres",
      label: "Livrés",
      value: result.kpis.livres,
      subtext: `COD livré : ${formatMAD(result.kpis.deliveredCod)}`,
      accent: "emerald",
    },
    {
      id: "sla",
      label: "Retard SLA",
      value: result.kpis.retardsSla,
      subtext: `${result.counts.retours} retour(s) / échec(s)`,
      accent: "rose",
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        kicker="Opérations"
        title="Liste Colis"
        description={`Consulter les informations et gérer l’état de vos colis (${result.total} sur ${result.counts.all}).`}
        actions={
          <>
            {canCreate && (
              <Button asChild variant="outline" size="sm" className="text-xs font-semibold">
                <Link href="/colis/import">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Importer CSV
                </Link>
              </Button>
            )}
            {canCreate && (
              <AddColisDialog
                options={formOptions}
                isClientScoped={isClientScoped}
                actorClientName={actor.clientName}
              />
            )}
          </>
        }
      />

      <KpiGrid items={kpiItems} columns={4} />
      <QuickTabs query={query} counts={countsByTab} />

      <ColisFiltersForm
        query={query}
        clients={result.options.clients}
        boutiques={result.options.boutiques}
        livreurs={result.options.livreurs}
        villes={result.options.villes.map((ville) => ville.ville)}
        isClientScoped={isClientScoped}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <ColisTableClient
          rows={rows}
          options={formOptions}
          branding={branding}
          canEditPrice={canEditColisPrice(actor)}
          canBulkStatus={canBulkUpdateColisStatus(actor)}
          canOverrideTransitions={canOverrideColisTransitions(actor)}
          isClientScoped={isClientScoped}
          maxNoResponseAttempts={maxNoResponseAttempts}
        />
        <div className="px-4 pb-2">
          <Pagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            basePath="/colis"
            searchParams={buildColisQueryParams({ ...query, page: result.page })}
          />
        </div>
      </div>
    </div>
  );
}
