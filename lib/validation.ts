import { z } from "zod";

/**
 * Form input parsing for server actions.
 *
 * `Number("abc")` is NaN, and `NaN <= 0` is false, so the old
 * `Number(String(v).replace(/,/g, ""))` pattern let garbage through as NaN amounts.
 * These helpers reject anything that is not a real, finite, sensible number.
 */

/** Largest amount accepted anywhere (₦1 trillion), to catch typos such as an extra few zeros pasted twice. */
const MAX_AMOUNT = 1_000_000_000_000;

const amountSchema = z.preprocess(
  (v) => String(v ?? "").replace(/[,\s₦]/g, ""),
  z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 150000 or 150,000.50")
    .transform(Number)
    .pipe(z.number().finite().nonnegative().max(MAX_AMOUNT, "Amount is too large"))
);

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Parse a money amount ("150,000", "₦150000.50"). An empty field gives `fallback`
 * (default 0), so callers can keep "leave blank to keep the current value" behaviour.
 */
export function parseAmount(raw: unknown, fallback = 0): Parsed<number> {
  if (raw == null || String(raw).trim() === "") return { ok: true, value: fallback };
  const result = amountSchema.safeParse(raw);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: result.error.issues[0]?.message || "Invalid amount" };
}

/** Same as parseAmount, but zero is not allowed (requests and payments must be for something). */
export function parsePositiveAmount(raw: unknown, fallback?: number): Parsed<number> {
  const result = parseAmount(raw, fallback ?? 0);
  if (!result.ok) return result;
  if (result.value <= 0) return { ok: false, error: "Amount must be greater than zero" };
  return result;
}

/** Parse a whole number within [min, max]; an empty field gives `fallback`. */
export function parseIntInRange(raw: unknown, min: number, max: number, fallback: number): Parsed<number> {
  if (raw == null || String(raw).trim() === "") return { ok: true, value: fallback };
  const result = z.coerce.number().int().min(min).max(max).safeParse(String(raw).replace(/,/g, ""));
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: `Enter a whole number from ${min} to ${max}` };
}
