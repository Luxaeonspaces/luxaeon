"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { createTransaction } from "@/lib/txn";
import { revalidatePath } from "next/cache";
import { parseAmount, parseIntInRange } from "@/lib/validation";
import { redirect } from "next/navigation";

export async function setTarget(formData) {
  const { user, perms } = await requireUser();
  if (!perms.canSetSalesTargets && !perms.isFounder) throw new Error("Not allowed");
  if (!perms.canManageSalesTargets) throw new Error("Sales only");

  const userId = String(formData.get("userId"));
  const employee = await prisma.user.findUnique({ where: { id: userId } });
  if (!employee) return;

  const target = parseAmount(formData.get("targetAmount"));
  const achieved = parseAmount(formData.get("achievedAmount"));
  const leadsTarget = parseIntInRange(formData.get("leadsTarget"), 0, 100000, 0);
  const leadsAchieved = parseIntInRange(formData.get("leadsAchieved"), 0, 100000, 0);
  const invalid = [target, achieved, leadsTarget, leadsAchieved].find((r) => !r.ok);
  if (invalid) {
    redirect("/sales-targets?error=" + encodeURIComponent(invalid.error));
  }

  await prisma.salesTarget.create({
    data: {
      userId,
      employeeName: employee.fullName,
      period: String(formData.get("period") || ""),
      targetAmount: target.value,
      achievedAmount: achieved.value,
      leadsTarget: leadsTarget.value,
      leadsAchieved: leadsAchieved.value,
      notes: String(formData.get("notes") || "") || null,
      setBy: user.fullName,
    },
  });
  revalidatePath("/sales-targets");
  revalidatePath("/dashboard");
  redirect("/sales-targets?ok=" + encodeURIComponent("Target saved"));
}

export async function updateAchievement(formData) {
  const { user, perms } = await requireUser();
  if (!perms.canManageSalesTargets) throw new Error("Not allowed");
  const id = String(formData.get("id"));
  const existing = await prisma.salesTarget.findUnique({ where: { id } });
  if (!existing) return;

  if (existing.userId !== user.id && !perms.isFounder && !perms.isHeadOfSales) {
    throw new Error("Not allowed to update this target");
  }

  const achievedResult = parseAmount(formData.get("achievedAmount"), existing.achievedAmount);
  const leadsResult = parseIntInRange(formData.get("leadsAchieved"), 0, 100000, existing.leadsAchieved);
  if (!achievedResult.ok || !leadsResult.ok) {
    const error = !achievedResult.ok ? achievedResult.error : leadsResult.error;
    redirect("/sales-targets?error=" + encodeURIComponent(error));
  }
  const newAchieved = achievedResult.value;
  const newLeads = leadsResult.value;
  const prev = existing.achievedAmount || 0;
  const delta = newAchieved - prev;
  const postFinance = formData.get("postFinance") === "on" || formData.get("postFinance") === "true";

  await prisma.salesTarget.update({
    where: { id },
    data: {
      achievedAmount: newAchieved,
      leadsAchieved: newLeads,
    },
  });

  // Only post income if explicitly requested — project payments already post once via project create/update
  if (delta > 0 && postFinance) {
    await createTransaction({
      type: "Income",
      category: "Sales Target Achievement",
      description: `Sales closed by ${existing.employeeName} · ${existing.period}`,
      amount: delta,
      salesPersonId: existing.userId,
      salesPersonName: existing.employeeName,
      createdBy: user.fullName,
    });
  }

  revalidatePath("/sales-targets");
  revalidatePath("/dashboard");
  revalidatePath("/finance");
}