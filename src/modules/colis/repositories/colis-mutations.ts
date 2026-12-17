import type { Prisma, ParcelEvent as PrismaParcelEvent } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { ParcelEvent, StockVariation } from "@/lib/types";
import type { ColisRecord } from "../types";
import {
  colisCreateData,
  colisUpdateData,
  toColisRecord,
} from "./mappers";
import { colisInclude } from "./colis-queries";

export class StockUnavailableError extends Error {
  constructor(message = "Stock indisponible.") {
    super(message);
    this.name = "StockUnavailableError";
  }
}

function parseVariations(raw: string): StockVariation[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry): StockVariation | null => {
        if (!entry || typeof entry !== "object") return null;
        const item = entry as Record<string, unknown>;
        const id = typeof item.id === "string" ? item.id : "";
        if (!id) return null;
        return {
          id,
          label: typeof item.label === "string" ? item.label : "",
          sku: typeof item.sku === "string" ? item.sku : "",
          qte: typeof item.qte === "number" && Number.isFinite(item.qte) ? item.qte : 0,
        };
      })
      .filter((entry): entry is StockVariation => Boolean(entry));
  } catch {
    return [];
  }
}

async function reserveStockTx(
  tx: Prisma.TransactionClient,
  stockId: string,
  variationId?: string
): Promise<void> {
  const stock = await tx.productStock.findUnique({ where: { id: stockId } });
  if (!stock || stock.quantite <= 0) throw new StockUnavailableError();
  let variations = parseVariations(stock.variations);
  if (variationId) {
    const index = variations.findIndex((variation) => variation.id === variationId);
    if (index < 0 || variations[index]!.qte <= 0) throw new StockUnavailableError();
    variations = variations.map((variation) =>
      variation.id === variationId
        ? { ...variation, qte: Math.max(0, variation.qte - 1) }
        : variation
    );
  }
  const nextQuantite = Math.max(0, stock.quantite - 1);
  await tx.productStock.update({
    where: { id: stockId },
    data: {
      quantite: nextQuantite,
      ...(variationId ? { variations: JSON.stringify(variations) } : {}),
      ...(nextQuantite === 0 ? { etat: "Rupture De Stock" } : {}),
    },
  });
}

async function restoreStockTx(
  tx: Prisma.TransactionClient,
  stockId: string,
  variationId?: string
): Promise<void> {
  const stock = await tx.productStock.findUnique({ where: { id: stockId } });
  if (!stock) return;
  let variations = parseVariations(stock.variations);
  if (variationId) {
    variations = variations.map((variation) =>
      variation.id === variationId
        ? { ...variation, qte: variation.qte + 1 }
        : variation
    );
  }
  await tx.productStock.update({
    where: { id: stockId },
    data: {
      quantite: stock.quantite + 1,
      ...(variationId ? { variations: JSON.stringify(variations) } : {}),
      ...(stock.etat === "Rupture De Stock" ? { etat: "En Stock" } : {}),
    },
  });
}

function eventCreateData(
  event: ParcelEvent
): Prisma.ParcelEventUncheckedCreateInput {
  return {
    ...(event.id ? { id: event.id } : {}),
    colisId: "",
    timestamp: event.timestamp,
    eventType: event.eventType,
    fromStatus: event.fromStatus ?? null,
    toStatus: event.toStatus ?? null,
    actorName: event.actorName,
    actorRole: event.actorRole,
    location: event.location ?? null,
    channel: event.channel,
    reasonCode: event.reasonCode ?? null,
    note: event.note ?? null,
    proofImageDataUrl: event.proofImageDataUrl ?? null,
    signatureDataUrl: event.signatureDataUrl ?? null,
  };
}

async function createEventsTx(
  tx: Prisma.TransactionClient,
  colisId: string,
  events: readonly ParcelEvent[]
): Promise<void> {
  for (const event of events) {
    const data = eventCreateData(event);
    await tx.parcelEvent.create({
      data: { ...data, colisId } as Prisma.ParcelEventUncheckedCreateInput,
    });
  }
}

async function createMessagesTx(
  tx: Prisma.TransactionClient,
  colisId: string,
  messages: readonly { sender: string; text: string; date: string }[]
): Promise<void> {
  for (const message of messages) {
    await tx.colisMessage.create({
      data: {
        colisId,
        sender: message.sender,
        text: message.text,
        date: message.date,
      },
    });
  }
}

export interface InsertColisOptions {
  reserveStock?: { stockId: string; variationId?: string };
}

export interface ColisUpdateStockAction {
  type: "restore";
  stockId: string;
  variationId?: string;
}

export async function insertColisRecord(
  record: ColisRecord,
  options: InsertColisOptions = {}
): Promise<ColisRecord> {
  return prisma.$transaction(async (tx) => {
    if (options.reserveStock) {
      await reserveStockTx(
        tx,
        options.reserveStock.stockId,
        options.reserveStock.variationId
      );
    }
    await tx.colis.create({ data: colisCreateData(record) });
    await createEventsTx(tx, record.id, record.history ?? []);
    await createMessagesTx(tx, record.id, record.messages ?? []);
    return record;
  });
}

export async function insertColisRecordsBatch(
  records: readonly ColisRecord[]
): Promise<ColisRecord[]> {
  if (records.length === 0) return [];
  return prisma.$transaction(async (tx) => {
    for (const record of records) {
      await tx.colis.create({ data: colisCreateData(record) });
      await createEventsTx(tx, record.id, record.history ?? []);
      await createMessagesTx(tx, record.id, record.messages ?? []);
    }
    return [...records];
  });
}

async function updateOneTx(
  tx: Prisma.TransactionClient,
  id: string,
  updater: (current: ColisRecord) => ColisRecord,
  stockAction?: ColisUpdateStockAction
): Promise<ColisRecord> {
  const existing = await tx.colis.findUnique({
    where: { id },
    include: colisInclude,
  });
  if (!existing) throw new Error(`Colis introuvable: ${id}`);
  const current = toColisRecord(existing);
  const next = updater(current);

  await tx.colis.update({
    where: { id },
    data: colisUpdateData(next),
  });

  const existingEventIds = new Set(existing.events.map((event) => event.id));
  const newEvents = (next.history ?? []).filter(
    (event) => !existingEventIds.has(event.id)
  );
  if (newEvents.length > 0) {
    await createEventsTx(tx, id, newEvents);
  }

  const existingMessageCount = existing.messages.length;
  const newMessages = (next.messages ?? []).slice(existingMessageCount);
  if (newMessages.length > 0) {
    await createMessagesTx(tx, id, newMessages);
  }

  if (stockAction) {
    await restoreStockTx(tx, stockAction.stockId, stockAction.variationId);
  }

  const updated = await tx.colis.findUnique({
    where: { id },
    include: colisInclude,
  });
  if (!updated) throw new Error(`Colis introuvable après mise à jour: ${id}`);
  return toColisRecord(updated);
}

export async function updateColisRecordTransaction(
  id: string,
  updater: (current: ColisRecord) => ColisRecord,
  stockAction?: ColisUpdateStockAction
): Promise<ColisRecord | null> {
  const exists = await prisma.colis.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) return null;
  return prisma.$transaction((tx) => updateOneTx(tx, id, updater, stockAction));
}

export async function updateColisRecordsTransaction(
  updates: ReadonlyArray<{
    id: string;
    updater: (current: ColisRecord) => ColisRecord;
    stockAction?: ColisUpdateStockAction;
  }>
): Promise<ColisRecord[]> {
  if (updates.length === 0) return [];
  return prisma.$transaction(async (tx) => {
    const results: ColisRecord[] = [];
    for (const entry of updates) {
      results.push(
        await updateOneTx(tx, entry.id, entry.updater, entry.stockAction)
      );
    }
    return results;
  });
}

export type { PrismaParcelEvent };
