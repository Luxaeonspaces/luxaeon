import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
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
