/**
 * Shared rules for the approval workflows (outflow, procurement, uploads).
 * Keep these here so every workflow applies them the same way.
 */

export type Actor = { id: string; fullName: string; department?: string | null };

type MadeBy = { requestedById: string | null; requestedBy: string };

/** The person who raised a request. Matched by user id; the name is only a fallback for old rows saved without one. */
export function isMakerOf(row: MadeBy, user: Actor) {
  return row.requestedById ? row.requestedById === user.id : row.requestedBy === user.fullName;
}

/**
 * A Department Head acting on a request from their own department. A blank department
 * on either side never matches; only the Founder can act on those.
 */
export function isSameDeptHod(row: { department: string | null }, user: Actor, isHod: boolean) {
  return isHod && !!row.department && !!user.department && row.department === user.department;
}

/**
 * The department on a new request decides which HOD approves it, so staff cannot pick it:
 * it is the requester's own department. Only the Founder, or a user with no department
 * set, may choose one.
 */
export function requestDepartment(formValue: unknown, user: Actor, isFounder: boolean) {
  if (!isFounder && user.department) return user.department;
  return String(formValue || user.department || "") || null;
}

/** Statuses that count as "already approved at least once": editing these sends the request back for re-approval. */
export function isPastFirstApproval(status: string) {
  return status === "Pending Founder" || status === "Pending Finance";
}
