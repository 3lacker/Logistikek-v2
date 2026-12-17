import "server-only";

import { getSession } from "@/core/authorization/session";
import type { Permission } from "@/lib/types";

export async function requirePermission(permission: Permission) {
  const session = await getSession();

  if (!session?.user?.id) {
    throw new Error("UNAUTHORIZED");
  }

  if (!session.permissions.includes(permission)) {
    throw new Error("FORBIDDEN");
  }

  return session;
}
