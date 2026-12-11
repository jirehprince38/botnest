import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 10) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 10 chars) in .env");
  await prisma.hostingSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { email, name: "Administrator", passwordHash: await bcrypt.hash(password, 12), role: "ADMIN", maxBots: 100, maxMemoryMb: 65536 },
  });
  console.log(`Admin ready: ${email}`);
}
main().finally(() => prisma.$disconnect());
