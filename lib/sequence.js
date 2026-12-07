/**
 * Creates a row whose human-readable code is the next number in a sequence,
 * e.g. LX-TXN-2026-00042 or LX-2026-007.
 *
 * The next number is the highest existing number for the prefix plus one, not
 * "count of rows + 1", which repeated numbers after a deletion and collided when two
 * requests ran at the same moment. If two requests still pick the same number, the
 * database's unique constraint rejects one of them and it retries with the next number.
 *
 * @param {object} opts
 * @param {string} opts.prefix                  e.g. "LX-TXN-2026-"
 * @param {number} opts.pad                     digits, e.g. 5 -> 00042
 * @param {(prefix: string) => Promise<string[]>} opts.existingCodes  codes that start with the prefix
 * @param {(code: string) => Promise<any>} opts.create               creates the row with that code
 */
export async function createWithNextCode({ prefix, pad, existingCodes, create }) {
  const MAX_ATTEMPTS = 5;
  let lastError;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const codes = await existingCodes(prefix);
    const highest = codes.reduce((max, code) => {
      const n = Number.parseInt(String(code).slice(prefix.length), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const code = `${prefix}${String(highest + 1).padStart(pad, "0")}`;

    try {
      return await create(code);
    } catch (error) {
      // P2002 = unique constraint violation: someone else took this number. Try the next one.
      if (error?.code === "P2002") {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}
