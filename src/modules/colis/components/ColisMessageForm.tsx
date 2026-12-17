"use client";

import { useEffect, useRef, useState } from "react";
import { useActionState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { initialActionState } from "@/lib/action";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addColisMessageAction } from "../actions";

export function ColisMessageForm({ colisId }: { colisId: string }) {
  const [state, formAction, pending] = useActionState(addColisMessageAction, initialActionState);
  const [text, setText] = useState("");
  const handled = useRef(state);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Message ajouté.");
      setText("");
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={colisId} />
      <div className="flex gap-2">
        <Input
          type="text"
          name="text"
          required
          maxLength={2000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Écrire une note interne ou message client..."
          className="flex-1 text-xs"
        />
        <Button type="submit" size="sm" disabled={pending} className="text-xs font-semibold">
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {pending ? "Envoi..." : "Envoyer"}
        </Button>
      </div>
      {!state.ok && state.message && <ActionFeedback state={state} />}
    </form>
  );
}
