import type { Permission } from "@/lib/types";

export class AuthorizationError extends Error {
  readonly status: number;
  readonly permission?: Permission;

  constructor(
    message: string,
    options: { status?: number; permission?: Permission } = {}
  ) {
    super(message);
    this.name = "AuthorizationError";
    this.status = options.status ?? 403;
    this.permission = options.permission;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
