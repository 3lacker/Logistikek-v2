"use client";

import { useEffect, useRef, useState } from "react";
import { useActionState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { initialActionState } from "@/lib/action";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { bulkUpdateColisStatusAction } from "../actions";
import { BULK_COLIS_STATUSES } from "../schemas";
import type { ColisStatus } from "../types";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

export function BulkStatusDialog({
  selectedIds,
  onClose,
  onDone,
}: {
  selectedIds: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(bulkUpdateColisStatusAction, initialActionState);
  const [status, setStatus] = useState<ColisStatus>("Entrepôt");
  const [note, setNote] = useState("");
  const handled = useRef(state);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Colis mis à jour.");
      onDone();
      onClose();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, onDone, onClose]);

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent showCloseButton={false} className="max-w-md gap-4 p-5 text-xs sm:max-w-md">
        <DialogHeader className="border-b border-slate-200 pb-2 text-left">
          <DialogTitle className="text-sm font-bold text-slate-900">
            Changement de statut en masse ({selectedIds.length} colis)
          </DialogTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Fermer changement de statut groupé"
            onClick={onClose}
            className="absolute right-4 top-4"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </DialogHeader>

        <form action={formAction} className="space-y-3">
          {selectedIds.map((id) => (
            <input key={id} type="hidden" name="ids" value={id} />
          ))}
          <input type="hidden" name="status" value={status} />
          <div>
            <Label htmlFor="bulk-status" className="mb-1 font-semibold text-slate-700">
              Nouveau statut
            </Label>
            <Select value={status} onValueChange={(value) => setStatus(value as ColisStatus)}>
              <SelectTrigger id="bulk-status" className="w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BULK_COLIS_STATUSES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="bulk-note" className="mb-1 font-semibold text-slate-700">
              Note / Commentaire (optionnel)
            </Label>
            <Input
              id="bulk-note"
              name="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ex: Mise à jour groupée entrepôt"
              className={INPUT_CLASS}
            />
          </div>
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-500">
            Chaque colis est validé individuellement (périmètre, statut terminal et machine à états).
            Les colis non éligibles sont ignorés.
          </p>
          {!state.ok && state.message && <ActionFeedback state={state} />}
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" size="sm" disabled={pending || selectedIds.length === 0}>
              {pending ? "Application..." : `Appliquer à ${selectedIds.length} colis`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
