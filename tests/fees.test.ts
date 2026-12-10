import { describe, expect, it } from "vitest";
import { getPerms } from "@/lib/rbac";
import { canGenerateProjectDocument } from "@/lib/feeAccess";

const person = (role: string, department: string) =>
  getPerms({ id: "u", username: "u", fullName: "T", role, department });

const FEE_DOCS = ["invoice", "proposal", "summary", "changeorder", "handover", "agreement"];

describe("project fees are Finance and Founder only", () => {
  it("only Finance and the Founder can see fees", () => {
    expect(person("Founder", "Executive").canSeeFees).toBe(true);
    expect(person("Staff", "Finance").canSeeFees).toBe(true);
    expect(person("Department Head", "Finance").canSeeFees).toBe(true);
    for (const dept of ["Design", "Sales", "Procurement", "HR", "IT", "Operations"]) {
      expect(person("Department Head", dept).canSeeFees, `HOD ${dept}`).toBe(false);
      expect(person("Staff", dept).canSeeFees, `Staff ${dept}`).toBe(false);
    }
  });

  it("refuses documents that print fees to everyone else", () => {
    for (const type of FEE_DOCS) {
      expect(canGenerateProjectDocument(false, type), type).toBe(false);
      expect(canGenerateProjectDocument(true, type), type).toBe(true);
    }
  });

  it("still lets anyone produce a status update, which has no money in it", () => {
    expect(canGenerateProjectDocument(false, "status")).toBe(true);
  });

  it("treats an unknown document type as fee-bearing", () => {
    expect(canGenerateProjectDocument(false, "something-new")).toBe(false);
  });
});
