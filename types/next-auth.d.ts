import "next-auth";

declare module "next-auth" {
  /** What authorize() in lib/auth.ts returns after a successful sign-in. */
  interface User {
    id: string;
    username: string;
    fullName: string;
    role: string;
    department?: string | null;
    /** Fingerprint of the password hash; see passwordFingerprint() in lib/auth.ts. */
    pwv?: string;
  }

  interface Session {
    /** Missing when the session has been revoked (account disabled, deleted or password changed). */
    user?: {
      id: string;
      name?: string | null;
      email?: string | null;
      username: string;
      fullName: string;
      role: string;
      department?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    username?: string;
    fullName?: string;
    role?: string;
    department?: string | null;
    active?: boolean;
    /** Fingerprint of the password hash at sign-in; a mismatch revokes the session. */
    pwv?: string;
    /** Last time (ms) the account was re-checked against the database. */
    checkedAt?: number;
    /** Set once the account is disabled, deleted or its password changes. */
    revoked?: boolean;
  }
}
