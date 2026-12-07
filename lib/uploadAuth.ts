import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { prisma } from "./prisma";
import { getPerms, type SessionUser } from "./rbac";

export type UploadRequest = {
  kind?: string;
  procurementId?: string | null;
  outflowId?: string | null;
  transactionId?: string | null;
  userId?: string | null;
  projectCode?: string | null;
  accessCode?: string | null;
  uploadedByRole?: string | null;
};

type Denied = { ok: false; status: number; error: string };
type Allowed = {
  ok: true;
  /** Signed-in staff member, or null for a client using a project access code. */
  user: SessionUser | null;
  /** True when the uploader is a client authenticated by access code. */
  isClient: boolean;
  project?: { projectCode: string; clientName: string } | null;
  transaction?: { id: string; txnId: string } | null;
};

const deny = (status: number, error: string): Denied => ({ ok: false, status, error });

function isMaker(row: { requestedById: string | null; requestedBy: string }, user: SessionUser) {
  // Prefer the stable user id; fall back to the name only for old rows saved without one.
  return row.requestedById ? row.requestedById === user.id : row.requestedBy === user.fullName;
}

/**
 * Single source of truth for who may attach a file to what. Used by /api/upload,
 * /api/upload-signature and /api/upload-complete so the three cannot drift apart.
 * Rules mirror who sees each upload control in the UI.
 */
export async function authorizeUpload(req: UploadRequest): Promise<Allowed | Denied> {
  const kind = req.kind || "project";
  const session = await getServerSession(authOptions);
  const raw = session?.user as (SessionUser & { active?: boolean }) | undefined;
  const user: SessionUser | null = raw?.id && raw.active !== false ? raw : null;
  const perms = user ? getPerms(user) : null;

  // Leave supporting documents: the signed-in employee, for their own request.
  if (kind === "leave") {
    if (!user) return deny(401, "Unauthorized");
    return { ok: true, user, isClient: false };
  }

  // Procurement: the maker, Procurement staff, or Founder.
  if (kind === "procurement") {
    if (!user || !perms) return deny(401, "Unauthorized");
    if (!req.procurementId) return deny(400, "procurementId required");
    const row = await prisma.procurementRequest.findUnique({ where: { id: req.procurementId } });
    if (!row) return deny(404, "Not found");
    if (!perms.isFounder && !perms.isProcurement && !isMaker(row, user)) {
      return deny(403, "Only the requester or Procurement can attach documents to this request");
    }
    return { ok: true, user, isClient: false };
  }

  // Outflow: the maker (or Founder).
  if (kind === "outflow") {
    if (!user || !perms) return deny(401, "Unauthorized");
    if (!req.outflowId) return deny(400, "outflowId required");
    const row = await prisma.outflowRequest.findUnique({ where: { id: req.outflowId } });
    if (!row) return deny(404, "Outflow not found");
    if (!perms.isFounder && !isMaker(row, user)) {
      return deny(403, "Only the requester can attach documents to this request");
    }
    return { ok: true, user, isClient: false };
  }

  // Finance transaction documents: finance access only (same as the Finance pages).
  if (kind === "finance") {
    if (!user || !perms) return deny(401, "Unauthorized");
    if (!req.transactionId) return deny(400, "transactionId required");
    if (!perms.canSeeFinance) return deny(403, "Not allowed");
    const txn = await prisma.transaction.findUnique({
      where: { id: req.transactionId },
      select: { id: true, txnId: true },
    });
    if (!txn) return deny(404, "Transaction not found");
    return { ok: true, user, isClient: false, transaction: txn };
  }

  // Employee HR documents: HR / Founder only (same as the HR pages).
  if (kind === "employee") {
    if (!user || !perms) return deny(401, "Unauthorized");
    if (!req.userId) return deny(400, "userId required");
    if (!perms.canManageHr) return deny(403, "Not allowed");
    const employee = await prisma.user.findUnique({ where: { id: req.userId }, select: { id: true } });
    if (!employee) return deny(404, "Employee not found");
    return { ok: true, user, isClient: false };
  }

  // Project / client documents.
  if (!req.projectCode) return deny(400, "projectCode required");
  const project = await prisma.project.findUnique({
    where: { projectCode: req.projectCode },
    select: { projectCode: true, clientName: true, clientAccessCode: true },
  });
  if (!project) return deny(404, "Project not found");

  if (kind === "client" && req.uploadedByRole === "client") {
    if (!req.accessCode || !project.clientAccessCode || req.accessCode !== project.clientAccessCode) {
      return deny(403, "Invalid access code");
    }
    return { ok: true, user, isClient: true, project };
  }

  if (!user) return deny(401, "Unauthorized");
  return { ok: true, user, isClient: false, project };
}

/** The filename prefix that resolveUploadTarget() generates for each kind. */
export function expectedFilenamePrefix(req: UploadRequest, sessionUserId?: string | null) {
  switch (req.kind || "project") {
    case "procurement":
      return `PROC_${req.procurementId}_`;
    case "outflow":
      return `OUT_${req.outflowId}_`;
    case "finance":
      return `FIN_${req.transactionId}_`;
    case "employee":
      return `HR_${req.userId}_`;
    case "leave":
      return `LEAVE_${sessionUserId}_`;
    default:
      return `${req.projectCode}_`;
  }
}
