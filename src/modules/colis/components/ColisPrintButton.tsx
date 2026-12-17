"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DocumentBranding, VilleConfig } from "@/lib/types";
import type { ColisRecord } from "../types";

export function ColisPrintButton({
  parcels,
  villes,
  branding,
  label = "Imprimer",
  iconOnly = false,
  title,
  ariaLabel,
}: {
  parcels: ColisRecord[];
  villes: VilleConfig[];
  branding: DocumentBranding;
  label?: string;
  iconOnly?: boolean;
  title?: string;
  ariaLabel?: string;
}) {
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    if (isPrinting || parcels.length === 0) return;
    setIsPrinting(true);
    setError(null);
    try {
      const { printColisLabels } = await import("../print");
      await printColisLabels(parcels, villes, branding);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'impression");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Button
        type="button"
        variant={iconOnly ? "ghost" : "outline"}
        size={iconOnly ? "icon-sm" : "sm"}
        onClick={handleClick}
        disabled={isPrinting || parcels.length === 0}
        title={title ?? ariaLabel ?? label}
        aria-label={ariaLabel ?? title ?? label}
        className={iconOnly ? undefined : "text-xs font-semibold text-slate-700"}
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        {!iconOnly && <span>{isPrinting ? "Préparation…" : label}</span>}
      </Button>
      {error && (
        <span role="alert" className="max-w-[160px] text-[10px] text-rose-600">
          {error}
        </span>
      )}
    </span>
  );
}
