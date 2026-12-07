/**
 * Founder account details used ONLY by prisma/seed.ts to create the first login.
 * There is no default password: the seed reads it from the FOUNDER_INITIAL_PASSWORD
 * environment variable. Login always checks the stored password hash.
 */
export const DEMO_FOUNDER = {
  username: "founder",
  fullName: "Oluwabukunmi OMISORE",
  role: "Founder",
  department: "Executive",
} as const;
