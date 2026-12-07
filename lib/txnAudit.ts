import { prisma } from "./prisma";
import type { SessionUser } from "./rbac";

export type TxnAuditEntry = {
  transactionId?: string | null;
  txnId?: string | null;
  action: string;
  details?: string | null;
  user?: Partial<SessionUser> | null;
  performedBy?: string | null;
};

/** Records an entry in a transaction's audit trail. Never throws: auditing must not break the action. */
export async function logTxnAudit({
  transactionId,
  txnId,
  action,
  details,
  user,
  performedBy = null,
}: TxnAuditEntry) {
  try {
    await prisma.transactionAudit.create({
      data: {
        transactionId: transactionId || null,
        txnId: txnId || null,
        action,
        details: details || null,
        performedBy: user?.fullName || performedBy || null,
        performedById: user?.id || null,
        role: user?.role || null,
        department: user?.department || null,
      },
    });
  } catch (e) {
    console.error("txn audit failed", e);
  }
}
