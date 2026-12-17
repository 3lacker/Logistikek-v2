import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { ROLE_DEFAULT_PERMISSIONS } from '../src/modules/permissions/roleDefaultPermissions';
import type { UserRoleMode } from '../src/lib/types';

const prisma = new PrismaClient();

const SEED_PASSWORD = '12345678';

type SeedUser = {
  email: string;
  name: string;
  role: UserRoleMode;
  roleLabel: string;
  zone?: string;
  badgeText: string;
  description: string;
  permissions?: string[];
};

const SEED_USERS: SeedUser[] = [
  {
    email: 'admin@gmail.com',
    name: 'charaf chaouki',
    role: 'admin',
    roleLabel: 'Admin Central',
    badgeText: 'Administration Centrale',
    description: 'Accès complet aux 21 modules, facturation COD, agences et configuration.',
  },
  {
    email: 'client@gmail.com',
    name: 'Mohamed Nouri',
    role: 'client',
    roleLabel: 'Client',
    badgeText: 'Boutiques Brandly & Brandlo',
    description: 'Expéditions, import CSV, boutiques en ligne et virements COD.',
  },
  {
    email: 'livreur@gmail.com',
    name: 'ahmad khalid',
    role: 'livreur',
    roleLabel: 'Livreur PWA',
    badgeText: 'Secteur Casablanca',
    description: 'Tournée du jour, scan colis, preuve POD et versement cash.',
  },
  {
    email: 'agence@gmail.com',
    name: 'Agence Casablanca',
    role: 'agence',
    roleLabel: 'Agence Hub',
    badgeText: 'Hub Principal CS-06',
    description: 'Réception manifestes inter-agences, tri local et bordereaux hub.',
  },
  {
    email: 'agent@gmail.com',
    name: 'Salma Bennani',
    role: 'agent',
    roleLabel: 'Agent Staff (PBAC)',
    zone: 'Casablanca',
    badgeText: 'Zone Casablanca · Droits PBAC',
    description: 'Staff interne scopé par zone avec matrice granulaire Voir / Ajouter / Éditer / Supprimer.',
  },
  {
    email: 'ramasseur@gmail.com',
    name: 'Ramasseur 2 mohamed',
    role: 'ramasseur',
    roleLabel: 'Ramasseur PWA',
    badgeText: 'Collectes Casablanca',
    description: 'Collecte des bons de ramassage assignés et scan dépôt agence.',
  },
];

async function main() {
  console.log('Seeding users...');

  for (const u of SEED_USERS) {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
    const data = {
      passwordHash,
      role: u.role,
      roleLabel: u.roleLabel,
      name: u.name,
      zone: u.zone ?? null,
      permissions: JSON.stringify(u.permissions ?? ROLE_DEFAULT_PERMISSIONS[u.role] ?? []),
      badgeText: u.badgeText,
      description: u.description,
      etat: 'Active',
    };

    await prisma.user.upsert({
      where: { email: u.email },
      update: data,
      create: { email: u.email, ...data },
    });
  }

  console.log(`Seeded ${SEED_USERS.length} users.`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
