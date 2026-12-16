import "next-auth";
import type { Permission, UserRoleMode } from "@/lib/types";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRoleMode;
    } & DefaultSession["user"];
    permissions: Permission[];
  }
}
