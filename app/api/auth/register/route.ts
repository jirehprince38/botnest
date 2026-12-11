import bcrypt from "bcryptjs";
import { body, clientIp, HttpError, route } from "@/lib/api";
import { registerSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { createSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = route(async (req) => {
  const ip = clientIp(req);
  await rateLimit(`register:${ip}`, 10, 3600);
  const s = await getSettings();
  if (s.maintenanceMode) throw new HttpError(503, "The platform is in maintenance mode");
  if (!s.registrationsEnabled) throw new HttpError(403, "New registrations are currently disabled");
  const data = await body(req, registerSchema);

  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw new HttpError(409, "Could not create an account with these details");
  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: await bcrypt.hash(data.password, 12),
      maxBots: s.defaultMaxBots,
      maxMemoryMb: s.defaultMaxMemoryMb,
      lastLoginAt: new Date(),
    },
  });
  await createSession(user.id, ip, req.headers.get("user-agent"));
  await audit({ userId: user.id, action: "auth.register", targetType: "user", targetId: user.id, ip });
  return { ok: true };
});
