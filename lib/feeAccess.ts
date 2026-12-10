/**
 * Project fees, payments and balances are Finance and Founder only (perms.canSeeFees).
 * Every project document type except the status update prints money, so only those
 * people may generate them. Pages, buttons and API routes all read this one rule.
 */
export const FEE_FREE_DOCUMENT_TYPES: ReadonlySet<string> = new Set(["status"]);

export function canGenerateProjectDocument(canSeeFees: boolean, type: string): boolean {
  return canSeeFees || FEE_FREE_DOCUMENT_TYPES.has(type);
}

export const FEE_DOCUMENT_DENIED = "This document shows project fees, which only Finance and the Founder can see.";
