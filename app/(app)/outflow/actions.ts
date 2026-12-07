"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { logWork } from "@/lib/activity";
import { createTransaction } from "@/lib/txn";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type Actor = { id: string; fullName: string; department?: string | null };

/** The maker is matched by user id; the name is only used for old rows saved without an id. */
function isMakerOf(row: { requestedById: string | null; requestedBy: string }, user: Actor) {
  return row.requestedById ? row.requestedById === user.id : row.requestedBy === user.fullName;
}

/**
 * A Department Head may act only on requests from their own department. A blank
 * department on either side no longer counts as a match: only the Founder can act on those.
 */
function isSameDeptHod(row: { department: string | null }, user: Actor, isHod: boolean) {
  return isHod && !!row.department && !!user.department && row.department === user.department;
}

/**
 * The department decides which HOD approves, so staff cannot pick it. It is the
 * requester's own department; only the Founder, or a user with no department set,
 * may choose one from the form.
 */
function requestDepartment(formValue: FormDataEntryValue | null, user: Actor, isFounder: boolean, fallback?: string | null) {
  if (!isFounder && user.department) return user.department;
  return String(formValue || fallback || user.department || "") || null;
}

export async function createOutflow(formData: FormData) {
  const { user, perms } = await requireUser();
  const description = String(formData.get("description") || "").trim();
  const amount = Number(String(formData.get("amount") || "0").replace(/,/g, ""));
  if (!description || amount <= 0) {
    redirect("/outflow?error=" + encodeURIComponent("Description and amount required"));
  }

  const row = await prisma.outflowRequest.create({
    data: {
      requestedBy: user.fullName,
      requestedById: user.id,
      department: requestDepartment(formData.get("department"), user, perms.isFounder),
      description,
      category: String(formData.get("category") || ""),
      amount,
      vendor: String(formData.get("vendor") || "") || null,
      projectCode: String(formData.get("projectCode") || "") || null,
      payeeName: String(formData.get("payeeName") || "") || null,
      payeeBankName: String(formData.get("payeeBankName") || "") || null,
      payeeAccountNo: String(formData.get("payeeAccountNo") || "") || null,
      payeeAccountName: String(formData.get("payeeAccountName") || "") || null,
      status: "Pending Department",
    },
  });
  await logWork(user, "Outflow Requested", {
    entityType: "outflow",
    entityId: row.id,
    details: `${description} · NGN ${amount}`,
  });
  revalidatePath("/outflow");
  redirect(`/outflow?created=${row.id}&ok=` + encodeURIComponent("Request submitted. Upload supporting documents if needed."));
}

export async function decideDept(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.canDeptApprove) redirect("/outflow?error=" + encodeURIComponent("Not allowed"));
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision"));
  const note = String(formData.get("note") || "");
  const now = new Date().toISOString();
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row || row.status !== "Pending Department") {
    redirect("/outflow?error=" + encodeURIComponent("This request is no longer available for department approval"));
  }

  // Only maker's HOD (same department) — Founder can also step in
  if (!perms.isFounder) {
    if (!perms.isHod) redirect("/outflow?error=" + encodeURIComponent("Only Head of Department can approve at this step"));
    if (!isSameDeptHod(row, user, perms.isHod)) {
      redirect("/outflow?error=" + encodeURIComponent("Only the maker's Head of Department can approve this request"));
    }
  }

  // Conditional update: only applies if the request is still Pending Department.
  await prisma.outflowRequest.updateMany({
    where: { id, status: "Pending Department" },
    data: {
      status: decision === "approve" ? "Pending Founder" : "Rejected",
      deptApprovedBy: user.fullName,
      deptNote: note,
      deptDate: now,
    },
  });
  revalidatePath("/outflow");
}

export async function decideFinal(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.canFinalApprove) redirect("/outflow?error=" + encodeURIComponent("Not allowed"));
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision"));
  const note = String(formData.get("note") || "");
  const now = new Date().toISOString();
  // Only a request that is waiting for the Founder can be decided here. Without this,
  // a Disbursed or Rejected request could be pushed back to Pending Finance and paid twice.
  const result = await prisma.outflowRequest.updateMany({
    where: { id, status: "Pending Founder" },
    data: {
      status: decision === "approve" ? "Pending Finance" : "Rejected",
      finalApprovedBy: user.fullName,
      finalNote: note,
      finalDate: now,
    },
  });
  if (result.count === 0) {
    redirect("/outflow?error=" + encodeURIComponent("This request is no longer waiting for Founder approval"));
  }
  revalidatePath("/outflow");
}

export async function releaseFunds(formData: FormData) {
  const { user, perms } = await requireUser();
  if (!perms.isHeadOfFinance) redirect("/outflow?error=" + encodeURIComponent("Only Head of Finance can release funds"));
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "release");
  const note = String(formData.get("note") || "");
  const now = new Date().toISOString();
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row || row.status !== "Pending Finance") {
    redirect("/outflow?error=" + encodeURIComponent("This outflow is no longer in the finance approval stage"));
  }

  if (decision === "reject") {
    await prisma.outflowRequest.updateMany({
      where: { id, status: "Pending Finance" },
      data: { status: "Rejected", financeReleasedBy: user.fullName, financeNote: note, financeDate: now },
    });
    revalidatePath("/outflow");
    return;
  }

  // Claim the request first with a conditional update, so a double-click or two
  // finance users releasing at the same moment can only create ONE expense.
  const claimed = await prisma.outflowRequest.updateMany({
    where: { id, status: "Pending Finance" },
    data: {
      status: "Disbursed",
      financeReleasedBy: user.fullName,
      financeNote: note,
      financeDate: now,
    },
  });
  if (claimed.count === 0) {
    redirect("/outflow?error=" + encodeURIComponent("This outflow was already processed"));
  }

  let txn;
  try {
    txn = await createTransaction(
      {
        type: "Expense",
        category: row.category || "Outflow",
        description: `${row.description} · Payee: ${row.payeeName || row.vendor || "—"} · ${row.payeeBankName || ""} ${row.payeeAccountNo || ""}`,
        amount: row.amount,
        projectCode: row.projectCode,
        createdBy: user.fullName,
      },
      user
    );
  } catch (e) {
    // Put it back in the finance queue so it can be retried.
    await prisma.outflowRequest.update({
      where: { id },
      data: { status: "Pending Finance", financeReleasedBy: null, financeNote: row.financeNote, financeDate: row.financeDate },
    });
    throw e;
  }

  await prisma.outflowRequest.update({
    where: { id },
    data: { linkedTxnId: txn.txnId },
  });
  revalidatePath("/outflow");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}


/** Maker or HOD can edit while still Pending Department */
export async function editOutflow(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row) redirect("/outflow?error=" + encodeURIComponent("Request not found"));
  const editableStatuses = ["Pending Department", "Pending Founder", "Pending Finance", "Recalled"];
  if (!editableStatuses.includes(row.status)) {
    redirect("/outflow?error=" + encodeURIComponent("This request can no longer be edited"));
  }
  const isMaker = isMakerOf(row, user);
  const isDeptHod = isSameDeptHod(row, user, perms.isHod);
  if (!perms.isFounder && !isMaker && !isDeptHod) {
    redirect("/outflow?error=" + encodeURIComponent("Only the maker or department HOD can edit this request"));
  }

  const amount = Number(String(formData.get("amount") || row.amount).replace(/,/g, ""));
  // Any edit after the HOD has approved (amount, payee, bank details...) voids the earlier
  // approvals: the request goes back to Pending Department and must be approved again.
  const wasApproved = row.status === "Pending Founder" || row.status === "Pending Finance";
  const nextStatus = row.status === "Recalled" || wasApproved ? "Pending Department" : row.status;
  const editNote =
    row.status === "Recalled"
      ? `Edited after recall by ${user.fullName}`
      : wasApproved
        ? `Edited by ${user.fullName} after approval: sent back for re-approval`
        : row.deptNote;
  await prisma.outflowRequest.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(wasApproved
        ? {
            deptApprovedBy: null,
            finalApprovedBy: null,
            finalNote: null,
            finalDate: null,
          }
        : {}),
      description: String(formData.get("description") || row.description),
      category: String(formData.get("category") || row.category || "") || null,
      amount: amount > 0 ? amount : row.amount,
      vendor: String(formData.get("vendor") || "") || null,
      projectCode: String(formData.get("projectCode") || "") || null,
      payeeName: String(formData.get("payeeName") || "") || null,
      payeeBankName: String(formData.get("payeeBankName") || "") || null,
      payeeAccountNo: String(formData.get("payeeAccountNo") || "") || null,
      payeeAccountName: String(formData.get("payeeAccountName") || "") || null,
      department: perms.isFounder
        ? String(formData.get("department") || row.department || "") || null
        : row.department,
      deptNote: editNote,
      deptDate: new Date().toISOString(),
    },
  });
  revalidatePath("/outflow");
  redirect(
    "/outflow?ok=" +
      encodeURIComponent(
        wasApproved ? "Request updated and sent back to the department HOD for re-approval" : "Request updated"
      )
  );
}




/** RECALL — send back to previous approval level (not voided) */
export async function recallOutflow(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const reason = String(formData.get("reason") || "").trim();
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row) redirect("/outflow?error=" + encodeURIComponent("Request not found"));

  // Map: current status → previous status
  const previous: Record<string, string> = {
    "Pending Finance": "Pending Founder",
    "Pending Founder": "Pending Department",
    "Pending Department": "Recalled", // back to maker to fix & resubmit
  };
  if (!previous[row.status]) {
    redirect("/outflow?error=" + encodeURIComponent("This request cannot be recalled from its current stage"));
  }

  const isMaker = isMakerOf(row, user);
  const isDeptHod = isSameDeptHod(row, user, perms.isHod);

  // Who may recall at each stage
  let allowed = false;
  if (row.status === "Pending Finance") {
    allowed = perms.isFounder || perms.isHeadOfFinance;
  } else if (row.status === "Pending Founder") {
    allowed = perms.isFounder || isDeptHod;
  } else if (row.status === "Pending Department") {
    allowed = perms.isFounder || isMaker || isDeptHod;
  }
  if (!allowed) {
    redirect("/outflow?error=" + encodeURIComponent("You are not allowed to recall this request at this stage"));
  }

  const nextStatus = previous[row.status];
  const note = reason
    ? `Recalled by ${user.fullName} → ${nextStatus}: ${reason}`
    : `Recalled by ${user.fullName} → ${nextStatus}`;

  await prisma.outflowRequest.update({
    where: { id },
    data: {
      status: nextStatus,
      // keep trail on financeNote / finalNote / deptNote depending on stage
      ...(row.status === "Pending Finance"
        ? { financeNote: note, financeDate: new Date().toISOString() }
        : row.status === "Pending Founder"
          ? { finalNote: note, finalDate: new Date().toISOString() }
          : { deptNote: note, deptDate: new Date().toISOString() }),
    },
  });
  revalidatePath("/outflow");
  redirect(
    "/outflow?ok=" +
      encodeURIComponent(`Recalled to previous level: ${nextStatus}`)
  );
}

/** CANCEL — void the requisition permanently */
export async function cancelOutflow(formData: FormData) {
  const { user, perms } = await requireUser();
  const id = String(formData.get("id") || "");
  const reason = String(formData.get("reason") || "").trim();
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row) redirect("/outflow?error=" + encodeURIComponent("Request not found"));

  const cancellable = ["Pending Department", "Pending Founder", "Pending Finance", "Recalled"];
  if (!cancellable.includes(row.status)) {
    redirect("/outflow?error=" + encodeURIComponent("This voucher can no longer be cancelled"));
  }

  const isMaker = isMakerOf(row, user);
  const isDeptHod = isSameDeptHod(row, user, perms.isHod);
  if (!perms.isFounder && !perms.isHeadOfFinance && !isMaker && !isDeptHod) {
    redirect("/outflow?error=" + encodeURIComponent("Not allowed to cancel this voucher"));
  }

  await prisma.outflowRequest.update({
    where: { id },
    data: {
      status: "Cancelled",
      financeNote: reason
        ? `CANCELLED (void) by ${user.fullName}: ${reason}`
        : `CANCELLED (void) by ${user.fullName}`,
      financeDate: new Date().toISOString(),
    },
  });
  revalidatePath("/outflow");
  redirect("/outflow?ok=" + encodeURIComponent("Requisition cancelled (voided)"));
}

/** Maker resubmits after Recall → Pending Department */
export async function resubmitOutflow(formData: FormData) {
  const { user } = await requireUser();
  const id = String(formData.get("id") || "");
  const row = await prisma.outflowRequest.findUnique({ where: { id } });
  if (!row) redirect("/outflow?error=" + encodeURIComponent("Request not found"));
  if (row.status !== "Recalled") redirect("/outflow?error=" + encodeURIComponent("Only recalled requests can be resubmitted"));
  const isMaker = isMakerOf(row, user);
  if (!isMaker) redirect("/outflow?error=" + encodeURIComponent("Only the maker can resubmit"));

  await prisma.outflowRequest.update({
    where: { id },
    data: {
      status: "Pending Department",
      deptNote: `Resubmitted by ${user.fullName}`,
      deptDate: new Date().toISOString(),
    },
  });
  revalidatePath("/outflow");
  redirect("/outflow?ok=" + encodeURIComponent("Resubmitted to department HOD"));
}
