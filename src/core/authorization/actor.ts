import { cache } from "react";
import { prisma } from "@/lib/db";
import { parsePermissions } from "@/core/authorization/catalogue/permissionCatalog";
import { isUserRole, type UserRoleMode } from "@/lib/types";
import { getSession } from "./session";
import { AuthorizationError } from "./errors";
import type { EffectiveActor } from "./types";

async function resolveScopeNames(user: {
  id: string;
  email: string;
  name: string;
  role: UserRoleMode;
}): Promise<Pick<EffectiveActor, "clientName" | "agenceName" | "livreurName" | "ramasseurName">> {
  const email = user.email.toLowerCase();

  if (user.role === "client_user") {
    const team = await prisma.teamMember.findUnique({
      where: { email },
      select: { ownerRole: true, ownerScopeName: true },
    });
    if (team?.ownerRole === "client" && team.ownerScopeName) {
      return { clientName: team.ownerScopeName };
    }
  }

  if (user.role === "client" || user.role === "client_user") {
    const client = await prisma.clientAccount.findFirst({
      where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { nom: user.name }] },
      select: { nom: true },
    });
    return { clientName: client?.nom ?? user.name };
  }

  if (user.role === "agence") {
    const agence = await prisma.agence.findFirst({
      where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { nom: user.name }] },
      select: { nom: true },
    });
    return { agenceName: agence?.nom ?? user.name };
  }

  if (user.role === "livreur") {
    const livreur = await prisma.livreur.findFirst({
      where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { nom: user.name }] },
      select: { nom: true, agenceName: true },
    });
    return livreur
      ? { livreurName: livreur.nom, agenceName: livreur.agenceName }
      : { livreurName: user.name };
  }

  if (user.role === "ramasseur") {
    const ramasseur = await prisma.ramasseur.findFirst({
      where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { nom: user.name }] },
      select: { nom: true, agenceName: true },
    });
    return ramasseur
      ? { ramasseurName: ramasseur.nom, agenceName: ramasseur.agenceName }
      : { ramasseurName: user.name };
  }

  return {};
}

export const getActor = cache(async (): Promise<EffectiveActor | null> => {
  const session = await getSession();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      zone: true,
      permissions: true,
      etat: true,
    },
  });
  if (!user || user.etat !== "Active" || !isUserRole(user.role)) return null;

  const scope = await resolveScopeNames({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return {
    userId: user.id,
    email: user.email,
    displayName: user.name || user.email,
    role: user.role,
    isRealAdmin: user.role === "admin",
    isImpersonating: false,
    ...scope,
    ...(user.zone ? { zone: user.zone } : {}),
    permissions: parsePermissions(user.permissions),
  };
});

export async function requireActor(): Promise<EffectiveActor> {
  const actor = await getActor();
  if (!actor) {
    throw new AuthorizationError("Authentification requise.", { status: 401 });
  }
  return actor;
}
