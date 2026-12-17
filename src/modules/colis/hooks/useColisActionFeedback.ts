"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

interface FeedbackLike {
  ok: boolean;
  message?: string;
}

export function useColisActionFeedback(
  state: FeedbackLike,
  onSuccess?: () => void
): void {
  const handled = useRef<FeedbackLike>(state);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Opération réussie.");
      onSuccess?.();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, onSuccess]);
}
