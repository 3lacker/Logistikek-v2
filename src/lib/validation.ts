import { z } from "zod";
import type { ActionState } from "./action";
import { normalizePhone } from "./utils";

export const idSchema = z.string().trim().min(1, "Identifiant requis").max(128);

export function requiredString(maxLength = 500, label = "Champ") {
  return z
    .string()
    .trim()
    .min(1, `${label} requis`)
    .max(maxLength, `${label} trop long (max ${maxLength})`);
}

export function optionalString(maxLength = 500) {
  return z
    .string()
    .trim()
    .max(maxLength, `Valeur trop longue (max ${maxLength})`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));
}

export const emailSchema = z.string().trim().toLowerCase().email("Adresse e-mail invalide");

export const phoneSchema = z
  .string()
  .trim()
  .refine((value) => {
    const normalized = normalizePhone(value);
    return /^\d{9,15}$/.test(normalized);
  }, "Numéro de téléphone invalide")
  .transform((value) => normalizePhone(value));

export const optionalPhoneSchema = z
  .union([z.literal(""), z.string().trim()])
  .optional()
  .transform((value) => (value && value.trim() !== "" ? value : undefined))
  .pipe(phoneSchema.optional());

function numberishValue(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    const cleaned = trimmed.replace(/\s/g, "").replace(",", ".");
    const numeric = Number(cleaned);
    return Number.isFinite(numeric) ? numeric : value;
  }
  return value;
}

export const moneyAmountSchema = z
  .preprocess(
    numberishValue,
    z.number({ error: "Montant invalide" }).finite().min(0, "Le montant doit être positif")
  )
  .transform((value) => Math.round((value + Number.EPSILON) * 100) / 100);

export const positiveMoneySchema = z
  .preprocess(
    numberishValue,
    z.number({ error: "Montant invalide" }).finite().positive("Le montant doit être positif")
  )
  .transform((value) => Math.round((value + Number.EPSILON) * 100) / 100);

export const positiveIntSchema = z.preprocess(
  numberishValue,
  z.number({ error: "Nombre invalide" }).int().positive("Doit être un entier positif")
);

export const nonNegativeIntSchema = z.preprocess(
  numberishValue,
  z.number({ error: "Nombre invalide" }).int().min(0, "Doit être positif ou nul")
);

export const booleanishSchema = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lowered = value.trim().toLowerCase();
    if (["on", "true", "1", "oui", "yes"].includes(lowered)) return true;
    if (["off", "false", "0", "non", "no", ""].includes(lowered)) return false;
  }
  return value;
}, z.boolean({ error: "Valeur booléenne invalide" }));

export type RawSearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value.length > 0 ? value[0] : undefined;
  return value;
}

export function normalizeSearchParams(
  params: RawSearchParams | URLSearchParams
): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      if (!(key in result)) result[key] = value === "" ? undefined : value;
    });
    return result;
  }
  for (const [key, raw] of Object.entries(params)) {
    const value = firstValue(raw);
    result[key] = value === undefined || value === "" ? undefined : value;
  }
  return result;
}

export function zodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_form";
    const existing = fieldErrors[key];
    if (existing) {
      existing.push(issue.message);
    } else {
      fieldErrors[key] = [issue.message];
    }
  }
  return fieldErrors;
}

export function parseFormData<S extends z.ZodType>(
  schema: S,
  formData: FormData
): { success: true; data: z.infer<S> } | { success: false; state: ActionState } {
  const raw: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const key of new Set(formData.keys())) {
    const values = formData.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      state: {
        ok: false,
        message: "Veuillez corriger les champs invalidés.",
        fieldErrors: zodFieldErrors(parsed.error),
      },
    };
  }
  return { success: true, data: parsed.data };
}
