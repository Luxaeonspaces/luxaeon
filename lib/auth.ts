import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { isRetiredPassword } from "./passwordPolicy";
import { createHash } from "crypto";

/** How often a signed-in session is re-checked against the database. */
const CHECK_INTERVAL_MS = 30 * 1000;

/**
 * A short fingerprint of the stored password hash, kept in the session token. When the
 * password changes (user changes it, or an admin resets it) the fingerprint no longer
 * matches and every existing session for that account is signed out.
 */
function passwordFingerprint(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}

/** Login lockout: this many failures for one username within the window locks it. */
const MAX_FAILED_LOGINS = 10;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Failed attempts are stored in the audit log, so they need no extra table and the
 * Founder / IT can see them. Only failures since the account's last successful login count.
 */
async function isLockedOut(username: string) {
  const windowStart = new Date(Date.now() - LOCKOUT_WINDOW_MS);
  const lastSuccess = await prisma.auditLog.findFirst({
    where: { username, action: "Login", createdAt: { gte: windowStart } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const failures = await prisma.auditLog.count({
    where: {
      username,
      action: "Login Failed",
      createdAt: { gte: lastSuccess?.createdAt ?? windowStart },
    },
  });
  return failures >= MAX_FAILED_LOGINS;
}

async function recordFailedLogin(username: string, reason: string) {
  await prisma.auditLog
    .create({
      data: {
        username: username.slice(0, 100),
        action: "Login Failed",
        entityType: "user",
        details: reason,
      },
    })
    .catch((error) => console.error("Failed-login audit failed", error));
}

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

        // Too many recent failures for this username: refuse without checking the password.
        if (await isLockedOut(username)) {
          throw new Error("LOCKED");
        }

        // Every account, including the founder, is verified against its stored
        // password hash. There is no hardcoded login: the founder account is created
        // by `npm run db:seed`, and its password is changed from Settings.
        const user = await prisma.user.findUnique({ where: { username } });

        if (!user) {
          // Deleted or never existed
          await recordFailedLogin(username, "Unknown username");
          throw new Error("DELETED");
        }
        if (!user.active) {
          throw new Error("DISABLED");
        }

        // The old public default password is refused even if it is still the stored one.
        if (isRetiredPassword(credentials.password)) {
          await recordFailedLogin(username, "Retired default password");
          throw new Error("DEFAULT_PASSWORD");
        }

        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) {
          await recordFailedLogin(username, "Wrong password");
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
          pwv: passwordFingerprint(user.passwordHash),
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
        token.pwv = u.pwv;
        token.checkedAt = Date.now();
        return token;
      }

      // A revoked session stays revoked: the person has to sign in again.
      if (token.revoked) return token;

      // Re-check the account against the database at most every CHECK_INTERVAL_MS, so that
      // disabling or deleting a user, resetting their password, or changing their role or
      // department takes effect within seconds instead of when the 12-hour session expires.
      const checkedAt = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      if (Date.now() - checkedAt < CHECK_INTERVAL_MS) return token;

      try {
        const fresh = await prisma.user.findUnique({
          where: { id: String(token.id) },
          select: { username: true, fullName: true, role: true, department: true, active: true, passwordHash: true },
        });

        // Sessions created before this check existed carry no password fingerprint;
        // adopt the current one instead of logging everyone out on deploy.
        const pwvMismatch = !!token.pwv && fresh && token.pwv !== passwordFingerprint(fresh.passwordHash);

        if (!fresh || !fresh.active || fresh.role === "Inactive" || pwvMismatch) {
          token.revoked = true;
          token.active = false;
          return token;
        }

        token.username = fresh.username;
        token.fullName = fresh.fullName;
        token.role = fresh.role;
        token.department = fresh.department;
        token.pwv = passwordFingerprint(fresh.passwordHash);
        token.checkedAt = Date.now();
      } catch (error) {
        // A database hiccup should not log everyone out; try again on the next request.
        console.error("Session re-check failed", error);
      }
      return token;
    },
    async session({ session, token }) {
      // Revoked (disabled, deleted or password changed): return a session with no user.
      // Every page and API route already treats a missing session.user as signed out.
      if (token.revoked) {
        return { expires: session.expires } as any;
      }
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
