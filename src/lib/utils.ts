import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { BlacklistEntry } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatMAD(amount: number): string {
  if (!Number.isFinite(amount)) return "0 Dhs";
  return `${amount.toLocaleString("fr-FR")} Dhs`;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("212")) {
    return "0" + digits.slice(3);
  }
  return digits;
}

export function isPhoneBlacklisted(
  phone: string,
  blacklist: BlacklistEntry[]
): BlacklistEntry | undefined {
  const target = normalizePhone(phone);
  if (!target) return undefined;
  const today = new Date().toISOString().slice(0, 10);
  return blacklist.find((entry) => {
    if (entry.statut !== "Actif") return false;
    if (normalizePhone(entry.telephone) !== target) return false;
    if (entry.expiration && entry.expiration !== "Permanent" && entry.expiration < today) {
      return false;
    }
    return true;
  });
}

export function formatDate(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("fr-FR", { maximumFractionDigits });
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
