"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";

export function ActionFeedback({
  state,
  className,
  successFallback = "Opération réussie.",
}: {
  state?: ActionState | null;
  className?: string;
  successFallback?: string;
}) {
  if (!state) return null;
  const fieldErrors = state.fieldErrors
    ? Object.values(state.fieldErrors).flat().filter(Boolean)
    : [];

  if (state.ok) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800",
          className
        )}
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="text-xs font-semibold leading-relaxed">
          {state.message || successFallback}
        </p>
      </div>
    );
  }

  if (!state.message && fieldErrors.length === 0) return null;
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800",
        className
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        {state.message && <p className="text-xs font-semibold">{state.message}</p>}
        {fieldErrors.length > 0 && (
          <ul className="list-inside list-disc text-[11px] text-red-700">
            {fieldErrors.map((message, index) => (
              <li key={`${message}-${index}`}>{message}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
