"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { parseAmount, parseIntInRange } from "@/lib/validation";
import { redirect } from "next/navigation";

/** Reads 0–5 rating fields (blank = 0, not rated). Anything else is rejected. */
function readScores(formData, names) {
  const results = names.map((name) => parseIntInRange(formData.get(name), 0, 5, 0));
  if (results.some((r) => !r.ok)) {
    redirect(`/appraisals?error=${encodeURIComponent("Ratings must be whole numbers from 1 to 5")}`);
  }
  return results.map((r) => r.value);
}

function avg(nums) {
  const v = nums.filter((n) => n > 0);
  if (!v.length) return 0;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

/** Employee: create self-appraisal + KPIs (quarterly) */
export async function submitSelfAppraisal(formData) {
  const { user } = await requireUser();
  const thisYear = new Date().getFullYear();
  const yearResult = parseIntInRange(formData.get("year"), thisYear - 5, thisYear + 1, thisYear);
  const quarter = String(formData.get("quarter") || "Q1");
  if (!["Q1", "Q2", "Q3", "Q4"].includes(quarter) || !yearResult.ok) {
    redirect(`/appraisals?error=${encodeURIComponent("Choose a valid quarter and year")}`);
  }
  const year = yearResult.value;
  const period = `${year}-${quarter}`;

  const selfScores = readScores(formData, [
    "selfQuality",
    "selfTeamwork",
    "selfReliability",
    "selfInitiative",
    "selfCommunication",
  ]);

  // Pull latest sales target for this user + period if Sales
  let selfSalesTarget = null;
  let selfSalesAchieved = null;
  const target = await prisma.salesTarget.findFirst({
    where: { userId: user.id, period: { contains: quarter } },
    orderBy: { createdAt: "desc" },
  });
  // also try exact period match
  const target2 =
    (await prisma.salesTarget.findFirst({
      where: { userId: user.id, period },
      orderBy: { createdAt: "desc" },
    })) || target;
  if (target2) {
    selfSalesTarget = target2.targetAmount;
    selfSalesAchieved = target2.achievedAmount;
  }
  // allow override from form
  if (formData.get("selfSalesTarget")) {
    const r = parseAmount(formData.get("selfSalesTarget"));
    if (r.ok) selfSalesTarget = r.value;
  }
  if (formData.get("selfSalesAchieved")) {
    const r = parseAmount(formData.get("selfSalesAchieved"));
    if (r.ok) selfSalesAchieved = r.value;
  }

  await prisma.appraisal.create({
    data: {
      userId: user.id,
      employeeName: user.fullName || "",
      department: user.department || null,
      period,
      quarter,
      year,
      selfQuality: selfScores[0],
      selfTeamwork: selfScores[1],
      selfReliability: selfScores[2],
      selfInitiative: selfScores[3],
      selfCommunication: selfScores[4],
      selfOverall: avg(selfScores),
      selfKpis: String(formData.get("selfKpis") || "") || null,
      selfStrengths: String(formData.get("selfStrengths") || "") || null,
      selfImprovements: String(formData.get("selfImprovements") || "") || null,
      selfGoals: String(formData.get("selfGoals") || "") || null,
      selfSalesTarget,
      selfSalesAchieved,
      selfSubmittedAt: new Date().toISOString(),
      status: "Self Submitted",
    },
  });
  revalidatePath("/appraisals");
  revalidatePath("/dashboard");
  redirect(`/appraisals?ok=${encodeURIComponent(`Self-appraisal submitted for ${period}`)}`);
}

/** HR: score + approve → Founder */
export async function hrApproveAppraisal(formData) {
  const { user, perms } = await requireUser();
  if (!perms.canManageAppraisals) {
    redirect(`/appraisals?error=${encodeURIComponent("Not allowed")}`);
  }
  const id = String(formData.get("id"));
  const existing = await prisma.appraisal.findUnique({ where: { id } });
  if (!existing || existing.status !== "HOD Approved") {
    redirect(`/appraisals?error=${encodeURIComponent("Awaiting HOD approval first")}`);
  }
  const scores = readScores(formData, [
    "qualityScore",
    "teamworkScore",
    "reliabilityScore",
    "initiativeScore",
    "communicationScore",
  ]);
  await prisma.appraisal.update({
    where: { id },
    data: {
      qualityScore: scores[0],
      teamworkScore: scores[1],
      reliabilityScore: scores[2],
      initiativeScore: scores[3],
      communicationScore: scores[4],
      overallScore: avg(scores),
      strengths: String(formData.get("strengths") || "") || null,
      improvements: String(formData.get("improvements") || "") || null,
      goals: String(formData.get("goals") || "") || null,
      hrNote: String(formData.get("hrNote") || "") || null,
      hrReviewer: user.fullName,
      hrApprovedAt: new Date().toISOString(),
      status: "HR Approved",
    },
  });
  revalidatePath("/appraisals");
  redirect(`/appraisals?ok=${encodeURIComponent(`${existing.employeeName}'s appraisal approved → sent to Founder`)}`);
}

/** Founder final approval */
export async function founderApproveAppraisal(formData) {
  const { user, perms } = await requireUser();
  if (!perms.isFounder) {
    redirect(`/appraisals?error=${encodeURIComponent("Founder only")}`);
  }
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "approve");
  const row = await prisma.appraisal.update({
    where: { id },
    data: {
      founderNote: String(formData.get("founderNote") || "") || null,
      founderApprover: user.fullName,
      founderApprovedAt: new Date().toISOString(),
      status: decision === "reject" ? "Rejected" : "Founder Approved",
    },
  });
  revalidatePath("/appraisals");
  redirect(
    `/appraisals?ok=${encodeURIComponent(
      decision === "reject" ? `${row.employeeName}'s appraisal rejected` : `${row.employeeName}'s appraisal approved`
    )}`
  );
}

/** Head of Department approves before HR */
export async function hodApproveAppraisal(formData) {
  const { user, perms } = await requireUser();
  if (!perms.canHodApproveAppraisal) {
    redirect(`/appraisals?error=${encodeURIComponent("HOD only")}`);
  }
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision") || "approve");
  const note = String(formData.get("note") || "");
  const row = await prisma.appraisal.findUnique({ where: { id } });
  if (!row || row.status !== "Self Submitted") {
    redirect(`/appraisals?error=${encodeURIComponent("This appraisal is no longer pending HOD review")}`);
  }
  // HOD should be same department (Founder bypass)
  if (!perms.isFounder && row.department && user.department && row.department !== user.department) {
    redirect(`/appraisals?error=${encodeURIComponent("Only HOD of employee department can approve")}`);
  }
  await prisma.appraisal.update({
    where: { id },
    data: {
      hodReviewer: user.fullName,
      hodNote: note || null,
      hodApprovedAt: new Date().toISOString(),
      status: decision === "reject" ? "Rejected" : "HOD Approved",
    },
  });
  revalidatePath("/appraisals");
  redirect(
    `/appraisals?ok=${encodeURIComponent(
      decision === "reject" ? `${row.employeeName}'s appraisal rejected` : `${row.employeeName}'s appraisal approved → sent to HR`
    )}`
  );
}