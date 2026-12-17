"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckSquare, Download, Eye } from "lucide-react";
import { toast } from "sonner";
import type { DocumentBranding } from "@/lib/types";
import { DEFAULT_EMBALLAGE_FEE, DEFAULT_FRAGILE_FEE } from "@/lib/business/colis-rules";
import { formatDate, formatMAD } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ColisFormOptions, ColisListRow, ColisRecord } from "../types";
import { ColisPrintButton } from "./ColisPrintButton";
import { EditColisDialog } from "./EditColisDialog";
import { ColisStatusDialog } from "./ColisStatusDialog";
import { BulkStatusDialog } from "./BulkStatusDialog";

export interface ColisTableClientProps {
  rows: ColisListRow[];
  options: ColisFormOptions;
  branding: DocumentBranding;
  canEditPrice: boolean;
  canBulkStatus: boolean;
  canOverrideTransitions?: boolean;
  isClientScoped: boolean;
  maxNoResponseAttempts: number;
}

function extraFees(colis: ColisRecord): number {
  const fragileFee =
    typeof colis.frais_fragile === "number"
      ? colis.frais_fragile
      : colis.fragile
        ? DEFAULT_FRAGILE_FEE
        : 0;
  const emballageFee =
    typeof colis.frais_emballage === "number"
      ? colis.frais_emballage
      : colis.emballage
        ? DEFAULT_EMBALLAGE_FEE
        : 0;
  return fragileFee + emballageFee;
}

function escapeCsvValue(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  return `"${raw.replace(/"/g, '""')}"`;
}

function downloadCsv(parcels: ColisRecord[]): void {
  const headers = [
    "Code d'envoi",
    "Destinataire",
    "Téléphone",
    "Client",
    "Boutique",
    "Type",
    "Statut",
    "Ville",
    "Livreur",
    "Montant",
    "Date Création",
    "Date Livraison",
  ];
  const lines = [
    headers.map(escapeCsvValue).join(","),
    ...parcels.map((colis) =>
      [
        colis.code_suivi,
        colis.destinataire,
        colis.telephone,
        colis.client,
        colis.boutique,
        colis.type_colis || "Normal",
        colis.status,
        colis.ville,
        colis.livreur || "",
        colis.prix,
        colis.date_creation,
        colis.date_livraison || "",
      ]
        .map(escapeCsvValue)
        .join(",")
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "colis_logistikek.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function ColisTableClient({
  rows,
  options,
  branding,
  canEditPrice,
  canBulkStatus,
  canOverrideTransitions = false,
  isClientScoped,
  maxNoResponseAttempts,
}: ColisTableClientProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const selectedRows = rows.filter((row) => selectedIds.includes(row.colis.id));
  const allSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.colis.id));

  const toggleOne = (id: string) =>
    setSelectedIds((previous) =>
      previous.includes(id) ? previous.filter((entry) => entry !== id) : [...previous, id]
    );
  const toggleAll = () =>
    setSelectedIds(allSelected ? [] : rows.map((row) => row.colis.id));

  const handleExport = () => {
    if (rows.length === 0) return;
    downloadCsv(rows.map((row) => row.colis));
    toast.success("Exportation terminée", {
      description: `${rows.length} colis exportés depuis la page courante.`,
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {selectedRows.length > 0 ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-semibold text-blue-900">
                <CheckSquare className="h-4 w-4 text-blue-600" aria-hidden="true" />
                {selectedRows.length} colis sélectionné(s)
              </span>
              <ColisPrintButton
                parcels={selectedRows.map((row) => row.colis)}
                villes={options.villes}
                branding={branding}
                label={`Imprimer sélection (${selectedRows.length})`}
              />
              {canBulkStatus && (
                <Button type="button" size="sm" onClick={() => setBulkOpen(true)} className="text-xs">
                  Changer statut
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                Effacer
              </Button>
            </>
          ) : (
            <span className="text-slate-500">
              Sélectionnez des colis pour l’impression ou le changement de statut groupé.
            </span>
          )}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={rows.length === 0}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Exporter CSV
        </Button>
      </div>

      <Table className="text-xs">
        <TableHeader>
          <TableRow className="bg-slate-50 font-semibold text-slate-600">
            <TableHead className="w-8 px-3">
              <Checkbox
                aria-label="Sélectionner tous les colis de la page"
                checked={allSelected}
                onCheckedChange={() => toggleAll()}
              />
            </TableHead>
            <TableHead className="px-3">Code d’envoi</TableHead>
            <TableHead className="px-3">Destinataire</TableHead>
            <TableHead className="px-3">
              {isClientScoped ? "Boutique" : "Client / Boutique"}
            </TableHead>
            <TableHead className="px-3">Statut</TableHead>
            <TableHead className="px-3">Ville</TableHead>
            <TableHead className="px-3 text-right">Montant</TableHead>
            <TableHead className="px-3">Dates</TableHead>
            <TableHead className="px-3 text-center">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="px-3 py-8 text-center text-slate-400">
                Aucun colis ne correspond à vos critères de recherche.
              </TableCell>
            </TableRow>
          ) : (
            rows.map(({ colis, sla, allowedStatuses, canEditInfo, canChangeStatus }) => {
              const isSelected = selectedIds.includes(colis.id);
              const fees = extraFees(colis);
              return (
                <TableRow key={colis.id} className={isSelected ? "bg-blue-50/40" : undefined}>
                  <TableCell className="px-3 py-2.5">
                    <Checkbox
                      aria-label={`Sélectionner ${colis.code_suivi}`}
                      checked={isSelected}
                      onCheckedChange={() => toggleOne(colis.id)}
                    />
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <Link
                      href={`/colis/${encodeURIComponent(colis.id)}`}
                      className="font-mono text-xs font-bold text-slate-900 underline decoration-dotted underline-offset-2 hover:text-blue-600"
                    >
                      {colis.code_suivi}
                    </Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {sla.isOverdue && (
                        <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          Retard SLA
                        </span>
                      )}
                      {colis.fragile && (
                        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                          Fragile
                        </span>
                      )}
                      {colis.type_colis && colis.type_colis !== "Normal" && (
                        <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          {colis.type_colis}
                        </span>
                      )}
                      {colis.essayage && (
                        <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                          Essayage
                        </span>
                      )}
                      {fees > 0 && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          Frais +{fees} Dhs
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <p className="font-semibold text-slate-800">{colis.destinataire}</p>
                    <p className="font-mono text-[11px] text-slate-500">{colis.telephone}</p>
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    {isClientScoped ? (
                      <p className="font-medium text-slate-700">{colis.boutique}</p>
                    ) : (
                      <>
                        <p className="font-medium text-slate-700">{colis.client}</p>
                        <p className="text-[11px] text-slate-400">{colis.boutique}</p>
                      </>
                    )}
                  </TableCell>
                  <TableCell className="px-3 py-2.5">
                    <StatusBadge status={colis.status} />
                  </TableCell>
                  <TableCell className="px-3 py-2.5 font-medium text-slate-700">{colis.ville}</TableCell>
                  <TableCell className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                    {formatMAD(colis.prix)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                    <div>Créé: {formatDate(colis.date_creation)}</div>
                    {colis.date_livraison && (
                      <div className="text-emerald-600">Livré: {formatDate(colis.date_livraison)}</div>
                    )}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-center">
                    <div className="flex items-center justify-center gap-0.5">
                      {canEditInfo && (
                        <EditColisDialog colis={colis} options={options} canEditPrice={canEditPrice} />
                      )}
                      {canChangeStatus && allowedStatuses.length > 0 && (
                        <ColisStatusDialog
                          colis={colis}
                          allowedStatuses={allowedStatuses}
                          allowOverride={canOverrideTransitions}
                          maxNoResponseAttempts={maxNoResponseAttempts}
                        />
                      )}
                      <ColisPrintButton
                        parcels={[colis]}
                        villes={options.villes}
                        branding={branding}
                        iconOnly
                        ariaLabel={`Imprimer ${colis.code_suivi}`}
                        title="Imprimer étiquette"
                      />
                      <Button asChild variant="ghost" size="icon-sm" title="Voir les détails du colis">
                        <Link
                          href={`/colis/${encodeURIComponent(colis.id)}`}
                          aria-label={`Voir détails de ${colis.code_suivi}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      {bulkOpen && selectedRows.length > 0 && (
        <BulkStatusDialog
          selectedIds={selectedRows.map((row) => row.colis.id)}
          onClose={() => setBulkOpen(false)}
          onDone={() => setSelectedIds([])}
        />
      )}
    </div>
  );
}
