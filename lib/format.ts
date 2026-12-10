const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

const nairaCompact = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  currencyDisplay: "narrowSymbol",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** ₦1,250,000 */
export function formatNaira(value: number | null | undefined): string {
  return naira.format(Number(value) || 0);
}

/** ₦1.3M: for figures where the exact kobo do not matter at a glance */
export function formatNairaCompact(value: number | null | undefined): string {
  return nairaCompact.format(Number(value) || 0);
}

export function formatCount(value: number | null | undefined): string {
  return new Intl.NumberFormat("en-NG").format(Number(value) || 0);
}

/** "12 Mar" in Lagos time */
export function formatShortDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).format(d);
}

/** "Good morning" by the hour in Lagos */
export function greetingForNow(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(now),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
