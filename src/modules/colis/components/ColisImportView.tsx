"use client";

import { useMemo, useState, useTransition } from "react";
import { useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PackageCheck,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { ActionFeedback } from "@/components/shared/action-feedback";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  INITIAL_CSV_IMPORT_STATE,
  INITIAL_CSV_PREVIEW_STATE,
  type ColisFormOptions,
} from "../types";
import { importColisCsvAction, previewColisCsvAction } from "../actions";

const NONE = "__none__";

const TEMPLATE_CSV = `destinataire,telephone,ville,adresse,prix,nature_produit,fragile,ouverture
Amine Tazi,0661445566,Casablanca,14 Bd Massira Al Khadra Maarif,320,Chemise Lin Beige,Non,Oui
Salma Berrada,0670112233,Rabat,Résidence Les Iris Apt 5 Agdal,490,Coffret Soin Argan,Oui,Oui
Karim Fassi,0663889900,Marrakech,Av Mohammed VI Immeuble Atlas,650,Baskets Urban Pro,Non,Oui
Client Risque,0694123146,Tanger,Boulevard Pasteur N°12,280,Montre Classique,Non,Non`;

export function ColisImportView({
  options,
  isClientScoped,
  actorClientName,
  canImport,
}: {
  options: ColisFormOptions;
  isClientScoped: boolean;
  actorClientName?: string;
  canImport: boolean;
}) {
  const initialClient = isClientScoped ? actorClientName ?? "" : options.clients[0]?.nom ?? "";
  const boutiqueForClient = (clientName: string) =>
    options.boutiques.find((boutique) => boutique.client === clientName)?.nom ?? "";

  const [csvRaw, setCsvRaw] = useState("");
  const [selectedClient, setSelectedClient] = useState(initialClient);
  const [selectedBoutique, setSelectedBoutique] = useState(() => boutiqueForClient(initialClient));
  const [previewState, dispatchPreview, previewActionPending] = useActionState(
    previewColisCsvAction,
    INITIAL_CSV_PREVIEW_STATE
  );
  const [importState, dispatchImport, importActionPending] = useActionState(
    importColisCsvAction,
    INITIAL_CSV_IMPORT_STATE
  );
  const [isTransitioning, startTransition] = useTransition();

  const activeClient = isClientScoped ? actorClientName ?? selectedClient : selectedClient;
  const availableBoutiques = options.boutiques.filter((boutique) => boutique.client === activeClient);
  const effectiveBoutique = availableBoutiques.some((boutique) => boutique.nom === selectedBoutique)
    ? selectedBoutique
    : availableBoutiques[0]?.nom ?? "";
  const preview = previewState.preview;
  const importResult = importState.result;
  const previewPending = previewActionPending || isTransitioning;
  const pending = previewPending || importActionPending;
  const canConfirm = Boolean(preview && preview.summary.importable > 0 && !pending);

  const summaryItems = useMemo(() => {
    if (!preview) return [];
    return [
      { id: "total", label: "Lignes analysées", value: preview.summary.total, tone: "text-slate-900" },
      { id: "ready", label: "Prêts à importer", value: preview.summary.importable, tone: "text-emerald-600" },
      { id: "blacklisted", label: "Bloqués Blacklist", value: preview.summary.blacklisted, tone: "text-rose-600" },
      { id: "invalid", label: "Erreurs format", value: preview.summary.invalid, tone: "text-amber-600" },
    ];
  }, [preview]);

  const buildFormData = (): FormData => {
    const formData = new FormData();
    formData.append("csvText", csvRaw);
    if (!isClientScoped) formData.append("client", activeClient);
    if (effectiveBoutique) formData.append("boutique", effectiveBoutique);
    return formData;
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCsvRaw(reader.result);
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modele_import_colis_logistikek.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClientChange = (nextClient: string) => {
    setSelectedClient(nextClient);
    setSelectedBoutique(boutiqueForClient(nextClient));
  };

  const handlePreview = () => {
    if (!csvRaw.trim()) return;
    const formData = buildFormData();
    startTransition(() => dispatchPreview(formData));
  };

  const handleImport = () => {
    if (!csvRaw.trim()) return;
    const formData = buildFormData();
    startTransition(() => dispatchImport(formData));
  };

  if (!canImport) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <p className="font-semibold text-slate-900">Accès restreint</p>
        <p className="mt-2 text-sm text-slate-600">
          La création de colis par import est réservée aux clients et aux agences autorisées.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Importation en Masse
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Importer des Colis (CSV)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Importez vos commandes e-commerce avec validation automatique des villes, de la boutique
            et blocage des numéros blacklistés.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="text-xs font-semibold">
            <Link href="/colis">Retour aux colis</Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadTemplate} className="text-xs font-semibold">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Télécharger Modèle CSV
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setCsvRaw(TEMPLATE_CSV)} className="text-xs font-semibold">
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Charger exemple (4 lignes)
          </Button>
        </div>
      </div>

      {summaryItems.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {summaryItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </span>
              <span className={`mt-1.5 block font-mono text-2xl font-extrabold ${item.tone}`}>
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
          {!isClientScoped && (
            <div>
              <Label htmlFor="import-client" className="mb-1 block font-semibold text-slate-700">
                Marchand cible
              </Label>
              <Select
                value={activeClient || NONE}
                onValueChange={(value) => handleClientChange(value === NONE ? "" : value)}
              >
                <SelectTrigger id="import-client" className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.clients.length === 0 && <SelectItem value={NONE}>Aucun client</SelectItem>}
                  {options.clients.map((client) => (
                    <SelectItem key={client.nom} value={client.nom}>
                      {client.nom}
                      {client.ville ? ` — ${client.ville}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="import-boutique" className="mb-1 block font-semibold text-slate-700">
              Boutique expéditrice
            </Label>
            <Select
              value={effectiveBoutique || NONE}
              onValueChange={(value) => setSelectedBoutique(value === NONE ? "" : value)}
            >
              <SelectTrigger id="import-boutique" className="w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableBoutiques.length === 0 && <SelectItem value={NONE}>Aucune boutique</SelectItem>}
                {availableBoutiques.map((boutique) => (
                  <SelectItem key={boutique.nom} value={boutique.nom}>
                    {boutique.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 font-semibold text-slate-800 transition-colors hover:bg-slate-200">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Sélectionner un fichier .csv</span>
            <Input
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </Label>
        </div>

        <div>
          <Label htmlFor="import-csv" className="mb-1 block font-semibold text-slate-700">
            Contenu CSV (
            <code className="font-mono text-slate-600">
              destinataire,telephone,ville,adresse,prix,nature_produit,fragile,ouverture
            </code>
            )
          </Label>
          <Textarea
            id="import-csv"
            rows={7}
            value={csvRaw}
            onChange={(event) => setCsvRaw(event.target.value)}
            placeholder="Collez vos lignes CSV ici ou cliquez sur 'Charger exemple'..."
            className="w-full bg-slate-50 p-3 font-mono text-[11px]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {!previewState.ok && previewState.message && <ActionFeedback state={previewState} />}
            {previewState.ok && previewState.message && !preview && (
              <ActionFeedback state={previewState} />
            )}
          </div>
          <Button type="button" onClick={handlePreview} disabled={!csvRaw.trim() || pending} className="text-xs font-bold">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            {previewPending ? "Analyse..." : "Analyser / Prévisualiser"}
          </Button>
        </div>

        {preview && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-slate-50 font-semibold text-slate-600">
                    <TableHead className="px-3 py-2">Ligne</TableHead>
                    <TableHead className="px-3 py-2">Destinataire</TableHead>
                    <TableHead className="px-3 py-2">Téléphone</TableHead>
                    <TableHead className="px-3 py-2">Ville &amp; Hub</TableHead>
                    <TableHead className="px-3 py-2 text-right">COD</TableHead>
                    <TableHead className="px-3 py-2">Contrôle Sécurité</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((row) => (
                    <TableRow key={row.line} className={row.blacklisted || !row.importable ? "bg-rose-50/40" : undefined}>
                      <TableCell className="px-3 py-2 font-mono text-slate-500">#{row.line}</TableCell>
                      <TableCell className="px-3 py-2 font-semibold text-slate-900">
                        {row.destinataire || "—"}
                      </TableCell>
                      <TableCell className="px-3 py-2 font-mono">{row.telephone || "—"}</TableCell>
                      <TableCell className="px-3 py-2">
                        {row.ville}{" "}
                        <span className="text-slate-400">({row.hubAgence})</span>
                      </TableCell>
                      <TableCell className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                        {row.prix} Dhs
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        {row.blacklisted ? (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            Blacklisté ({row.blacklistedReason})
                          </span>
                        ) : !row.importable ? (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.errors.join(", ")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Valide
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Client cible : <strong className="text-slate-800">{preview.client}</strong> · Boutique :{" "}
                <strong className="text-slate-800">{preview.boutique || "—"}</strong>
              </p>
              <Button type="button" disabled={!canConfirm} onClick={handleImport} className="text-xs font-bold">
                <PackageCheck className="h-4 w-4" aria-hidden="true" />
                {importActionPending
                  ? "Importation..."
                  : `Valider et créer ${preview.summary.importable} colis`}
              </Button>
            </div>
          </div>
        )}

        {importState.message && importResult && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <ActionFeedback state={importState} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Importés", importResult.imported, "text-emerald-700"],
                ["Lignes rejetées", importResult.rejected.length, "text-rose-700"],
                ["Blacklistés", importResult.summary.blacklisted, "text-rose-700"],
                ["Erreurs format", importResult.summary.invalid, "text-amber-700"],
              ].map(([label, value, tone]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <span className="block text-[10px] text-slate-500">{String(label)}</span>
                  <span className={`font-mono text-sm font-bold ${tone}`}>{String(value)}</span>
                </div>
              ))}
            </div>
            {importResult.rejected.length > 0 && (
              <ul className="space-y-1 text-[11px] text-rose-700">
                {importResult.rejected.map((row) => (
                  <li key={row.line}>
                    Ligne #{row.line} : {row.errors.join(", ")}
                  </li>
                ))}
              </ul>
            )}
            {importResult.imported > 0 && (
              <Button asChild size="sm" className="text-xs font-semibold">
                <Link href="/colis">Voir les colis créés</Link>
              </Button>
            )}
          </div>
        )}

        {importState.message && !importResult && <ActionFeedback state={importState} />}
      </div>
    </div>
  );
}
