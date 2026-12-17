import type { Permission, UserRoleMode } from "@/lib/types";

export interface EffectiveActor {
  userId: string;
  email: string;
  displayName: string;
  role: UserRoleMode;
  isRealAdmin: boolean;
  isImpersonating: boolean;
  apiPrincipal?: boolean;
  clientName?: string;
  agenceName?: string;
  livreurName?: string;
  ramasseurName?: string;
  zone?: string;
  permissions: Permission[];
}
