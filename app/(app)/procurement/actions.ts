"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { logWork } from "@/lib/activity";
import { createTransaction } from "@/lib/txn";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** The maker is matched by user id; the name is only used for old rows saved without an id. */
function isMakerOf(
  row: { requestedById: string | null; requestedBy: string },
  user: { id: string; fullName: string }
) {
  return row.requestedById ? row.requestedById === user.id : row.requestedBy === user.fullName;
}

/** Design, Procurement, Founder, HOD can request */
export async function requestProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  const canRequest =
    perms.isFounder ||
    perms.isProcurement ||
    perms.isDesign ||
    perms.isHod ||
    perms.canRequestProcurement;
  if (!canRequest) throw new Error("Not allowed");

  const title = String(formData.get("title") || "").trim();
  if (!title) return;

  const row = await prisma.procurementRequest.create({
    data: {
      title,
      description: String(formData.get("description") || "") || null,
      category: String(formData.get("category") || "") || null,
      projectCode: String(formData.get("projectCode") || "") || null,
      estimatedCost: Number(String(formData.get("estimatedCost") || "0").replace(/,/g, "")),
      vendorPreferred: String(formData.get("vendorPreferred") || "") || null,
      payeeName: String(formData.get("payeeName") || "") || null,
      payeeBankName: String(formData.get("payeeBankName") || "") || null,
      payeeAccountNo: String(formData.get("payeeAccountNo") || "") || null,
      payeeAccountName: String(formData.get("payeeAccountName") || "") || null,
      requestedBy: user.fullName,
      requestedById: user.id,
      department: user.department || null,
      status: "Pending Procurement HOD",
    },
  });
  await logWork(user, "Procurement Requested", { entityType: "procurement", entityId: row.id, details: title });
  revalidatePath("/procurement");
  redirect(`/procurement?created=${row.id}&ok=` + encodeURIComponent("Submitted. Upload supporting docs, then Procurement HOD reviews."));
}

/** Head of Procurement processes / first approval */
export async function hodApproveProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.isFounder && !(perms.isHod && perms.isProcurement)) {
    redirect("/procurement?error=" + encodeURIComponent("Only Head of Procurement (or Founder) can approve at this step"));
  }
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "approve");
  const note = String(formData.get("note") || "");
  // Only a request still waiting at this step can be decided here.
  const result = await prisma.procurementRequest.updateMany({
    where: { id, status: "Pending Procurement HOD" },
    data: {
      status: decision === "approve" ? "Pending Founder" : "Rejected",
      hodApprovedBy: user.fullName,
      hodNote: note || null,
      hodDate: new Date().toISOString(),
      processedBy: user.fullName,
      processedAt: new Date().toISOString(),
      procurementNote: note || null,
    },
  });
  if (result.count === 0) {
    redirect("/procurement?error=" + encodeURIComponent("This request is no longer waiting for Procurement HOD review"));
  }
  revalidatePath("/procurement");
}

export async function founderApproveProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.isFounder) redirect("/procurement?error=" + encodeURIComponent("Founder only"));
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "approve");
  const note = String(formData.get("note") || "");
  // Only a request waiting for the Founder can be decided here. Without this, a
  // Disbursed or Rejected request could be pushed back to Pending Finance and paid twice.
  const result = await prisma.procurementRequest.updateMany({
    where: { id, status: "Pending Founder" },
    data: {
      status: decision === "approve" ? "Pending Finance" : "Rejected",
      founderApprovedBy: user.fullName,
      founderNote: note || null,
      founderDate: new Date().toISOString(),
    },
  });
  if (result.count === 0) {
    redirect("/procurement?error=" + encodeURIComponent("This request is no longer waiting for Founder approval"));
  }
  revalidatePath("/procurement");
}

export async function financeDisburseProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.isHeadOfFinance) redirect("/procurement?error=" + encodeURIComponent("Only Head of Finance can disburse"));
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "release");
  const note = String(formData.get("note") || "");
  const row = await prisma.procurementRequest.findUnique({ where: { id } });
  if (!row || row.status !== "Pending Finance") return;

  if (decision === "reject") {
    await prisma.procurementRequest.updateMany({
      where: { id, status: "Pending Finance" },
      data: {
        status: "Rejected",
        financeReleasedBy: user.fullName,
        financeNote: note || null,
        financeDate: new Date().toISOString(),
      },
    });
    revalidatePath("/procurement");
    return;
  }

  // Claim the request first with a conditional update, so a double-click or two
  // finance users disbursing at the same moment can only create ONE expense.
  const claimed = await prisma.procurementRequest.updateMany({
    where: { id, status: "Pending Finance" },
    data: {
      status: "Disbursed",
      financeReleasedBy: user.fullName,
      financeNote: note || null,
      financeDate: new Date().toISOString(),
    },
  });
  if (claimed.count === 0) return;

  let txn;
  try {
    txn = await createTransaction(
      {
        type: "Expense",
        category: "Procurement",
        description: `${row.title} · ${row.projectCode || ""} · ${row.payeeName || row.vendorPreferred || ""}`,
        amount: row.estimatedCost,
        projectCode: row.projectCode,
        createdBy: user.fullName,
      },
      user
    );
  } catch (e) {
    // Put it back in the finance queue so it can be retried.
    await prisma.procurementRequest.update({
      where: { id },
      data: { status: "Pending Finance", financeReleasedBy: null, financeNote: row.financeNote, financeDate: row.financeDate },
    });
    throw e;
  }

  await prisma.procurementRequest.update({
    where: { id },
    data: { linkedTxnId: txn.txnId },
  });
  revalidatePath("/procurement");
  revalidatePath("/finance");
}


/** Maker or Procurement HOD can edit while Pending Procurement HOD */
export async function editProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const row = await prisma.procurementRequest.findUnique({ where: { id } });
  if (!row) redirect("/procurement?error=" + encodeURIComponent("Request not found"));
  const editableStatuses = ["Pending Procurement HOD", "Pending Founder", "Pending Finance", "Recalled"];
  if (!editableStatuses.includes(row.status)) {
    redirect("/procurement?error=" + encodeURIComponent("This request can no longer be edited"));
  }
  const isMaker = isMakerOf(row, user);
  const isProcHod = perms.isFounder || (perms.isHod && perms.isProcurement);
  if (!isMaker && !isProcHod) {
    redirect("/procurement?error=" + encodeURIComponent("Only the maker or Head of Procurement can edit this request"));
  }

  // Any edit after the Procurement HOD has approved (cost, payee, bank details...) voids
  // the earlier approvals: the request goes back to Pending Procurement HOD.
  const wasApproved = row.status === "Pending Founder" || row.status === "Pending Finance";
  const nextStatus = row.status === "Recalled" || wasApproved ? "Pending Procurement HOD" : row.status;
  const editNote =
    row.status === "Recalled"
      ? `Edited after recall by ${user.fullName}`
      : wasApproved
        ? `Edited by ${user.fullName} after approval: sent back for re-approval`
        : row.hodNote;
  await prisma.procurementRequest.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(wasApproved
        ? {
            hodApprovedBy: null,
            founderApprovedBy: null,
            founderNote: null,
            founderDate: null,
          }
        : {}),
      title: String(formData.get("title") || row.title),
      description: String(formData.get("description") || "") || null,
      category: String(formData.get("category") || "") || null,
      projectCode: String(formData.get("projectCode") || "") || null,
      estimatedCost: Number(String(formData.get("estimatedCost") || row.estimatedCost).replace(/,/g, "")),
      vendorPreferred: String(formData.get("vendorPreferred") || "") || null,
      payeeName: String(formData.get("payeeName") || "") || null,
      payeeBankName: String(formData.get("payeeBankName") || "") || null,
      payeeAccountNo: String(formData.get("payeeAccountNo") || "") || null,
      payeeAccountName: String(formData.get("payeeAccountName") || "") || null,
      hodNote: editNote,
      hodDate: new Date().toISOString(),
    },
  });
  revalidatePath("/procurement");
  redirect(
    "/procurement?ok=" +
      encodeURIComponent(
        wasApproved
          ? "Procurement request updated and sent back to Procurement HOD for re-approval"
          : "Procurement request updated"
      )
  );
}




/** RECALL — previous approval level */
export async function recallProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const reason = String(formData.get("reason") || "").trim();
  const row = await prisma.procurementRequest.findUnique({ where: { id } });
  if (!row) redirect("/procurement?error=" + encodeURIComponent("Request not found"));

  const previous: Record<string, string> = {
    "Pending Finance": "Pending Founder",
    "Pending Founder": "Pending Procurement HOD",
    "Pending Procurement HOD": "Recalled",
  };
  if (!previous[row.status]) {
    redirect("/procurement?error=" + encodeURIComponent("Cannot recall from this stage"));
  }

  const isMaker = isMakerOf(row, user);
  let allowed = false;
  if (row.status === "Pending Finance") {
    allowed = perms.isFounder || perms.isHeadOfFinance;
  } else if (row.status === "Pending Founder") {
    allowed = perms.isFounder || (perms.isHod && perms.isProcurement);
  } else if (row.status === "Pending Procurement HOD") {
    allowed = perms.isFounder || isMaker || (perms.isHod && perms.isProcurement);
  }
  if (!allowed) redirect("/procurement?error=" + encodeURIComponent("Not allowed to recall at this stage"));

  const nextStatus = previous[row.status];
  const note = reason
    ? `Recalled by ${user.fullName} → ${nextStatus}: ${reason}`
    : `Recalled by ${user.fullName} → ${nextStatus}`;

  await prisma.procurementRequest.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(row.status === "Pending Finance"
        ? { financeNote: note, financeDate: new Date().toISOString() }
        : row.status === "Pending Founder"
          ? { founderNote: note, founderDate: new Date().toISOString() }
          : { hodNote: note, hodDate: new Date().toISOString() }),
    },
  });
  revalidatePath("/procurement");
  redirect("/procurement?ok=" + encodeURIComponent(`Recalled to: ${nextStatus}`));
}

/** CANCEL — void requisition */
export async function cancelProcurement(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const reason = String(formData.get("reason") || "").trim();
  const row = await prisma.procurementRequest.findUnique({ where: { id } });
  if (!row) redirect("/procurement?error=" + encodeURIComponent("Request not found"));

  const cancellable = [
    "Pending Procurement HOD",
    "Pending Founder",
    "Pending Finance",
    "Recalled",
  ];
  if (!cancellable.includes(row.status)) {
    redirect("/procurement?error=" + encodeURIComponent("Cannot cancel at this stage"));
  }

  const isMaker = isMakerOf(row, user);
  if (
    !perms.isFounder &&
    !perms.isHeadOfFinance &&
    !isMaker &&
    !(perms.isHod && perms.isProcurement)
  ) {
    redirect("/procurement?error=" + encodeURIComponent("Not allowed to cancel"));
  }

  await prisma.procurementRequest.update({
    where: { id },
    data: {
      status: "Cancelled",
      financeNote: reason
        ? `CANCELLED (void) by ${user.fullName}: ${reason}`
        : `CANCELLED (void) by ${user.fullName}`,
      financeDate: new Date().toISOString(),
    },
  });
  revalidatePath("/procurement");
  redirect("/procurement?ok=" + encodeURIComponent("Requisition cancelled (voided)"));
}

export async function resubmitProcurement(formData: FormData) {
  const { user } = await requireUser();
  const id = String(formData.get("id") || "");
  const row = await prisma.procurementRequest.findUnique({ where: { id } });
  if (!row) redirect("/procurement?error=" + encodeURIComponent("Request not found"));
  if (row.status !== "Recalled") redirect("/procurement?error=" + encodeURIComponent("Only recalled requests can be resubmitted"));
  const isMaker = isMakerOf(row, user);
  if (!isMaker) redirect("/procurement?error=" + encodeURIComponent("Only the maker can resubmit"));

  await prisma.procurementRequest.update({
    where: { id },
    data: {
      status: "Pending Procurement HOD",
      hodNote: `Resubmitted by ${user.fullName}`,
      hodDate: new Date().toISOString(),
    },
  });
  revalidatePath("/procurement");
  redirect("/procurement?ok=" + encodeURIComponent("Resubmitted to Procurement HOD"));
}
