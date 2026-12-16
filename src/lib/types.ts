import type { Permission } from "@/core/authorization/catalogue/permissionCatalog";

export type { Permission };

export const USER_ROLES = [
  "admin", "agent", "agence", "client", "client_user", "livreur", "ramasseur",
] as const;

export type UserRoleMode = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRoleMode {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}
