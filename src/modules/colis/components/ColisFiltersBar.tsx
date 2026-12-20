"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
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
import { SearchableSelect, type SearchableOption } from "@/components/shared/searchable-select";
import {
  COLIS_PAGE_SIZES,
  COLIS_STATUS_VALUES,
} from "../schemas";
import type { NormalizedColisListQuery } from "../types";

const FIELD_CLASS =
  "h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600";

function withCurrentOption(options: readonly string[], current?: string): string[] {
  if (!current || options.includes(current)) return [...options];
  return [current, ...options];
}

function hasActiveAdvancedFilters(query: NormalizedColisListQuery): boolean {
  return Boolean(
    query.ville ||
      query.client ||
      query.boutique ||
      query.livreur ||
      query.status !== "Tous" ||
      query.retard !== "Tous" ||
      query.sla !== "Tous" ||
      query.dateType !== "date_creation" ||
      query.dateFrom ||
      query.dateTo ||
      query.sort !== "recent" ||
      query.direction !== "desc" ||
      query.pageSize !== 10
  );
}

export interface ColisFiltersBarProps {
  query: NormalizedColisListQuery;
  clients: string[];
  boutiques: string[];
  livreurs: string[];
  villes: string[];
  isClientScoped: boolean;
}

export function ColisFiltersBar({
  query,
  clients,
  boutiques,
  livreurs,
  villes,
  isClientScoped,
}: ColisFiltersBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(() =>
    hasActiveAdvancedFilters(query)
  );
  const [ville, setVille] = useState(query.ville ?? "");
  const [client, setClient] = useState(query.client ?? "");
  const [boutique, setBoutique] = useState(query.boutique ?? "");
  const [livreur, setLivreur] = useState(query.livreur ?? "");

  const villeOptions: SearchableOption[] = [
    { value: "", label: "Toutes les villes" },
    ...withCurrentOption(villes, query.ville).map((item) => ({
      value: item,
      label: item,
    })),
  ];
  const clientOptions: SearchableOption[] = isClientScoped
    ? []
    : [
        { value: "", label: "Tous les clients" },
        ...withCurrentOption(clients, query.client).map((item) => ({
          value: item,
          label: item,
        })),
      ];
  const boutiqueOptions: SearchableOption[] = [
    { value: "", label: "Toutes les boutiques" },
    ...withCurrentOption(boutiques, query.boutique).map((item) => ({
      value: item,
      label: item,
    })),
  ];
  const livreurOptions: SearchableOption[] = [
    { value: "", label: "Tous les livreurs" },
    ...withCurrentOption(livreurs, query.livreur).map((item) => ({
      value: item,
      label: item,
    })),
  ];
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
      {query.quickTab !== "all" && (
        <input type="hidden" name="quickTab" value={query.quickTab} />
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Label htmlFor="colis-q" className="sr-only">
            Recherche
          </Label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            id="colis-q"
            type="search"
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Rechercher par code, destinataire, téléphone, ville..."
            className="h-10 w-full rounded-lg border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="secondary" size="sm" className="h-10 text-xs font-semibold">
            <Link href="/colis">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 text-xs font-semibold"
            aria-expanded={showAdvanced}
            aria-controls="colis-advanced-filters"
            onClick={() => setShowAdvanced((value) => !value)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filtres avancés
          </Button>
        </div>
      </div>

      {showAdvanced && (
        <div
          id="colis-advanced-filters"
          className="space-y-3 border-t border-slate-100 pt-3"
        >
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-6">
            <div>
              <Label htmlFor="colis-ville" className="mb-1 block text-[11px] font-semibold text-slate-500">
                Ville
              </Label>
              <SearchableSelect
                id="colis-ville"
                name="ville"
                value={ville}
                onValueChange={setVille}
                options={villeOptions}
                placeholder="Toutes les villes"
                searchPlaceholder="Rechercher une ville..."
              />
            </div>
            {!isClientScoped && (
              <div>
                <Label htmlFor="colis-client" className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Client / Vendeur
                </Label>
                <SearchableSelect
                  id="colis-client"
                  name="client"
                  value={client}
                  onValueChange={setClient}
                  options={clientOptions}
                  placeholder="Tous les clients"
                  searchPlaceholder="Rechercher un client..."
                />
              </div>
            )}
            <div>
              <Label htmlFor="colis-boutique" className="mb-1 block text-[11px] font-semibold text-slate-500">
                Boutique
              </Label>
              <SearchableSelect
                id="colis-boutique"
                name="boutique"
                value={boutique}
                onValueChange={setBoutique}
                options={boutiqueOptions}
                placeholder="Toutes les boutiques"
                searchPlaceholder="Rechercher une boutique..."
              />
            </div>
            <div>
              <Label htmlFor="colis-livreur" className="mb-1 block text-[11px] font-semibold text-slate-500">
                Livreur
              </Label>
              <SearchableSelect
                id="colis-livreur"
                name="livreur"
                value={livreur}
                onValueChange={setLivreur}
                options={livreurOptions}
                placeholder="Tous les livreurs"
                searchPlaceholder="Rechercher un livreur..."
              />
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
            <div className="flex items-end">
              <Button type="submit" size="sm" className="h-9 w-full text-xs font-semibold">
                Filtrer
              </Button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
