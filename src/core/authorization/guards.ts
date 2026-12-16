import "server-only";

import { auth } from "@/lib/auth";
import type { Permission } from "@/lib/types";

export async function requirePermission(permission: Permission) {
  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("UNAUTHORIZED");
  }

  if (!session.permissions.includes(permission)) {
    throw new Error("FORBIDDEN");
  }

  return session;
}
