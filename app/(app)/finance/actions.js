"use server";

import { requireUser } from "@/lib/session";
import { createTransaction } from "@/lib/txn";
import { parsePositiveAmount } from "@/lib/validation";
import { revalidatePath } from "next/cache";

export async function addTransaction(formData) {
  const { user, perms } = await requireUser();
  if (!perms.canSeeFinance) throw new Error("Not allowed");
  const parsedAmount = parsePositiveAmount(formData.get("amount"));
  if (!parsedAmount.ok) return;
  const amount = parsedAmount.value;
  await createTransaction(
    {
      type: String(formData.get("type") || "Expense"),
      category: String(formData.get("category") || "") || null,
      description: String(formData.get("description") || "") || null,
      amount,
      projectCode: String(formData.get("projectCode") || "") || null,
      clientName: String(formData.get("clientName") || "") || null,
      createdBy: user.fullName,
    },
    user
  );
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}