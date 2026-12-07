import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { getPerms, type SessionUser } from "./rbac";

/**
 * The signed-in user for API route handlers, or null. Server pages and actions use
 * requireUser() from lib/session instead, which redirects to /login.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const u = session?.user;
  if (!u?.id) return null;
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName || u.name || u.username,
    role: u.role,
    department: u.department ?? null,
  };
}

/** The signed-in user and their permissions, or null. */
export async function getSessionUserWithPerms() {
  const user = await getSessionUser();
  return user ? { user, perms: getPerms(user) } : null;
}
