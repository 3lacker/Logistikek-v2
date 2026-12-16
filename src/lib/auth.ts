import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { parsePermissions } from "@/core/authorization/catalogue/permissionCatalog";
import { isUserRole } from "@/lib/types";
import { loginSchema } from "@/modules/auth/schemas";

if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET) {
  throw new Error("AUTH_SECRET environment variable must be set in production");
}



export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/connexion",
  },
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const { password } = parsed.data;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || user.etat !== "Active") return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: String(user.id),
          email: user.email,
          name: user.displayName || user.email,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      session.permissions = [];
      if (!session.user) return session;
      session.user.id = "";
      session.user.role = "agent";
      if (!token.sub) return session;

      const user = await prisma.user.findUnique({
        where: { id: token.sub },
        select: { id: true, role: true, permissions: true, etat: true },
      });
      if (!user || user.etat !== "Active" || !isUserRole(user.role)) {
        session.user.id = "";
        return session;
      }

      session.user.id = user.id;
      session.user.role = user.role;
      session.permissions = parsePermissions(user.permissions);
      return session;
    },
  },
});
