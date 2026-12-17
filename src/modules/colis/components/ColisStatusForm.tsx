"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useActionState } from "react";
import { AlertCircle, Image as ImageIcon, PenTool } from "lucide-react";
import { toast } from "sonner";
import { initialActionState } from "@/lib/action";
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
import { Textarea } from "@/components/ui/textarea";
import { updateColisStatusAction } from "../actions";
import type { ColisRecord, ColisStatus } from "../types";

const MAX_IMAGE_BYTES = 300 * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

function ImageUploadField({
  id,
  label,
  value,
  onChange,
  onError,
}: {
  id: string;
  label: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  onError: (message: string | null) => void;
}) {
  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME.includes(file.type)) {
      onError("Format non supporté (JPEG, PNG ou WebP).");
      input.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError("Image trop volumineuse (max 300 Ko).");
      input.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onError(null);
        onChange(reader.result);
      } else {
        onError("Lecture du fichier impossible.");
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="block text-[11px] font-semibold text-slate-600">
        {label}
      </Label>
      <Input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="h-auto w-full text-[11px] text-slate-600"
      />
      {value && (
        <div className="flex items-start gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={label} className="h-16 w-24 rounded border border-slate-200 bg-white object-contain" />
          <Button type="button" variant="outline" size="xs" onClick={() => onChange(undefined)}>
            Retirer
          </Button>
        </div>
      )}
    </div>
  );
}

export function ColisStatusForm({
  colis,
  allowedStatuses,
  allowOverride,
  maxNoResponseAttempts = 3,
  onDone,
}: {
  colis: ColisRecord;
  allowedStatuses: ColisStatus[];
  allowOverride: boolean;
  maxNoResponseAttempts?: number;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState(updateColisStatusAction, initialActionState);
  const handleKey = `${colis.id}:${allowedStatuses.join("|")}`;
  const [selectedStatus, setSelectedStatus] = useState<ColisStatus | "">(allowedStatuses[0] ?? "");
  const [note, setNote] = useState("");
  const [motif, setMotif] = useState("");
  const [dateReportee, setDateReportee] = useState("");
  const [proofImageDataUrl, setProofImageDataUrl] = useState<string | undefined>(undefined);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>(undefined);
  const [fileError, setFileError] = useState<string | null>(null);
  const handled = useRef(state);
  const lastKeyRef = useRef(handleKey);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Statut mis à jour.");
      setNote("");
      setMotif("");
      setDateReportee("");
      setProofImageDataUrl(undefined);
      setSignatureDataUrl(undefined);
      setFileError(null);
      setSelectedStatus(allowedStatuses[0] ?? "");
      onDone?.();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, onDone, allowedStatuses]);

  useEffect(() => {
    if (lastKeyRef.current === handleKey) return;
    lastKeyRef.current = handleKey;
    setSelectedStatus(allowedStatuses[0] ?? "");
  }, [handleKey, allowedStatuses]);

  const hasStatuses = allowedStatuses.length > 0;
  const showNoResponseInfo = selectedStatus === "Pas de réponse" || selectedStatus === "Injoignable";
  const showProofFields =
    selectedStatus === "Livré" ||
    selectedStatus === "Injoignable" ||
    selectedStatus === "Pas de réponse" ||
    selectedStatus === "Refusé" ||
    Boolean(proofImageDataUrl || signatureDataUrl);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={colis.id} />
      <input type="hidden" name="status" value={selectedStatus} />
      <input type="hidden" name="proofImageDataUrl" value={proofImageDataUrl ?? ""} />
      <input type="hidden" name="signatureDataUrl" value={signatureDataUrl ?? ""} />

      {!hasStatuses ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Ce colis est dans un statut terminal ou ne propose aucune transition autorisée pour votre
            profil.
          </span>
        </div>
      ) : (
        <>
          {allowOverride && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] font-medium text-indigo-900">
              Forçage administrateur actif : toutes les transitions sont proposées.
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`status-${colis.id}`} className="mb-1 text-[11px] text-slate-600">
                Prochain statut *
              </Label>
              <Select value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as ColisStatus)}>
                <SelectTrigger id={`status-${colis.id}`} className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allowedStatuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`motif-${colis.id}`} className="mb-1 text-[11px] text-slate-600">
                Motif / Raison
              </Label>
              <Input
                id={`motif-${colis.id}`}
                name="motif_report"
                value={motif}
                onChange={(event) => setMotif(event.target.value)}
                placeholder="Ex: Prix COD contesté, appel sans réponse..."
                maxLength={500}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {showNoResponseInfo && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              Tentatives sans réponse : {colis.noResponseAttemptCount || 0} / {maxNoResponseAttempts}.
              À l’atteinte du maximum, le colis passe automatiquement en retour.
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`date-reportee-${colis.id}`} className="mb-1 text-[11px] text-slate-600">
                Date reportée (si Reporté)
              </Label>
              <Input
                id={`date-reportee-${colis.id}`}
                type="date"
                name="date_reportee"
                value={dateReportee}
                onChange={(event) => setDateReportee(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <Label htmlFor={`note-${colis.id}`} className="mb-1 text-[11px] text-slate-600">
                Note / Commentaire
              </Label>
              <Textarea
                id={`note-${colis.id}`}
                name="note"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Détail visible dans l’historique du colis..."
                maxLength={1000}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {showProofFields && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Preuve de livraison (POD)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ImageUploadField
                  id={`proof-${colis.id}`}
                  label="Photo justificative (JPEG/PNG/WebP, max 300 Ko)"
                  value={proofImageDataUrl}
                  onChange={setProofImageDataUrl}
                  onError={setFileError}
                />
                <ImageUploadField
                  id={`signature-${colis.id}`}
                  label="Signature destinataire (JPEG/PNG/WebP, max 300 Ko)"
                  value={signatureDataUrl}
                  onChange={setSignatureDataUrl}
                  onError={setFileError}
                />
              </div>
              {fileError && (
                <p role="alert" className="text-[11px] font-medium text-rose-600">
                  {fileError}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {!state.ok && state.message && <ActionFeedback state={state} />}

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Annuler
          </Button>
        )}
        <Button type="submit" size="sm" disabled={pending || !hasStatuses}>
          <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
          {pending ? "Enregistrement..." : "Enregistrer dans l’historique"}
        </Button>
      </div>
    </form>
  );
}
