import { createHash } from "crypto";

/**
 * Passwords that are public (they were published in the README, setup scripts and git
 * history) and must never work again, for any account. Stored as SHA-256 hashes so the
 * passwords themselves do not appear in the code.
 */
const RETIRED_PASSWORD_HASHES = new Set([
  // The original default founder password.
  "3291437c3fc9ce481325a2e214360adb8a957d398989b95adde7f877ec18a7a8",
]);

export function isRetiredPassword(password: string) {
  return RETIRED_PASSWORD_HASHES.has(createHash("sha256").update(password).digest("hex"));
}

export const RETIRED_PASSWORD_MESSAGE =
  "That password was a public default and has been disabled. Choose a different one.";
