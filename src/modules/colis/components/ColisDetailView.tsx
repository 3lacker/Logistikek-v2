import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  Package,
  Phone,
  User,
} from "lucide-react";
import type { DocumentBranding, ParcelEvent, SystemConfig } from "@/lib/types";
import { DEFAULT_EMBALLAGE_FEE, DEFAULT_FRAGILE_FEE } from "@/lib/business/colis-rules";
import { formatDate, formatDateTime, formatMAD } from "@/lib/utils";
import { BillingBadge, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ColisDetailResult, ColisFormOptions } from "../types";
import { ColisPrintButton } from "./ColisPrintButton";
import { EditColisDialog } from "./EditColisDialog";
import { ColisStatusForm } from "./ColisStatusForm";
import { ColisMessageForm } from "./ColisMessageForm";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 p-3 text-xs">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children}</span>
    </div>
  );
}

function DetailTimeline({ events }: { events: ParcelEvent[] }) {
  const ordered = [...events].reverse();
  if (ordered.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        Aucun événement enregistré pour ce colis.
      </p>
    );
  }
  return (
    <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-0.5 before:bg-slate-200 before:content-['']">
      {ordered.map((event) => (
        <div key={event.id} className="relative">
          <span className="absolute -left-6 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-slate-100 text-slate-600">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {event.toStatus || event.eventType}
                </span>
                {event.fromStatus && event.toStatus && event.fromStatus !== event.toStatus && (
                  <span className="text-[11px] text-slate-500">
                    depuis <span className="font-medium text-slate-700">{event.fromStatus}</span>
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-slate-500">{event.timestamp}</span>
            </div>
            {event.note && (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{event.note}</p>
            )}
            {event.reasonCode && (
              <p className="mt-2 inline-block rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                Motif : {event.reasonCode}
              </p>
            )}
            {(event.proofImageDataUrl || event.signatureDataUrl) && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {event.proofImageDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.proofImageDataUrl}
                    alt="Preuve photo"
                    className="h-14 w-20 rounded border border-slate-200 object-cover"
                  />
                )}
                {event.signatureDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.signatureDataUrl}
                    alt="Signature destinataire"
                    className="h-14 w-28 rounded border border-slate-200 bg-white object-contain p-1"
                  />
                )}
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
              <span>
                Par <strong className="text-slate-700">{event.actorName}</strong> ({event.actorRole})
              </span>
              <span>• Canal : {event.channel}</span>
              {event.location && (
                <span className="inline-flex items-center gap-1">
                  • <MapPin className="h-3 w-3" aria-hidden="true" /> {event.location}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ColisDetailView({
  detail,
  options,
  systemConfig,
  branding,
  canEditPrice,
}: {
  detail: ColisDetailResult;
  options: ColisFormOptions;
  systemConfig: SystemConfig;
  branding: DocumentBranding;
  canEditPrice: boolean;
}) {
  const { colis, history, sla, allowedStatuses, allowOverride, canEditInfo, canChangeStatus } =
    detail;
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
  const messages = colis.messages ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-4 py-1">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <Button asChild variant="ghost" size="sm" className="text-xs font-semibold text-slate-700">
          <Link href="/colis">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Retour à la liste des colis
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {canEditInfo && (
            <EditColisDialog
              colis={colis}
              options={options}
              canEditPrice={canEditPrice}
              triggerStyle="button"
              triggerLabel="Modifier informations"
            />
          )}
          <ColisPrintButton
            parcels={[colis]}
            villes={options.villes}
            branding={branding}
            label="Imprimer étiquette"
          />
        </div>
      </div>

      <Card className="gap-0 py-0">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-lg font-bold tracking-tight text-slate-900">
                  {colis.code_suivi}
                </span>
                <StatusBadge status={colis.status} />
                <BillingBadge status={colis.etat_facturation} />
                {sla.isOverdue ? (
                  <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    Retard SLA ({sla.elapsedHours}h / {sla.expectedHours}h)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    SLA {sla.expectedHours}h
                  </span>
                )}
                {colis.fragile && (
                  <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                    Fragile
                  </span>
                )}
                {colis.type_colis && colis.type_colis !== "Normal" && (
                  <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {colis.type_colis}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Destinataire : <strong className="text-slate-900">{colis.destinataire}</strong> ·{" "}
                <span className="font-mono">{colis.telephone}</span> · {colis.ville} ({colis.agence || sla.hubAgence || "—"})
              </p>
            </div>
            <div className="text-right">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Montant COD
              </span>
              <span className="font-mono text-xl font-extrabold text-slate-900">
                {formatMAD(colis.prix)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Informations du colis
              </CardTitle>
            </CardHeader>
            <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="divide-y divide-slate-100">
                <InfoRow label="Client / Boutique">
                  {colis.client} · {colis.boutique || "—"}
                </InfoRow>
                <InfoRow label="Destinataire">
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {colis.destinataire}
                  </span>
                </InfoRow>
                <InfoRow label="Téléphone">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {colis.telephone}
                  </span>
                </InfoRow>
                <InfoRow label="Adresse">
                  {colis.adresse}, {colis.ville}
                </InfoRow>
                <InfoRow label="Nature du produit">{colis.nature_produit}</InfoRow>
                <InfoRow label="Remarque">{colis.remarque || "—"}</InfoRow>
              </div>
              <div className="divide-y divide-slate-100">
                <InfoRow label="Agence hub">{colis.agence || sla.hubAgence || "—"}</InfoRow>
                <InfoRow label="Agence ramassage">{colis.agence_ramassage || "—"}</InfoRow>
                <InfoRow label="Livreur assigné">{colis.livreur || "Non assigné"}</InfoRow>
                <InfoRow label="Dates clés">
                  <span className="font-mono">
                    Créé {formatDate(colis.date_creation)}
                    {colis.date_livraison ? ` · Livré ${formatDate(colis.date_livraison)}` : ""}
                    {colis.date_reportee ? ` · Reporté ${formatDate(colis.date_reportee)}` : ""}
                  </span>
                </InfoRow>
                <InfoRow label="Dernière modification">
                  {formatDate(colis.date_modification)}
                </InfoRow>
                {colis.type_colis === "Stock" && (
                  <InfoRow label="Stock réservé">
                    <span className="font-mono">
                      {colis.stockId || "—"}
                      {colis.stockVariationId ? ` · ${colis.stockVariationId}` : ""}
                      {colis.stockRestored ? " · restauré" : ""}
                    </span>
                  </InfoRow>
                )}
              </div>
            </div>
          </Card>

          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Tarification & options
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["COD", formatMAD(colis.prix), "text-slate-900"],
                  ["Frais fragile", formatMAD(fragileFee), "text-slate-900"],
                  ["Frais emballage", formatMAD(emballageFee), "text-slate-900"],
                  ["Total frais", formatMAD(fragileFee + emballageFee), "text-emerald-700"],
                ].map(([label, value, tone]) => (
                  <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <span className="block text-[11px] text-slate-500">{label}</span>
                    <span className={`font-mono text-sm font-bold ${tone}`}>{value}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  ["Fragile", colis.fragile],
                  ["Emballage", colis.emballage],
                  ["Échange", colis.echange],
                  ["Ouverture autorisée", colis.ouverture],
                  ["Essayage autorisé", colis.essayage],
                ].map(([label, active]) => (
                  <span
                    key={String(label)}
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {String(label)} : {active ? "Oui" : "Non"}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          {(colis.proofImageDataUrl || colis.signatureDataUrl) && (
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                  Preuves de livraison (POD)
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {colis.proofImageDataUrl && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Photo justificative
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={colis.proofImageDataUrl}
                        alt="Photo justificative"
                        className="h-44 w-full rounded border border-slate-200 bg-slate-50 object-contain"
                      />
                    </div>
                  )}
                  {colis.signatureDataUrl && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                        Signature destinataire
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={colis.signatureDataUrl}
                        alt="Signature destinataire"
                        className="h-44 w-full rounded border border-slate-200 bg-white object-contain"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Historique ({history.length})
              </h3>
              <DetailTimeline events={history} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Mise à jour du statut
              </h3>
              {canChangeStatus ? (
                <ColisStatusForm
                  colis={colis}
                  allowedStatuses={allowedStatuses}
                  allowOverride={allowOverride}
                  maxNoResponseAttempts={systemConfig.maxNoResponseAttempts ?? 3}
                />
              ) : (
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500">
                  Lecture seule : la permission colis.edit est requise pour modifier le statut.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Messages ({messages.length})
              </h3>
              <div className="space-y-2">
                {messages.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-500">
                    Aucun message échangé sur ce colis.
                  </p>
                ) : (
                  messages.map((message, index) => (
                    <div
                      key={`${message.date}-${index}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <strong className="text-slate-800">{message.sender}</strong>
                        <span className="font-mono">{message.date}</span>
                      </div>
                      <p className="text-slate-700">{message.text}</p>
                    </div>
                  ))
                )}
              </div>
              {canChangeStatus && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <ColisMessageForm colisId={colis.id} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <CardContent className="p-4 text-[11px] text-slate-500">
              <p>
                Dernière mise à jour :{" "}
                <span className="font-mono text-slate-700">
                  {formatDateTime(colis.date_modification || colis.date_creation)}
                </span>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
