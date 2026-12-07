import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { isRetiredPassword } from "./passwordPolicy";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error("MISSING");
        }
        const username = credentials.username.toLowerCase().trim();
        // Every account, including the founder, is verified against its stored
        // password hash. There is no hardcoded login: the founder account is created
        // by `npm run db:seed`, and its password is changed from Settings.
        const user = await prisma.user.findUnique({ where: { username } });

        if (!user) {
          // Deleted or never existed
          throw new Error("DELETED");
        }
        if (!user.active) {
          throw new Error("DISABLED");
        }

        // The old public default password is refused even if it is still the stored one.
        if (isRetiredPassword(credentials.password)) {
          throw new Error("DEFAULT_PASSWORD");
        }

        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) {
          throw new Error("INVALID");
        }

        void prisma.auditLog.create({
          data: {
            username: user.username,
            fullName: user.fullName,
            role: user.role,
            department: user.department,
            action: "Login",
            entityType: "user",
            entityId: user.id,
            details: "Successful login",
          },
        }).catch((error) => console.error("Login audit failed", error));

        return {
          id: user.id,
          name: user.fullName,
          email: user.username,
          username: user.username,
          fullName: user.fullName,
          role: user.role,
          department: user.department,
        } as any;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as any;
        token.id = u.id;
        token.username = u.username;
        token.fullName = u.fullName;
        token.role = u.role;
        token.department = u.department;
        token.active = true;
        return token;
      }

      // Avoid repetitive DB lookups on every request. The session is treated as the
      // current identity source, and actions that need a fresh state can validate
      // explicitly when they are about to mutate data.
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).username = token.username;
        (session.user as any).fullName = token.fullName;
        (session.user as any).role = token.role;
        (session.user as any).department = token.department;
        (session.user as any).active = token.active !== false;
        (session.user as any).disabledReason = token.disabledReason;
      }
      return session;
    },
  },
};
