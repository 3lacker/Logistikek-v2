import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { STATIC_AUTH_USERS } from '../src/modules/auth/staticAccounts';
import {
  INITIAL_ADMIN_PROFILE,
  INITIAL_AGENCES,
  INITIAL_ANNONCES,
  INITIAL_BLACKLIST,
  INITIAL_BOUTIQUES,
  INITIAL_CLIENTS,
  INITIAL_COLIS,
  INITIAL_LIVREURS,
  INITIAL_RAMASSEURS,
  INITIAL_STOCKS,
  INITIAL_STOCK_REQUESTS,
  INITIAL_SYSTEM_CONFIG,
} from '../lib/mock-data';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // 1. Seed Users
  for (const u of STATIC_AUTH_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        id: u.id,
        email: u.email,
        passwordHash,
        role: u.role,
        roleLabel: u.roleLabel,
        displayName: u.displayName,
        personaName: u.personaName ?? null,
        clientName: u.clientName ?? null,
        agenceName: u.agenceName ?? null,
        livreurName: u.livreurName ?? null,
        ramasseurName: u.ramasseurName ?? null,
        zone: u.zone ?? null,
        permissions: JSON.stringify(u.permissions ?? []),
        badgeText: u.badgeText,
        description: u.description,
      },
    });
  }

  // 2. Seed Agences
  for (const a of INITIAL_AGENCES) {
    await prisma.agence.upsert({
      where: { nom: a.nom },
      update: {},
      create: {
        id: a.id,
        nom: a.nom,
        email: a.email,
        telephone: a.telephone,
        telephone2: a.telephone2 ?? null,
        cin: a.cin ?? null,
        region: a.region,
        etat: a.etat,
        banque: a.banque ?? null,
        rip: a.rip ?? null,
        commissions: JSON.stringify(a.commissions ?? []),
      },
    });
  }

  // 3. Seed Clients
  for (const c of INITIAL_CLIENTS) {
    await prisma.clientAccount.upsert({
      where: { nom: c.nom },
      update: {},
      create: {
        id: c.id,
        nom: c.nom,
        email: c.email,
        telephone: c.telephone,
        ville: c.ville,
        boutiquesCount: c.boutiques_count,
        colisCount: c.colis_count,
        etat: c.etat,
        agenceName: c.agence ?? null,
        dateInscription: c.date_inscription ?? null,
        banque: c.banque ?? null,
        numeroCompte: c.numero_compte ?? null,
      },
    });
  }

  // 4. Seed Boutiques
  const clientNames = new Set(INITIAL_CLIENTS.map((c) => c.nom));
  for (const b of INITIAL_BOUTIQUES) {
    if (!clientNames.has(b.client)) continue;
    await prisma.boutique.upsert({
      where: { id: b.id },
      update: {},
      create: {
        id: b.id,
        nom: b.nom,
        clientName: b.client,
        telephone: b.telephone,
        website: b.website,
        ville: b.ville ?? null,
        adresse: b.adresse ?? null,
        colisCount: b.colis_count,
        logoDataUrl: b.logoDataUrl ?? null,
        etat: b.etat ?? 'Active',
      },
    });
  }

  // 5. Seed Livreurs & Ramasseurs
  for (const l of INITIAL_LIVREURS) {
    await prisma.livreur.upsert({
      where: { email: l.email },
      update: {},
      create: {
        id: l.id,
        agenceName: l.agence,
        nom: l.nom,
        prenom: l.prenom ?? null,
        email: l.email,
        telephone: l.telephone,
        cin: l.cin ?? null,
        region: l.region,
        etat: l.etat,
        receptionRamassage: l.reception_ramassage ?? false,
        expedition: l.expedition ?? false,
        commissions: JSON.stringify(l.commissions ?? []),
      },
    });
  }

  for (const r of INITIAL_RAMASSEURS) {
    await prisma.ramasseur.upsert({
      where: { email: r.email },
      update: {},
      create: {
        id: r.id,
        agenceName: r.agence,
        nom: r.nom,
        prenom: r.prenom ?? null,
        email: r.email,
        telephone: r.telephone,
        region: r.region,
        etat: r.etat,
        receptionRamassage: r.reception_ramassage ?? false,
        expedition: r.expedition ?? false,
      },
    });
  }

  // 6. Seed Colis
  for (const col of INITIAL_COLIS) {
    if (!clientNames.has(col.client)) continue;
    await prisma.colis.upsert({
      where: { codeSuivi: col.code_suivi },
      update: {},
      create: {
        id: col.id,
        codeSuivi: col.code_suivi,
        destinataire: col.destinataire,
        telephone: col.telephone,
        clientName: col.client,
        boutique: col.boutique,
        status: col.status,
        etatFacturation: col.etat_facturation,
        ville: col.ville,
        prix: col.prix,
        dateCreation: col.date_creation,
        dateModification: col.date_modification ?? null,
        dateLivraison: col.date_livraison ?? null,
        adresse: col.adresse,
        natureProduit: col.nature_produit,
        remarque: col.remarque ?? null,
        fragile: col.fragile ?? false,
        emballage: col.emballage ?? false,
        echange: col.echange ?? false,
        fraisFragile: col.frais_fragile ?? null,
        fraisEmballage: col.frais_emballage ?? null,
        ouverture: col.ouverture ?? false,
        essayage: col.essayage ?? false,
        typeColis: col.type_colis ?? 'Normal',
        retard: col.retard ?? false,
        livreur: col.livreur ?? null,
        agence: col.agence ?? null,
        agenceRamassage: col.agence_ramassage ?? null,
        motifReport: col.motif_report ?? null,
        dateReportee: col.date_reportee ?? null,
        stockId: col.stockId ?? null,
        stockVariationId: col.stockVariationId ?? null,
        noResponseAttemptCount: col.noResponseAttemptCount ?? 0,
      },
    });
  }

  // 7. Seed Stocks & Requests
  for (const s of INITIAL_STOCKS) {
    const anyStock = s as unknown as Record<string, unknown>;
    const sku = String(anyStock.sku || anyStock.reference || s.id);
    const nom = String(anyStock.nom || anyStock.produit || anyStock.name || sku);
    const boutiqueName = String(anyStock.boutiqueName || anyStock.boutique || '');
    const quantite = Number(anyStock.qte ?? anyStock.quantite ?? 0);
    await prisma.productStock.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        nom,
        sku,
        clientName: s.client,
        boutiqueName,
        quantite,
        seuilAlerte: Number(anyStock.seuilAlerte ?? 5),
        prixUnitaire: Number(anyStock.prixUnitaire ?? 0),
        variations: JSON.stringify(s.variations ?? []),
        etat: s.etat ?? 'Active',
      },
    });
  }

  for (const req of INITIAL_STOCK_REQUESTS) {
    const anyReq = req as unknown as Record<string, unknown>;
    const stockId = String(anyReq.stockId || INITIAL_STOCKS[0]?.id || 'stk-1');
    const productName = String(anyReq.productName || anyReq.produit || 'Produit');
    const quantiteDemandee = Number(anyReq.quantite ?? anyReq.quantiteDemandee ?? 1);
    await prisma.stockIncreaseRequest.upsert({
      where: { id: req.id },
      update: {},
      create: {
        id: req.id,
        stockId,
        productName,
        clientName: req.client,
        quantiteDemandee,
        status: req.status,
        dateDemande: req.date,
      },
    });
  }

  // 8. Seed Blacklist & Annonces
  for (const b of INITIAL_BLACKLIST) {
    const anyB = b as unknown as Record<string, unknown>;
    await prisma.blacklistEntry.upsert({
      where: { telephone: b.telephone },
      update: {},
      create: {
        id: b.id,
        telephone: b.telephone,
        nom: (b as unknown as Record<string, unknown>).nom ? String((b as unknown as Record<string, unknown>).nom) : null,
        motif: String(anyB.motif || anyB.raison || 'Non spécifié'),
        ajoutePar: String(anyB.ajoutePar || 'Admin'),
        actif: Boolean(anyB.actif ?? true),
        dateAjout: String(anyB.dateAjout || anyB.date || new Date().toISOString().slice(0, 10)),
      },
    });
  }

  for (const a of INITIAL_ANNONCES) {
    const anyA = a as unknown as Record<string, unknown>;
    await prisma.annonce.upsert({
      where: { id: a.id },
      update: {},
      create: {
        id: a.id,
        titre: String(anyA.titre || a.type || 'Annonce'),
        contenu: String(anyA.contenu || anyA.message || ''),
        type: a.type,
        cibleRoles: JSON.stringify(anyA.cibleRoles ?? []),
        actif: Boolean(anyA.actif ?? true),
        dateCreation: String(anyA.dateCreation || anyA.date || new Date().toISOString().slice(0, 10)),
      },
    });
  }

  // 9. Seed SystemConfiguration
  await prisma.systemConfiguration.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      adminProfile: JSON.stringify(INITIAL_ADMIN_PROFILE),
      systemConfig: JSON.stringify(INITIAL_SYSTEM_CONFIG),
    },
  });

  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
