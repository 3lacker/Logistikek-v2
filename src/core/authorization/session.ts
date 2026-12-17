import "server-only";
import { cache } from "react";
import { auth } from "@/lib/auth";

export const getSession = cache(async () => {
  const session = await auth();

  if (!session?.user?.id) {
    return null;
  }

  return session;
});
