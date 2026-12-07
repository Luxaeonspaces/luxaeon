import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { cache } from "react";
import { authOptions } from "./auth";
import { getPerms, type SessionUser } from "./rbac";

/**
 * The signed-in user for server pages and server actions; redirects to /login when
 * there is none. Memoised per request, so calling it from several components is free.
 *
 * The session itself is re-checked against the database (see the jwt callback in
 * lib/auth.ts), so a disabled, deleted or re-passworded account is signed out here too.
 * API route handlers use getSessionUser() from lib/sessionUser instead.
 */
export const requireUser = cache(async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const u = session.user;
  if (u.role === "Inactive") redirect("/login?error=disabled");

  const user: SessionUser = {
    id: u.id,
    username: u.username,
    fullName: u.fullName || u.name || u.username,
    role: u.role,
    department: u.department ?? null,
  };

  return { user, perms: getPerms(user), session };
});
