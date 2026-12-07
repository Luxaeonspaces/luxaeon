import { prisma } from "./prisma";
import { logTxnAudit } from "./txnAudit";
import { createWithNextCode } from "./sequence";

export async function createTransaction(data, user) {
  const year = new Date().getFullYear();
  const row = await createWithNextCode({
    prefix: `LX-TXN-${year}-`,
    pad: 5,
    existingCodes: async (prefix) =>
      (
        await prisma.transaction.findMany({
          where: { txnId: { startsWith: prefix } },
          select: { txnId: true },
        })
      ).map((t) => t.txnId),
    create: (txnId) =>
      prisma.transaction.create({
        data: {
          txnId,
          type: data.type,
          category: data.category || null,
          description: data.description || null,
          amount: data.amount,
          projectCode: data.projectCode || null,
          salesPersonId: data.salesPersonId || null,
          salesPersonName: data.salesPersonName || null,
          clientName: data.clientName || null,
          createdBy: data.createdBy || user?.fullName || null,
          date: data.date || new Date().toISOString().slice(0, 10),
        },
      }),
  });
  await logTxnAudit({
    transactionId: row.id,
    txnId: row.txnId,
    action: "Created",
    details: `${row.type} · NGN ${row.amount} · ${row.description || ""}`,
    user,
    performedBy: data.createdBy || undefined,
  });
  return row;
}