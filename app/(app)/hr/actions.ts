"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { revalidatePath, revalidateTag } from "next/cache";
import { parseAmount } from "@/lib/validation";
import { redirect } from "next/navigation";

const PROFILE_FIELDS = [
  "employeeId", "phone", "email", "address", "jobTitle", "dateJoined",
  "bankName", "bankAccount", "notes",
  "dateOfBirth", "gender", "maritalStatus", "nationality", "stateOfOrigin", "nin",
  "nokName", "nokRelationship", "nokPhone", "nokEmail", "nokAddress",
  "spouseName", "spousePhone", "spouseEmail", "spouseOccupation",
  "guarantorName", "guarantorPhone", "guarantorEmail", "guarantorAddress",
  "guarantorOccupation", "guarantorRelationship",
  "healthStatus", "healthHistory", "bloodGroup", "allergies", "disabilities",
  "workExperience", "skills", "educationHistory", "certifications",
] as const;

export async function saveProfile(formData: FormData) {
  const { perms } = await requireUser();
  const userId = String(formData.get("userId") || "");

  if (!perms.canManageHr) {
    if (userId) redirect(`/hr/${userId}?error=${encodeURIComponent("Not allowed")}`);
    redirect("/dashboard?error=" + encodeURIComponent("Not allowed"));
  }

  if (!userId) {
    redirect("/hr?error=" + encodeURIComponent("Missing employee selection"));
  }

  const parsedSalary = parseAmount(formData.get("salaryAmount"));
  if (!parsedSalary.ok) {
    redirect(`/hr/${userId}?error=${encodeURIComponent("Salary: " + parsedSalary.error)}`);
  }
  const data: Record<string, any> = {
    salaryAmount: parsedSalary.value,
  };
  for (const key of PROFILE_FIELDS) {
    const v = formData.get(key);
    if (v !== null) data[key] = String(v) || null;
  }

  await prisma.staffProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  revalidateTag("hr");
  revalidateTag("users");
  revalidatePath("/hr");
  revalidatePath(`/hr/${userId}`);

  redirect(`/hr/${userId}?ok=${encodeURIComponent("Profile saved successfully")}`);
}

// Payroll is prepared only through preparePayroll in app/(app)/payroll/actions.js, which
// creates one batch that goes through Founder approval and Finance disbursement.
