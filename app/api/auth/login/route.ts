import bcrypt from "bcryptjs";
import { body, clientIp, HttpError, route } from "@/lib/api";
import { loginSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { createSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

// Compared against when the account does not exist, so response time doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("botnest-dummy-password", 12);

export const POST = route(async (req) => {
  const ip = clientIp(req);
  const data = await body(req, loginSchema);
  await rateLimit(`login-ip:${ip}`, 20, 600);
  await rateLimit(`login-email:${data.email}`, 10, 600);

  const user = await prisma.user.findUnique({ where: { email: data.email } });
  const valid = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    await audit({ userId: user?.id, action: "auth.login_failed", ip });
    throw new HttpError(401, "Invalid email or password");
  }
  if (user.status !== "ACTIVE") throw new HttpError(403, "This account has been suspended");
  const s = await getSettings();
  if (s.maintenanceMode && user.role !== "ADMIN") throw new HttpError(503, "The platform is in maintenance mode");

  await createSession(user.id, ip, req.headers.get("user-agent"));
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ userId: user.id, action: "auth.login", ip });
  return { ok: true, role: user.role };
});
