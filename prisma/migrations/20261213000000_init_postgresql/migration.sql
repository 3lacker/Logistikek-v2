-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "roleLabel" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "personaName" TEXT,
    "clientName" TEXT,
    "agenceName" TEXT,
    "livreurName" TEXT,
    "ramasseurName" TEXT,
    "zone" TEXT,
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "badgeText" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMember" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "ownerRole" TEXT NOT NULL,
    "ownerScopeName" TEXT NOT NULL,
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "cin" TEXT,
    "roleTitle" TEXT NOT NULL,
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Agent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agence" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "telephone2" TEXT,
    "cin" TEXT,
    "region" TEXT NOT NULL,
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "banque" TEXT,
    "rip" TEXT,
    "commissions" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Agence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientAccount" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "ville" TEXT NOT NULL,
    "boutiquesCount" INTEGER NOT NULL DEFAULT 0,
    "colisCount" INTEGER NOT NULL DEFAULT 0,
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "agenceName" TEXT,
    "dateInscription" TEXT,
    "banque" TEXT,
    "numeroCompte" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Boutique" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "website" TEXT NOT NULL DEFAULT '',
    "ville" TEXT,
    "adresse" TEXT,
    "colisCount" INTEGER NOT NULL DEFAULT 0,
    "logoDataUrl" TEXT,
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Boutique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Livreur" (
    "id" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "cin" TEXT,
    "region" TEXT NOT NULL,
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "receptionRamassage" BOOLEAN NOT NULL DEFAULT false,
    "expedition" BOOLEAN NOT NULL DEFAULT false,
    "commissions" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Livreur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ramasseur" (
    "id" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "receptionRamassage" BOOLEAN NOT NULL DEFAULT false,
    "expedition" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ramasseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Colis" (
    "id" TEXT NOT NULL,
    "codeSuivi" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "boutique" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Nouveau',
    "etatFacturation" TEXT NOT NULL DEFAULT 'Non Facturé',
    "ville" TEXT NOT NULL,
    "prix" DOUBLE PRECISION NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "dateModification" TEXT,
    "dateLivraison" TEXT,
    "adresse" TEXT NOT NULL,
    "natureProduit" TEXT NOT NULL,
    "remarque" TEXT,
    "fragile" BOOLEAN NOT NULL DEFAULT false,
    "emballage" BOOLEAN NOT NULL DEFAULT false,
    "echange" BOOLEAN NOT NULL DEFAULT false,
    "fraisFragile" DOUBLE PRECISION,
    "fraisEmballage" DOUBLE PRECISION,
    "ouverture" BOOLEAN NOT NULL DEFAULT false,
    "essayage" BOOLEAN NOT NULL DEFAULT false,
    "typeColis" TEXT DEFAULT 'Normal',
    "retard" BOOLEAN NOT NULL DEFAULT false,
    "livreur" TEXT,
    "agence" TEXT,
    "agenceRamassage" TEXT,
    "motifReport" TEXT,
    "dateReportee" TEXT,
    "stockId" TEXT,
    "stockVariationId" TEXT,
    "proofImageDataUrl" TEXT,
    "signatureDataUrl" TEXT,
    "noResponseAttemptCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Colis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParcelEvent" (
    "id" TEXT NOT NULL,
    "colisId" TEXT NOT NULL,
    "timestamp" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "location" TEXT,
    "channel" TEXT NOT NULL,
    "reasonCode" TEXT,
    "note" TEXT,
    "proofImageDataUrl" TEXT,
    "signatureDataUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParcelEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ColisMessage" (
    "id" TEXT NOT NULL,
    "colisId" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ColisMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonRamassage" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'BON',
    "clientName" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "ramasseurName" TEXT,
    "ville" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "dateRamassage" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonRamassage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpeditionAgence" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "agenceSource" TEXT NOT NULL,
    "agenceDest" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "dateExpedition" TEXT,
    "dateReception" TEXT,
    "brandingSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpeditionAgence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LivraisonLivreur" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "livreurName" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "dateLivraison" TEXT,
    "totalCod" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LivraisonLivreur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetourColis" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "clientName" TEXT,
    "agenceName" TEXT,
    "livreurName" TEXT,
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "motif" TEXT,
    "brandingSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RetourColis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureClient" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "totalBrut" DOUBLE PRECISION NOT NULL,
    "fraisLivraison" DOUBLE PRECISION NOT NULL,
    "totalNet" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "datePaiement" TEXT,
    "brandingSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FactureClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureAgence" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "totalCod" DOUBLE PRECISION NOT NULL,
    "commission" DOUBLE PRECISION NOT NULL,
    "totalNet" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "datePaiement" TEXT,
    "brandingSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FactureAgence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureLivreur" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "livreurName" TEXT NOT NULL,
    "agenceName" TEXT NOT NULL,
    "colisCodes" TEXT NOT NULL DEFAULT '[]',
    "totalCod" DOUBLE PRECISION NOT NULL,
    "commission" DOUBLE PRECISION NOT NULL,
    "totalNet" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "dateCreation" TEXT NOT NULL,
    "datePaiement" TEXT,
    "brandingSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FactureLivreur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Depense" (
    "id" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "date" TEXT NOT NULL,
    "agenceName" TEXT,
    "auteur" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Depense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductStock" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "boutiqueName" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 0,
    "seuilAlerte" INTEGER NOT NULL DEFAULT 5,
    "prixUnitaire" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "variations" TEXT NOT NULL DEFAULT '[]',
    "etat" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockIncreaseRequest" (
    "id" TEXT NOT NULL,
    "stockId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "quantiteDemandee" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'En attente',
    "dateDemande" TEXT NOT NULL,
    "motifRejet" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockIncreaseRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reclamation" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "colisCode" TEXT,
    "sujet" TEXT NOT NULL,
    "priorite" TEXT NOT NULL DEFAULT 'Normale',
    "status" TEXT NOT NULL DEFAULT 'Ouverte',
    "messages" TEXT NOT NULL DEFAULT '[]',
    "dateCreation" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reclamation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlacklistEntry" (
    "id" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "nom" TEXT,
    "motif" TEXT NOT NULL,
    "ajoutePar" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "dateAjout" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlacklistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Annonce" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'info',
    "cibleRoles" TEXT NOT NULL DEFAULT '[]',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "dateCreation" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Annonce_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactMessage" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "dateEnvoi" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemConfiguration" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "adminProfile" TEXT NOT NULL DEFAULT '{}',
    "systemConfig" TEXT NOT NULL DEFAULT '{}',
    "statusConfigs" TEXT NOT NULL DEFAULT '[]',
    "villes" TEXT NOT NULL DEFAULT '[]',
    "regions" TEXT NOT NULL DEFAULT '[]',
    "emballages" TEXT NOT NULL DEFAULT '[]',
    "badges" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_clientName_idx" ON "User"("clientName");

-- CreateIndex
CREATE INDEX "User_agenceName_idx" ON "User"("agenceName");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_email_key" ON "TeamMember"("email");

-- CreateIndex
CREATE INDEX "TeamMember_ownerRole_ownerScopeName_idx" ON "TeamMember"("ownerRole", "ownerScopeName");

-- CreateIndex
CREATE UNIQUE INDEX "Agent_email_key" ON "Agent"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Agence_nom_key" ON "Agence"("nom");

-- CreateIndex
CREATE INDEX "Agence_region_idx" ON "Agence"("region");

-- CreateIndex
CREATE INDEX "Agence_etat_idx" ON "Agence"("etat");

-- CreateIndex
CREATE UNIQUE INDEX "ClientAccount_nom_key" ON "ClientAccount"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "ClientAccount_email_key" ON "ClientAccount"("email");

-- CreateIndex
CREATE INDEX "ClientAccount_agenceName_idx" ON "ClientAccount"("agenceName");

-- CreateIndex
CREATE INDEX "ClientAccount_etat_idx" ON "ClientAccount"("etat");

-- CreateIndex
CREATE INDEX "Boutique_clientName_idx" ON "Boutique"("clientName");

-- CreateIndex
CREATE UNIQUE INDEX "Livreur_email_key" ON "Livreur"("email");

-- CreateIndex
CREATE INDEX "Livreur_agenceName_idx" ON "Livreur"("agenceName");

-- CreateIndex
CREATE INDEX "Livreur_region_idx" ON "Livreur"("region");

-- CreateIndex
CREATE UNIQUE INDEX "Ramasseur_email_key" ON "Ramasseur"("email");

-- CreateIndex
CREATE INDEX "Ramasseur_agenceName_idx" ON "Ramasseur"("agenceName");

-- CreateIndex
CREATE UNIQUE INDEX "Colis_codeSuivi_key" ON "Colis"("codeSuivi");

-- CreateIndex
CREATE INDEX "Colis_clientName_idx" ON "Colis"("clientName");

-- CreateIndex
CREATE INDEX "Colis_status_idx" ON "Colis"("status");

-- CreateIndex
CREATE INDEX "Colis_ville_idx" ON "Colis"("ville");

-- CreateIndex
CREATE INDEX "Colis_livreur_idx" ON "Colis"("livreur");

-- CreateIndex
CREATE INDEX "Colis_agence_idx" ON "Colis"("agence");

-- CreateIndex
CREATE INDEX "Colis_etatFacturation_idx" ON "Colis"("etatFacturation");

-- CreateIndex
CREATE INDEX "Colis_telephone_idx" ON "Colis"("telephone");

-- CreateIndex
CREATE INDEX "ParcelEvent_colisId_idx" ON "ParcelEvent"("colisId");

-- CreateIndex
CREATE INDEX "ColisMessage_colisId_idx" ON "ColisMessage"("colisId");

-- CreateIndex
CREATE UNIQUE INDEX "BonRamassage_code_key" ON "BonRamassage"("code");

-- CreateIndex
CREATE INDEX "BonRamassage_clientName_idx" ON "BonRamassage"("clientName");

-- CreateIndex
CREATE INDEX "BonRamassage_agenceName_idx" ON "BonRamassage"("agenceName");

-- CreateIndex
CREATE INDEX "BonRamassage_status_idx" ON "BonRamassage"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ExpeditionAgence_code_key" ON "ExpeditionAgence"("code");

-- CreateIndex
CREATE INDEX "ExpeditionAgence_agenceSource_idx" ON "ExpeditionAgence"("agenceSource");

-- CreateIndex
CREATE INDEX "ExpeditionAgence_agenceDest_idx" ON "ExpeditionAgence"("agenceDest");

-- CreateIndex
CREATE INDEX "ExpeditionAgence_status_idx" ON "ExpeditionAgence"("status");

-- CreateIndex
CREATE UNIQUE INDEX "LivraisonLivreur_code_key" ON "LivraisonLivreur"("code");

-- CreateIndex
CREATE INDEX "LivraisonLivreur_livreurName_idx" ON "LivraisonLivreur"("livreurName");

-- CreateIndex
CREATE INDEX "LivraisonLivreur_agenceName_idx" ON "LivraisonLivreur"("agenceName");

-- CreateIndex
CREATE UNIQUE INDEX "RetourColis_code_key" ON "RetourColis"("code");

-- CreateIndex
CREATE INDEX "RetourColis_type_idx" ON "RetourColis"("type");

-- CreateIndex
CREATE INDEX "RetourColis_status_idx" ON "RetourColis"("status");

-- CreateIndex
CREATE UNIQUE INDEX "FactureClient_code_key" ON "FactureClient"("code");

-- CreateIndex
CREATE INDEX "FactureClient_clientName_idx" ON "FactureClient"("clientName");

-- CreateIndex
CREATE INDEX "FactureClient_status_idx" ON "FactureClient"("status");

-- CreateIndex
CREATE UNIQUE INDEX "FactureAgence_code_key" ON "FactureAgence"("code");

-- CreateIndex
CREATE INDEX "FactureAgence_agenceName_idx" ON "FactureAgence"("agenceName");

-- CreateIndex
CREATE INDEX "FactureAgence_status_idx" ON "FactureAgence"("status");

-- CreateIndex
CREATE UNIQUE INDEX "FactureLivreur_code_key" ON "FactureLivreur"("code");

-- CreateIndex
CREATE INDEX "FactureLivreur_livreurName_idx" ON "FactureLivreur"("livreurName");

-- CreateIndex
CREATE INDEX "FactureLivreur_status_idx" ON "FactureLivreur"("status");

-- CreateIndex
CREATE INDEX "Depense_agenceName_idx" ON "Depense"("agenceName");

-- CreateIndex
CREATE INDEX "Depense_categorie_idx" ON "Depense"("categorie");

-- CreateIndex
CREATE UNIQUE INDEX "ProductStock_sku_key" ON "ProductStock"("sku");

-- CreateIndex
CREATE INDEX "ProductStock_clientName_idx" ON "ProductStock"("clientName");

-- CreateIndex
CREATE INDEX "StockIncreaseRequest_stockId_idx" ON "StockIncreaseRequest"("stockId");

-- CreateIndex
CREATE INDEX "StockIncreaseRequest_clientName_idx" ON "StockIncreaseRequest"("clientName");

-- CreateIndex
CREATE INDEX "StockIncreaseRequest_status_idx" ON "StockIncreaseRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Reclamation_code_key" ON "Reclamation"("code");

-- CreateIndex
CREATE INDEX "Reclamation_clientName_idx" ON "Reclamation"("clientName");

-- CreateIndex
CREATE INDEX "Reclamation_status_idx" ON "Reclamation"("status");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistEntry_telephone_key" ON "BlacklistEntry"("telephone");

-- AddForeignKey
ALTER TABLE "ClientAccount" ADD CONSTRAINT "ClientAccount_agenceName_fkey" FOREIGN KEY ("agenceName") REFERENCES "Agence"("nom") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Boutique" ADD CONSTRAINT "Boutique_clientName_fkey" FOREIGN KEY ("clientName") REFERENCES "ClientAccount"("nom") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Livreur" ADD CONSTRAINT "Livreur_agenceName_fkey" FOREIGN KEY ("agenceName") REFERENCES "Agence"("nom") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ramasseur" ADD CONSTRAINT "Ramasseur_agenceName_fkey" FOREIGN KEY ("agenceName") REFERENCES "Agence"("nom") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Colis" ADD CONSTRAINT "Colis_clientName_fkey" FOREIGN KEY ("clientName") REFERENCES "ClientAccount"("nom") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParcelEvent" ADD CONSTRAINT "ParcelEvent_colisId_fkey" FOREIGN KEY ("colisId") REFERENCES "Colis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ColisMessage" ADD CONSTRAINT "ColisMessage_colisId_fkey" FOREIGN KEY ("colisId") REFERENCES "Colis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockIncreaseRequest" ADD CONSTRAINT "StockIncreaseRequest_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "ProductStock"("id") ON DELETE CASCADE ON UPDATE CASCADE;
