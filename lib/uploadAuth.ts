import { prisma } from "./prisma";
import { getPerms, type SessionUser } from "./rbac";
import { getSessionUser } from "./sessionUser";
import { isMakerOf } from "./workflow";

export type UploadRequest = {
  kind?: string;
  procurementId?: string | null;
  outflowId?: string | null;
  transactionId?: string | null;
  userId?: string | null;
  projectCode?: string | null;
};

type Denied = { ok: false; status: number; error: string };
type Allowed = {
  ok: true;
  user: SessionUser;
  project?: { projectCode: string; clientName: string } | null;
  transaction?: { id: string; txnId: string } | null;
};

const deny = (status: number, error: string): Denied => ({ ok: false, status, error });

/**
 * Single source of truth for who may attach a file to what. Used by /api/upload,
 * /api/upload-signature and /api/upload-complete so the three cannot drift apart.
 * Rules mirror who sees each upload control in the UI. Every upload needs a signed-in user.
 */
export async function authorizeUpload(req: UploadRequest): Promise<Allowed | Denied> {
  const kind = req.kind || "project";
  const user = await getSessionUser();
  if (!user) return deny(401, "Unauthorized");
  const perms = getPerms(user);

  // Leave supporting documents: the signed-in employee, for their own request.
  if (kind === "leave") {
    return { ok: true, user };
  }

  // Procurement: the maker, Procurement staff, or Founder.
  if (kind === "procurement") {
    if (!req.procurementId) return deny(400, "procurementId required");
    const row = await prisma.procurementRequest.findUnique({ where: { id: req.procurementId } });
    if (!row) return deny(404, "Not found");
    if (!perms.isFounder && !perms.isProcurement && !isMakerOf(row, user)) {
      return deny(403, "Only the requester or Procurement can attach documents to this request");
    }
    return { ok: true, user };
  }

  // Outflow: the maker (or Founder).
  if (kind === "outflow") {
    if (!req.outflowId) return deny(400, "outflowId required");
    const row = await prisma.outflowRequest.findUnique({ where: { id: req.outflowId } });
    if (!row) return deny(404, "Outflow not found");
    if (!perms.isFounder && !isMakerOf(row, user)) {
      return deny(403, "Only the requester can attach documents to this request");
    }
    return { ok: true, user };
  }

  // Finance transaction documents: finance access only (same as the Finance pages).
  if (kind === "finance") {
    if (!req.transactionId) return deny(400, "transactionId required");
    if (!perms.canSeeFinance) return deny(403, "Not allowed");
    const txn = await prisma.transaction.findUnique({
      where: { id: req.transactionId },
      select: { id: true, txnId: true },
    });
    if (!txn) return deny(404, "Transaction not found");
    return { ok: true, user, transaction: txn };
  }

  // Employee HR documents: HR / Founder only (same as the HR pages).
  if (kind === "employee") {
    if (!req.userId) return deny(400, "userId required");
    if (!perms.canManageHr) return deny(403, "Not allowed");
    const employee = await prisma.user.findUnique({ where: { id: req.userId }, select: { id: true } });
    if (!employee) return deny(404, "Employee not found");
    return { ok: true, user };
  }

  // Project files and documents shared with the client: any signed-in staff member.
  if (!req.projectCode) return deny(400, "projectCode required");
  const project = await prisma.project.findUnique({
    where: { projectCode: req.projectCode },
    select: { projectCode: true, clientName: true },
  });
  if (!project) return deny(404, "Project not found");
  return { ok: true, user, project };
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
