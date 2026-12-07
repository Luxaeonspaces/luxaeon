import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_FOUNDER } from "../lib/demoAuth";
import { isRetiredPassword } from "../lib/passwordPolicy";

const prisma = new PrismaClient();

/**
 * Creates the founder account if it does not exist yet.
 *
 * The password comes from FOUNDER_INITIAL_PASSWORD; there is no built-in default.
 * An existing founder's password is never touched, unless RESET_FOUNDER_PASSWORD=1
 * is also set (use that to recover a lost founder password):
 *
 *   FOUNDER_INITIAL_PASSWORD="choose-a-strong-one" npm run db:seed
 *   RESET_FOUNDER_PASSWORD=1 FOUNDER_INITIAL_PASSWORD="new-one" npm run db:seed
 */
async function main() {
  const existing = await prisma.user.findUnique({ where: { username: DEMO_FOUNDER.username } });
  const resetPassword = process.env.RESET_FOUNDER_PASSWORD === "1";
  const needsPassword = !existing || resetPassword;

  if (!needsPassword) {
    console.log(`Founder @${DEMO_FOUNDER.username} already exists: left unchanged.`);
    return;
  }

  const password = process.env.FOUNDER_INITIAL_PASSWORD || "";
  if (password.length < 8) {
    throw new Error(
      "Set FOUNDER_INITIAL_PASSWORD (at least 8 characters) to create or reset the founder account."
    );
  }
  if (isRetiredPassword(password)) {
    throw new Error("That password is a disabled public default. Choose a different FOUNDER_INITIAL_PASSWORD.");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { username: DEMO_FOUNDER.username },
    update: { passwordHash, active: true },
    create: {
      username: DEMO_FOUNDER.username,
      fullName: DEMO_FOUNDER.fullName,
      passwordHash,
      role: DEMO_FOUNDER.role,
      department: DEMO_FOUNDER.department,
      active: true,
    },
  });

  console.log(
    existing
      ? `Founder @${DEMO_FOUNDER.username}: password reset from FOUNDER_INITIAL_PASSWORD.`
      : `Founder @${DEMO_FOUNDER.username} created with the password from FOUNDER_INITIAL_PASSWORD.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
