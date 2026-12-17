import { prisma } from "@/lib/db";
import type { BlacklistEntry } from "@/lib/types";
import { normalizePhone } from "@/lib/utils";
import type { BoutiqueOption } from "../types";

const MOROCCAN_PHONE_RE = /^0[5-7]\d{8}$/;

function normalizeBlacklistPhone(raw: string): string {
  if (typeof raw !== "string") return "";
  let digits = normalizePhone(raw);
  if (digits.startsWith("00212")) {
    digits = `0${digits.slice(5)}`;
  } else if (/^[5-7]\d{8}$/.test(digits)) {
    digits = `0${digits}`;
  }
  return digits;
}

export async function listActiveBlacklistEntriesForCheck(): Promise<BlacklistEntry[]> {
  const rows = await prisma.blacklistEntry.findMany({
    where: { actif: true },
    select: {
      id: true,
      telephone: true,
      nom: true,
      motif: true,
      ajoutePar: true,
      dateAjout: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    telephone: row.telephone,
    raison: row.motif,
    description: row.nom ?? "",
    blackliste_par: row.ajoutePar,
    date: row.dateAjout,
    expiration: "Permanent",
    statut: "Actif",
  }));
}

export async function findBlacklistMatchForPhone(
  rawPhone: string
): Promise<BlacklistEntry | null> {
  const target = normalizeBlacklistPhone(rawPhone);
  if (!target || !MOROCCAN_PHONE_RE.test(target)) return null;
  const entries = await listActiveBlacklistEntriesForCheck();
  for (const entry of entries) {
    if (normalizeBlacklistPhone(entry.telephone) === target) return entry;
  }
  return null;
}

export async function findBoutiqueByName(name: string): Promise<BoutiqueOption | null> {
  const target = typeof name === "string" ? name.trim() : "";
  if (!target) return null;
  const row = await prisma.boutique.findFirst({
    where: { nom: { equals: target, mode: "insensitive" } },
    select: { nom: true, clientName: true, ville: true },
  });
  if (!row) return null;
  return {
    nom: row.nom,
    client: row.clientName,
    ...(row.ville ? { ville: row.ville } : {}),
  };
}
