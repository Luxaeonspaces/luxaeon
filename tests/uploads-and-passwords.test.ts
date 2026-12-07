import { describe, expect, it } from "vitest";
import { isRetiredPassword } from "@/lib/passwordPolicy";
import { resolveUploadTarget } from "@/lib/uploadTarget";

describe("isRetiredPassword", () => {
  it("refuses the old public default password", () => {
    expect(isRetiredPassword("Luxaeonspaces2026")).toBe(true);
  });

  it("allows other passwords, including near-misses", () => {
    expect(isRetiredPassword("luxaeonspaces2026")).toBe(false);
    expect(isRetiredPassword("Luxaeonspaces2027")).toBe(false);
    expect(isRetiredPassword("a-real-strong-password")).toBe(false);
  });
});

describe("resolveUploadTarget", () => {
  it("files each kind in its own folder with a recognisable prefix", () => {
    const cases = [
      [{ kind: "procurement", procurementId: "p1" }, "procurement_docs", "PROC_p1_"],
      [{ kind: "outflow", outflowId: "o1" }, "outflow_docs", "OUT_o1_"],
      [{ kind: "finance", transactionId: "t1" }, "finance_docs", "FIN_t1_"],
      [{ kind: "employee", userId: "u1" }, "hr_docs", "HR_u1_"],
      [{ kind: "leave", userId: "u1" }, "leave_docs", "LEAVE_u1_"],
      [{ kind: "client", projectCode: "LX-2026-001" }, "client_docs", "LX-2026-001_"],
      [{ kind: "project", projectCode: "LX-2026-001" }, "uploads", "LX-2026-001_"],
    ] as const;
    for (const [input, subdir, prefix] of cases) {
      const target = resolveUploadTarget({ ...input, fileName: "Receipt May.pdf" });
      expect(target.subdir).toBe(subdir);
      expect(target.filename.startsWith(prefix)).toBe(true);
    }
  });

  it("cleans unsafe characters out of the file name", () => {
    const { filename } = resolveUploadTarget({ kind: "project", projectCode: "X", fileName: "../../etc/pass wd?.pdf" });
    expect(filename).not.toMatch(/[/\\? ]/);
    expect(filename.endsWith(".pdf")).toBe(true);
  });
});
