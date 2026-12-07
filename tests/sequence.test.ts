import { describe, expect, it } from "vitest";
import { createWithNextCode } from "@/lib/sequence";

const uniqueError = () => Object.assign(new Error("Unique constraint failed"), { code: "P2002" });

/** A fake table with a unique code column. */
function fakeTable(initial: string[]) {
  const codes = new Set(initial);
  return {
    codes,
    existingCodes: async (prefix: string) => [...codes].filter((c) => c.startsWith(prefix)),
    create: async (code: string) => {
      if (codes.has(code)) throw uniqueError();
      codes.add(code);
      return { code };
    },
  };
}

describe("createWithNextCode", () => {
  it("continues from the highest number, not the row count", async () => {
    // LX-2026-003 was deleted: count + 1 would have produced 003 again... or collided with 004.
    const t = fakeTable(["LX-2026-001", "LX-2026-002", "LX-2026-004"]);
    const row = await createWithNextCode({ prefix: "LX-2026-", pad: 3, ...t });
    expect(row.code).toBe("LX-2026-005");
  });

  it("starts at 1 for a new year and ignores other years", async () => {
    const t = fakeTable(["LX-2025-090"]);
    const row = await createWithNextCode({ prefix: "LX-2026-", pad: 3, ...t });
    expect(row.code).toBe("LX-2026-001");
  });

  it("keeps counting past the padding width", async () => {
    const t = fakeTable(["LX-2026-999"]);
    const row = await createWithNextCode({ prefix: "LX-2026-", pad: 3, ...t });
    expect(row.code).toBe("LX-2026-1000");
  });

  it("retries with the next number when another request takes it first", async () => {
    const t = fakeTable(["LX-2026-001"]);
    let first = true;
    const row = await createWithNextCode({
      prefix: "LX-2026-",
      pad: 3,
      existingCodes: t.existingCodes,
      create: async (code) => {
        if (first) {
          first = false;
          t.codes.add(code); // a simultaneous request saves this number a moment earlier
        }
        return t.create(code);
      },
    });
    expect(row.code).toBe("LX-2026-003");
  });

  it("rethrows errors that are not unique-constraint conflicts", async () => {
    await expect(
      createWithNextCode({
        prefix: "LX-",
        pad: 3,
        existingCodes: async () => [],
        create: async () => {
          throw Object.assign(new Error("database unreachable"), { code: "P1001" });
        },
      })
    ).rejects.toThrow("database unreachable");
  });
});
