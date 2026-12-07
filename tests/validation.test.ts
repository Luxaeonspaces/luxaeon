import { describe, expect, it } from "vitest";
import { parseAmount, parseIntInRange, parsePositiveAmount } from "@/lib/validation";

const value = (r: { ok: boolean; value?: number }) => (r.ok ? r.value : "invalid");

describe("parseAmount", () => {
  it("accepts plain, comma-separated, naira-prefixed and decimal amounts", () => {
    expect(value(parseAmount("150000"))).toBe(150000);
    expect(value(parseAmount("150,000"))).toBe(150000);
    expect(value(parseAmount("₦1,250,000.50"))).toBe(1250000.5);
    expect(value(parseAmount(" 2 500 "))).toBe(2500);
  });

  it("rejects text that is not a number (the old code saved these as NaN)", () => {
    expect(parseAmount("abc").ok).toBe(false);
    expect(parseAmount("12abc").ok).toBe(false);
    expect(parseAmount("Infinity").ok).toBe(false);
    expect(parseAmount("1e9").ok).toBe(false);
  });

  it("rejects negatives, more than 2 decimals and absurd amounts", () => {
    expect(parseAmount("-500").ok).toBe(false);
    expect(parseAmount("10.123").ok).toBe(false);
    expect(parseAmount("9999999999999").ok).toBe(false);
  });

  it("uses the fallback for an empty field", () => {
    expect(value(parseAmount("", 42))).toBe(42);
    expect(value(parseAmount(null, 7))).toBe(7);
    expect(value(parseAmount(undefined))).toBe(0);
  });
});

describe("parsePositiveAmount", () => {
  it("rejects zero", () => {
    expect(parsePositiveAmount("0").ok).toBe(false);
    expect(parsePositiveAmount("").ok).toBe(false);
  });

  it("keeps an existing amount when the field is left blank", () => {
    expect(value(parsePositiveAmount("", 5000))).toBe(5000);
  });
});

describe("parseIntInRange", () => {
  it("accepts whole numbers in range", () => {
    expect(value(parseIntInRange("3", 0, 5, 0))).toBe(3);
  });

  it("rejects out-of-range, fractional and non-numeric input", () => {
    expect(parseIntInRange("6", 0, 5, 0).ok).toBe(false);
    expect(parseIntInRange("2.5", 0, 5, 0).ok).toBe(false);
    expect(parseIntInRange("five", 0, 5, 0).ok).toBe(false);
  });

  it("uses the fallback for an empty field", () => {
    expect(value(parseIntInRange("", 0, 5, 0))).toBe(0);
  });
});
