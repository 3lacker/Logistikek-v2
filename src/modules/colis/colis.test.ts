import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db";
import { AuthorizationError } from "@/core/authorization/errors";
import type { EffectiveActor } from "@/core/authorization/types";
import { isColisInActorZone } from "@/core/authorization/scoping";
import {
  canActorTransitionColisStatus,
  canAddColis,
  canBulkUpdateColisStatus,
  canEditColisPrice,
  getAllowedStatusesForActor,
} from "./permissions";
import {
  buildColisQueryParams,
  colisBulkStatusSchema,
  colisCreateFormSchema,
  colisStatusUpdateSchema,
  createColisSchema,
  parseColisListQuery,
  updateColisSchema,
} from "./schemas";
import * as service from "./service";
import type { ColisStatus } from "@/lib/types";

function makeActor(
  overrides: Partial<EffectiveActor> & Pick<EffectiveActor, "role">
): EffectiveActor {
  return {
    userId: `user-${overrides.role}-${overrides.zone ?? overrides.clientName ?? overrides.agenceName ?? overrides.livreurName ?? "all"}`,
    email: `${overrides.role}@test.local`,
    displayName: `${overrides.role} test`,
    isRealAdmin: overrides.role === "admin",
    isImpersonating: false,
    permissions: [],
    ...overrides,
  };
}

test("colis schemas, query parsing and permission matrix", () => {
  const parsed = parseColisListQuery({
    search: "  cd00100 ",
    quickTab: "sla",
    status: "Livré",
    vendeur: "Mohamed Nouri",
    ville: "Casablanca",
    boutique: "Brandly",
    livreur: "RIG",
    retard: "Oui",
    sla: "Oui",
    dateType: "date_creation",
    dateFrom: "2026-01-01",
    dateTo: "2026-12-31",
    page: "2",
    pageSize: "20",
    sort: "prix",
    direction: "asc",
  });
  assert.equal(parsed.q, "cd00100");
  assert.equal(parsed.quickTab, "sla");
  assert.equal(parsed.status, "Livré");
  assert.equal(parsed.client, "Mohamed Nouri");
  assert.equal(parsed.page, 2);
  assert.equal(parsed.pageSize, 20);
  assert.equal(parsed.sort, "prix");
  assert.equal(parsed.direction, "asc");
  assert.equal(buildColisQueryParams(parsed).quickTab, "sla");

  const fallback = parseColisListQuery({
    page: "abc",
    pageSize: "9999",
    sort: "inconnu",
    direction: "sideways",
    status: "Inconnu",
    quickTab: "inconnu",
    dateFrom: "not-a-date",
  });
  assert.equal(fallback.page, 1);
  assert.equal(fallback.pageSize, 100);
  assert.equal(fallback.sort, "recent");
  assert.equal(fallback.status, "Tous");
  assert.equal(fallback.quickTab, "all");
  assert.equal(fallback.dateFrom, undefined);

  const created = createColisSchema.parse({
    code_suivi: " ab123 ",
    destinataire: "  Client Test  ",
    telephone: "+212 6 61 22 33 44",
    ville: "Casablanca",
    adresse: "12 rue test",
    prix: "350,5",
    nature_produit: "",
    boutique: "",
    fragile: "oui",
    emballage: "1",
    ouverture: "non",
    stockId: "",
  });
  assert.equal(created.code_suivi, "AB123");
  assert.equal(created.destinataire, "Client Test");
  assert.equal(created.telephone, "0661223344");
  assert.equal(created.prix, 350.5);

  const updated = updateColisSchema.parse({
    destinataire: "  Nouveau Nom ",
    prix: "420",
    fragile: "false",
    remarque: "  ",
  });
  assert.equal(updated.destinataire, "Nouveau Nom");
  assert.equal(updated.prix, 420);
  assert.equal(updated.fragile, false);
  assert.equal(updated.remarque, undefined);

  assert.equal(
    colisStatusUpdateSchema.safeParse({
      status: "Livré",
      proofImageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      signatureDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      date_reportee: "2026-12-20",
    }).success,
    true
  );
  assert.equal(
    colisStatusUpdateSchema.safeParse({
      status: "Livré",
      proofImageDataUrl: "javascript:alert(1)",
    }).success,
    false
  );
  const bulk = colisBulkStatusSchema.parse({
    ids: "colis-1, colis-2",
    status: "Entrepôt",
    note: "  test ",
  });
  assert.deepEqual(bulk.ids, ["colis-1", "colis-2"]);
  assert.equal(
    colisCreateFormSchema.safeParse({
      code_suivi: "",
      destinataire: "Test",
      telephone: "0661223344",
      ville: "Casablanca",
      adresse: "Rue 1",
      prix: 300,
      nature_produit: "",
      client: "Mohamed Nouri",
      boutique: "Brandly",
      agence_ramassage: "Agence Casablanca",
      type_colis: "Normal",
      echange: false,
      fragile: false,
      emballage: false,
      emballageId: "",
      ouverture: true,
      essayage: false,
      remarque: "",
      stockId: "",
      stockVariationId: "",
    }).success,
    true
  );

  const admin = makeActor({ role: "admin", permissions: ["colis.view", "colis.add", "colis.edit"] });
  const client = makeActor({
    role: "client",
    clientName: "Mohamed Nouri",
    permissions: ["colis.view", "colis.add"],
  });
  const livreur = makeActor({
    role: "livreur",
    livreurName: "ahmad khalid",
    permissions: ["colis.view", "colis.edit"],
  });
  const agence = makeActor({
    role: "agence",
    agenceName: "Agence Casablanca",
    permissions: ["colis.view", "colis.edit"],
  });
  const agent = makeActor({
    role: "agent",
    zone: "Casablanca",
    permissions: ["colis.view", "colis.edit"],
  });
  const apiPrincipal = makeActor({
    role: "client",
    clientName: "Mohamed Nouri",
    permissions: ["colis.view", "colis.edit"],
    apiPrincipal: true,
  });

  assert.equal(canAddColis(admin), false);
  assert.equal(canAddColis(client), true);
  assert.equal(canEditColisPrice(admin), true);
  assert.equal(canEditColisPrice(client), false);
  assert.equal(canBulkUpdateColisStatus(livreur), false);
  assert.equal(canBulkUpdateColisStatus(agence), true);
  assert.equal(canBulkUpdateColisStatus(agent), true);
  assert.deepEqual(getAllowedStatusesForActor(admin, { status: "Nouveau" }), []);
  assert.deepEqual(getAllowedStatusesForActor(client, { status: "Nouveau" }), []);
  assert.deepEqual(getAllowedStatusesForActor(apiPrincipal, { status: "Nouveau" }), [
    "Attente De Ramassage",
    "Annulé",
  ]);
  assert.equal(canActorTransitionColisStatus(admin, "Nouveau", "Entrepôt"), false);
  assert.equal(canActorTransitionColisStatus(livreur, "Reçu livreur", "Livré"), true);
  assert.equal(canActorTransitionColisStatus(agence, "Nouveau", "Livré"), false);
});

test("colis Prisma service enforces scoping, transitions, stock, messages and CSV", async () => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  const prefix = `TEST-COLIS-${suffix}`;
  const agenceNom = `Agence ${prefix}`;
  const clientNom = `Client ${prefix}`;
  const boutiqueNom = `Boutique ${prefix}`;
  const sku = `SKU-${suffix}`;
  const blacklistPhone = "0699998888";
  const livreurNom = `Livreur ${prefix}`;

  const agence = await prisma.agence.create({
    data: {
      nom: agenceNom,
      email: `${prefix.toLowerCase()}-agence@test.local`,
      telephone: "0600000001",
      region: "Casablanca-Settat",
    },
  });
  const client = await prisma.clientAccount.create({
    data: {
      nom: clientNom,
      email: `${prefix.toLowerCase()}-client@test.local`,
      telephone: "0600000002",
      ville: "Casablanca",
      agenceName: agence.nom,
    },
  });
  await prisma.boutique.create({
    data: {
      nom: boutiqueNom,
      clientName: client.nom,
      telephone: "0600000003",
      ville: "Casablanca",
    },
  });
  const stock = await prisma.productStock.create({
    data: {
      nom: `Produit ${prefix}`,
      sku,
      clientName: clientNom,
      boutiqueName: agenceNom,
      quantite: 2,
      prixUnitaire: 120,
      etat: "En Stock",
      variations: JSON.stringify([
        { id: "var-m", label: "M", sku: `${sku}-M`, qte: 2 },
        { id: "var-l", label: "L", sku: `${sku}-L`, qte: 1 },
      ]),
    },
  });
  const blacklist = await prisma.blacklistEntry.create({
    data: {
      telephone: blacklistPhone,
      motif: "Test blacklist",
      ajoutePar: "test",
      dateAjout: "2026-01-01",
      actif: true,
    },
  });

  const admin = makeActor({
    role: "admin",
    permissions: ["colis.view", "colis.add", "colis.edit"],
  });
  const clientActor = makeActor({
    role: "client",
    clientName: clientNom,
    permissions: ["colis.view", "colis.add", "colis.edit"],
  });
  const agencyActor = makeActor({
    role: "agence",
    agenceName: agenceNom,
    permissions: ["colis.view", "colis.add", "colis.edit"],
  });
  const otherAgency = makeActor({
    role: "agence",
    agenceName: `Autre ${prefix}`,
    permissions: ["colis.view", "colis.edit"],
  });
  const agentActor = makeActor({
    role: "agent",
    zone: "Casablanca",
    permissions: ["colis.view", "colis.edit"],
  });
  const shortZoneAgent = makeActor({
    role: "agent",
    zone: "Casa",
    permissions: ["colis.view", "colis.edit"],
  });
  const livreurActor = makeActor({
    role: "livreur",
    livreurName: livreurNom,
    agenceName: agenceNom,
    permissions: ["colis.view", "colis.edit"],
  });

  try {
    const baseInput = {
      destinataire: "Sara Test",
      telephone: "0611112222",
      ville: "Casablanca",
      adresse: "12 Rue Test",
      prix: 300,
      boutique: boutiqueNom,
      client: clientNom,
      agence_ramassage: agenceNom,
      type_colis: "Stock" as const,
      stockId: stock.id,
      stockVariationId: "var-m",
      fragile: true,
      emballage: true,
      emballageId: "emb-2",
      ouverture: true,
    };

    await assert.rejects(
      () => service.createColis(admin, baseInput),
      (error: unknown) => error instanceof AuthorizationError
    );
    await assert.rejects(
      () =>
        service.createColis(clientActor, {
          ...baseInput,
          telephone: blacklistPhone,
        }),
      (error: unknown) =>
        error instanceof service.ColisServiceError && error.code === "validation"
    );
    await assert.rejects(
      () => service.createColis(clientActor, { ...baseInput, ville: "Atlantis" }),
      (error: unknown) =>
        error instanceof service.ColisServiceError && error.code === "validation"
    );

    const created = await service.createColis(clientActor, baseInput);
    assert.equal(created.client, clientNom);
    assert.equal(created.status, "Nouveau");
    assert.equal(created.etat_facturation, "Non Facturé");
    assert.equal(created.agence_ramassage, agenceNom);
    assert.equal(created.frais_fragile, 5);
    assert.equal(created.frais_emballage, 7);
    assert.match(created.code_suivi, /^CD00\d+$/);
    assert.equal(created.history?.[0]?.eventType, "created");

    const stockAfterReserve = await prisma.productStock.findUniqueOrThrow({
      where: { id: stock.id },
    });
    assert.equal(stockAfterReserve.quantite, 1);
    const variations = JSON.parse(stockAfterReserve.variations) as { id: string; qte: number }[];
    assert.equal(variations.find((variation) => variation.id === "var-m")?.qte, 1);

    const clientList = await service.listColis(clientActor, { pageSize: 100 });
    assert.ok(clientList.items.every((item) => item.client === clientNom));
    assert.equal(clientList.total, 1);
    assert.equal(clientList.counts.all, 1);

    const agencyList = await service.listColis(agencyActor, { pageSize: 100 });
    assert.equal(agencyList.total, 1);
    const otherList = await service.listColis(otherAgency, { pageSize: 100 });
    assert.equal(otherList.total, 0);

    const agentList = await service.listColis(agentActor, { pageSize: 100 });
    assert.ok(agentList.items.some((item) => item.id === created.id));
    assert.ok(
      agentList.items.every((item) =>
        isColisInActorZone(item, "Casablanca", agentList.options.villes)
      )
    );
    const shortZoneList = await service.listColis(shortZoneAgent, { pageSize: 100 });
    assert.equal(shortZoneList.total, 0);

    await assert.rejects(
      () => service.listColis(makeActor({ role: "agent", permissions: [] })),
      (error: unknown) => error instanceof AuthorizationError && error.status === 403
    );

    const detail = await service.getColisDetail(clientActor, created.code_suivi.toLowerCase());
    assert.equal(detail?.colis.id, created.id);
    assert.equal(
      await service.getColisDetail(otherAgency, created.code_suivi),
      null
    );

    const updated = await service.updateColis(clientActor, created.id, {
      destinataire: "Sara Modifiée",
      remarque: "Nouvelle instruction",
    });
    assert.equal(updated.destinataire, "Sara Modifiée");
    assert.equal(updated.remarque, "Nouvelle instruction");

    await assert.rejects(
      () => service.updateColisStatus(clientActor, created.id, "Attente De Ramassage"),
      (error: unknown) =>
        error instanceof service.ColisServiceError && error.code === "invalid_transition"
    );

    const movedToPickup = await service.updateColisStatus(
      agencyActor,
      created.id,
      "Attente De Ramassage"
    );
    assert.equal(movedToPickup.effectiveStatus, "Attente De Ramassage");

    const workflow = await service.applyParcelWorkflowUpdate({
      codes: [created.code_suivi],
      status: "Reçu livreur",
      patch: { livreur: livreurNom },
      event: {
        eventType: "scan",
        actorName: "Test Setup",
        actorRole: "Admin",
        channel: "Scanner",
        note: "Affectation livreur",
      },
    });
    assert.equal(workflow.updated.length, 1);
    assert.equal(workflow.updated[0]?.livreur, livreurNom);

    const delivered = await service.updateColisStatus(
      livreurActor,
      created.id,
      "Livré",
      { proofImageDataUrl: "data:image/png;base64,iVBORw0KGgo=" }
    );
    assert.equal(delivered.colis.status, "Livré");
    assert.ok(delivered.colis.date_livraison);

    await service.addColisMessage(clientActor, created.id, "Note interne test");
    const detailWithMessage = await service.getColisDetail(clientActor, created.id);
    assert.equal(detailWithMessage?.colis.messages?.length, 1);
    assert.equal(detailWithMessage?.colis.messages?.[0]?.text, "Note interne test");

    const forRestore = await service.createColis(clientActor, {
      ...baseInput,
      telephone: "0611112223",
      stockVariationId: "var-l",
      type_colis: "Stock",
    });
    const stockZero = await prisma.productStock.findUniqueOrThrow({ where: { id: stock.id } });
    assert.equal(stockZero.quantite, 0);

    await service.updateColisStatus(agencyActor, forRestore.id, "Annulé");
    const stockRestored = await prisma.productStock.findUniqueOrThrow({ where: { id: stock.id } });
    assert.equal(stockRestored.quantite, 1);
    const restoredVariations = JSON.parse(stockRestored.variations) as { id: string; qte: number }[];
    assert.equal(restoredVariations.find((variation) => variation.id === "var-l")?.qte, 1);

    await service.updateColisStatus(agencyActor, forRestore.id, "Retourné" as ColisStatus);
    const stockAfterSecondTransition = await prisma.productStock.findUniqueOrThrow({
      where: { id: stock.id },
    });
    assert.equal(stockAfterSecondTransition.quantite, 1);

    const csv = [
      "destinataire,telephone,ville,adresse,prix,nature_produit,fragile,ouverture",
      "Amine CSV,0661445566,Casablanca,14 Rue CSV,320,Chemise,Non,Oui",
      "Ville Inconnue,0670112233,Atlantis,Rue X,490,Test,Oui,Oui",
      `Blacklist CSV,${blacklistPhone},Casablanca,Rue Y,280,Test,Non,Non`,
    ].join("\n");
    const preview = await service.previewColisCsv(clientActor, csv);
    assert.equal(preview.summary.total, 3);
    assert.equal(preview.summary.importable, 1);
    assert.equal(preview.summary.blacklisted, 1);
    assert.equal(preview.summary.invalid, 1);

    const importResult = await service.importColisCsv(clientActor, csv);
    assert.equal(importResult.imported, 1);
    assert.equal(importResult.rejected.length, 2);

    const options = await service.getColisFormOptions(clientActor);
    assert.deepEqual(options.clients.map((option) => option.nom), [clientNom]);
    assert.ok(options.boutiques.every((option) => option.client === clientNom));
    assert.ok(options.stocks.every((option) => option.client === clientNom));
  } finally {
    await prisma.colis.deleteMany({
      where: { clientName: { contains: prefix } },
    });
    await prisma.bonRamassage.deleteMany({ where: { clientName: { contains: prefix } } });
    await prisma.boutique.deleteMany({ where: { clientName: { contains: prefix } } });
    await prisma.productStock.deleteMany({ where: { sku } });
    await prisma.clientAccount.deleteMany({ where: { nom: clientNom } });
    await prisma.blacklistEntry.deleteMany({ where: { telephone: blacklistPhone } });
    await prisma.agence.deleteMany({ where: { id: agence.id } });
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
