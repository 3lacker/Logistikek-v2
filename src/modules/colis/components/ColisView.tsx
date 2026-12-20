import Link from "next/link";
import { AlertTriangle, Download } from "lucide-react";
import type { EffectiveActor } from "@/core/authorization/types";
import type { RawSearchParams } from "@/lib/validation";
import { computeParcelSlaStatus, extractDocumentBranding } from "@/lib/business/colis-rules";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { getSystemConfig } from "@/lib/system-config";
import {
  buildColisQueryParams,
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
import { ColisFiltersBar } from "./ColisFiltersBar";
import { ColisTableClient } from "./ColisTableClient";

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

      <QuickTabs query={query} counts={countsByTab} />

      <ColisFiltersBar
        key={JSON.stringify(query)}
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
