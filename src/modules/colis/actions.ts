"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { AuthorizationError } from "@/core/authorization/errors";
import { getActor } from "@/core/authorization/actor";
import { actionFailure, actionSuccess, type ActionState } from "@/lib/action";
import { parseFormData, zodFieldErrors } from "@/lib/validation";
import {
  ColisServiceError,
  addColisMessage,
  bulkUpdateColisStatus,
  createColis,
  importColisCsv,
  previewColisCsv,
  updateColis,
  updateColisStatus,
} from "./service";
import {
  colisBulkStatusSchema,
  colisCsvImportSchema,
  colisCsvOptionsSchema,
  colisMessageSchema,
  colisStatusActionSchema,
  colisUpdateActionSchema,
  createColisSchema,
} from "./schemas";
import type {
  ColisCsvImportActionState,
  ColisCsvPreviewActionState,
} from "./types";

interface FailureShape {
  ok: false;
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

function mapKnownError(error: unknown): FailureShape | null {
  if (error instanceof AuthorizationError) {
    return { ok: false, message: error.message };
  }
  if (error instanceof ColisServiceError) {
    return {
      ok: false,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  return null;
}

function revalidateColisPaths(idOrCode?: string): void {
  revalidateTag("colis-lookups", { expire: 0 });
  revalidatePath("/colis");
  revalidatePath("/tableau-de-bord");
  revalidatePath("/livraisons");
  if (idOrCode) {
    revalidatePath(`/colis/${encodeURIComponent(idOrCode)}`);
  }
}

function revalidateAllColisDetailPaths(): void {
  revalidateTag("colis-lookups", { expire: 0 });
  revalidatePath("/colis");
  revalidatePath("/colis/[id]", "page");
  revalidatePath("/tableau-de-bord");
  revalidatePath("/livraisons");
}

function isFileLike(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { text?: unknown }).text === "function"
  );
}

async function extractCsvText(formData: FormData): Promise<
  | { ok: true; text: string }
  | {
      ok: false;
      state: {
        ok: false;
        message: string;
        fieldErrors: Record<string, string[]>;
      };
    }
> {
  const file = formData.get("csvFile");
  if (isFileLike(file) && file.size > 0) {
    if (file.size > 1_000_000) {
      return {
        ok: false,
        state: {
          ok: false,
          message: "Fichier CSV trop volumineux (max 1 Mo).",
          fieldErrors: { csvFile: ["Fichier trop volumineux (max 1 Mo)."] },
        },
      };
    }
    const text = await file.text();
    if (!text.trim()) {
      return {
        ok: false,
        state: {
          ok: false,
          message: "Le fichier CSV est vide.",
          fieldErrors: { csvFile: ["Fichier CSV vide."] },
        },
      };
    }
    return { ok: true, text };
  }

  const rawText = formData.get("csvText");
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      state: {
        ok: false,
        message: "Contenu CSV requis.",
        fieldErrors: { csvText: ["Collez ou importez un contenu CSV."] },
      },
    };
  }
  return { ok: true, text: rawText };
}

export async function createColisAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseFormData(createColisSchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const actor = await getActor();
    const colis = await createColis(actor, parsed.data);
    revalidateColisPaths(colis.id);
    return actionSuccess(
      `Colis ${colis.code_suivi} créé pour ${colis.destinataire}.`
    );
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function updateColisAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseFormData(colisUpdateActionSchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const actor = await getActor();
    const { id, ...input } = parsed.data;
    const colis = await updateColis(actor, id, input);
    revalidateColisPaths(colis.id);
    return actionSuccess(`Colis ${colis.code_suivi} mis à jour.`);
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function updateColisStatusAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseFormData(colisStatusActionSchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const actor = await getActor();
    const { id, status, ...input } = parsed.data;
    const result = await updateColisStatus(actor, id, status, input);
    revalidateColisPaths(result.colis.id);
    revalidateColisPaths(result.colis.code_suivi);
    return actionSuccess(
      `Statut du colis ${result.colis.code_suivi} mis à jour : ${result.effectiveStatus}.`
    );
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function bulkUpdateColisStatusAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseFormData(colisBulkStatusSchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const actor = await getActor();
    const result = await bulkUpdateColisStatus(
      actor,
      parsed.data.ids,
      parsed.data.status,
      parsed.data.note
    );
    if (result.updated.length > 0) {
      revalidateAllColisDetailPaths();
      const skippedText =
        result.skipped.length > 0 ? `, ${result.skipped.length} ignoré(s)` : "";
      return actionSuccess(`${result.updated.length} colis mis à jour${skippedText}.`);
    }
    const detail =
      result.errors.length > 0
        ? ` ${result.errors.slice(0, 3).map((entry) => entry.message).join(" ")}`
        : "";
    return actionFailure(`Aucun colis mis à jour.${detail}`);
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function addColisMessageAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseFormData(colisMessageSchema, formData);
  if (!parsed.success) return parsed.state;
  try {
    const actor = await getActor();
    const colis = await addColisMessage(actor, parsed.data.id, parsed.data.text);
    revalidateColisPaths(colis.id);
    return actionSuccess("Message ajouté au dossier colis.");
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function previewColisCsvAction(
  _prevState: ColisCsvPreviewActionState,
  formData: FormData
): Promise<ColisCsvPreviewActionState> {
  const extracted = await extractCsvText(formData);
  if (!extracted.ok) return extracted.state;

  const parsedOptions = parseFormData(colisCsvOptionsSchema, formData);
  if (!parsedOptions.success) {
    return {
      ok: false,
      ...(parsedOptions.state.message ? { message: parsedOptions.state.message } : {}),
      ...(parsedOptions.state.fieldErrors
        ? { fieldErrors: parsedOptions.state.fieldErrors }
        : {}),
    };
  }
  const parsed = colisCsvImportSchema.safeParse({
    csvText: extracted.text,
    client: parsedOptions.data.client,
    boutique: parsedOptions.data.boutique,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Veuillez corriger les champs invalidés.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }
  try {
    const actor = await getActor();
    const preview = await previewColisCsv(actor, parsed.data.csvText, {
      ...(parsed.data.client ? { client: parsed.data.client } : {}),
      ...(parsed.data.boutique ? { boutique: parsed.data.boutique } : {}),
    });
    return {
      ok: true,
      message: `${preview.summary.importable} ligne(s) prête(s) à importer sur ${preview.summary.total}.`,
      preview,
    };
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}

export async function importColisCsvAction(
  _prevState: ColisCsvImportActionState,
  formData: FormData
): Promise<ColisCsvImportActionState> {
  const extracted = await extractCsvText(formData);
  if (!extracted.ok) return extracted.state;

  const parsedOptions = parseFormData(colisCsvOptionsSchema, formData);
  if (!parsedOptions.success) {
    return {
      ok: false,
      ...(parsedOptions.state.message ? { message: parsedOptions.state.message } : {}),
      ...(parsedOptions.state.fieldErrors
        ? { fieldErrors: parsedOptions.state.fieldErrors }
        : {}),
    };
  }
  const parsed = colisCsvImportSchema.safeParse({
    csvText: extracted.text,
    client: parsedOptions.data.client,
    boutique: parsedOptions.data.boutique,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Veuillez corriger les champs invalidés.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }
  try {
    const actor = await getActor();
    const result = await importColisCsv(actor, parsed.data.csvText, {
      ...(parsed.data.client ? { client: parsed.data.client } : {}),
      ...(parsed.data.boutique ? { boutique: parsed.data.boutique } : {}),
    });
    if (result.imported > 0) {
      revalidateColisPaths();
      revalidateAllColisDetailPaths();
      const rejectedText =
        result.rejected.length > 0
          ? ` ${result.rejected.length} ligne(s) rejetée(s).`
          : "";
      return {
        ok: true,
        message: `${result.imported} colis importé(s).${rejectedText}`,
        result,
      };
    }
    return {
      ok: false,
      message: "Aucun colis importé. Vérifiez les erreurs signalées.",
      result,
    };
  } catch (error) {
    const failure = mapKnownError(error);
    if (failure) return failure;
    throw error;
  }
}
