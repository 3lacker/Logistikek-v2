"use client";

import { useState } from "react";
import { Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ColisStatusForm } from "./ColisStatusForm";
import type { ColisRecord, ColisStatus } from "../types";

export function ColisStatusDialog({
  colis,
  allowedStatuses,
  allowOverride,
  maxNoResponseAttempts = 3,
  triggerStyle = "icon",
  triggerLabel = "Modifier statut",
}: {
  colis: ColisRecord;
  allowedStatuses: ColisStatus[];
  allowOverride: boolean;
  maxNoResponseAttempts?: number;
  triggerStyle?: "icon" | "button";
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {triggerStyle === "icon" ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title="Changer statut"
            aria-label={`Changer statut de ${colis.code_suivi}`}
            className="text-indigo-600 hover:bg-indigo-50"
          >
            <Edit className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" size="sm" className="text-xs font-semibold">
            <Edit className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{triggerLabel}</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto p-5 text-xs sm:max-w-xl"
      >
        <DialogHeader className="border-b border-slate-200 pb-2 text-left">
          <DialogTitle className="text-sm font-bold text-slate-900">
            Modifier l’état du colis {colis.code_suivi}
          </DialogTitle>
          <DialogDescription className="text-[11px] text-slate-500">
            Statut actuel : <strong className="text-slate-700">{colis.status}</strong>
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ColisStatusForm
            colis={colis}
            allowedStatuses={allowedStatuses}
            allowOverride={allowOverride}
            maxNoResponseAttempts={maxNoResponseAttempts}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
