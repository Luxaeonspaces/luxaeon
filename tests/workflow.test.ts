import { describe, expect, it } from "vitest";
import { isMakerOf, isPastFirstApproval, isSameDeptHod, requestDepartment } from "@/lib/workflow";

const ada = { id: "u-ada", fullName: "Ada Obi", department: "Design" };

describe("isMakerOf", () => {
  it("matches the requester by user id", () => {
    expect(isMakerOf({ requestedById: "u-ada", requestedBy: "Ada Obi" }, ada)).toBe(true);
  });

  it("does not match someone who only shares the name", () => {
    const namesake = { id: "u-other", fullName: "Ada Obi" };
    expect(isMakerOf({ requestedById: "u-ada", requestedBy: "Ada Obi" }, namesake)).toBe(false);
  });

  it("falls back to the name for old rows saved without an id", () => {
    expect(isMakerOf({ requestedById: null, requestedBy: "Ada Obi" }, ada)).toBe(true);
  });
});

describe("isSameDeptHod", () => {
  it("allows a HOD of the same department", () => {
    expect(isSameDeptHod({ department: "Design" }, ada, true)).toBe(true);
  });

  it("refuses a HOD of another department", () => {
    expect(isSameDeptHod({ department: "Finance" }, ada, true)).toBe(false);
  });

  it("refuses when either department is blank (Founder only)", () => {
    expect(isSameDeptHod({ department: null }, ada, true)).toBe(false);
    expect(isSameDeptHod({ department: "Design" }, { ...ada, department: null }, true)).toBe(false);
  });

  it("refuses non-HODs", () => {
    expect(isSameDeptHod({ department: "Design" }, ada, false)).toBe(false);
  });
});

describe("requestDepartment", () => {
  it("locks staff to their own department, whatever the form says", () => {
    expect(requestDepartment("Finance", ada, false)).toBe("Design");
  });

  it("lets the Founder choose", () => {
    expect(requestDepartment("Finance", ada, true)).toBe("Finance");
  });

  it("lets a user with no department choose", () => {
    expect(requestDepartment("Operations", { ...ada, department: null }, false)).toBe("Operations");
  });
});

describe("isPastFirstApproval", () => {
  it("is true once the first approver has signed off", () => {
    expect(isPastFirstApproval("Pending Founder")).toBe(true);
    expect(isPastFirstApproval("Pending Finance")).toBe(true);
  });

  it("is false before approval or after the request is finished", () => {
    for (const s of ["Pending Department", "Pending Procurement HOD", "Recalled", "Disbursed", "Rejected"]) {
      expect(isPastFirstApproval(s)).toBe(false);
    }
  });
});
