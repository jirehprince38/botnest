import bcrypt from "bcryptjs";
import { z } from "zod";
import { apiUser, SESSION_COOKIE } from "@/lib/auth";
import { body, clientIp, HttpError, route } from "@/lib/api";
import { passwordSchema } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";

const schema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: passwordSchema.optional(),
});

export const PATCH = route(async (req) => {
  const user = await apiUser();
  const data = await body(req, schema);
  const update: { name?: string; passwordHash?: string } = {};
  if (data.name) update.name = data.name;
  if (data.newPassword) {
    await rateLimit(`pwchange:${user.id}`, 5, 600);
    if (!data.currentPassword || !(await bcrypt.compare(data.currentPassword, user.passwordHash)))
      throw new HttpError(403, "Current password is incorrect");
    update.passwordHash = await bcrypt.hash(data.newPassword, 12);
  }
  if (!Object.keys(update).length) throw new HttpError(400, "Nothing to update");
  await prisma.user.update({ where: { id: user.id }, data: update });
  if (update.passwordHash) {
    // Sign out every other device.
    const current = cookies().get(SESSION_COOKIE)?.value;
    await prisma.session.deleteMany({ where: { userId: user.id, ...(current ? { tokenHash: { not: sha256(current) } } : {}) } });
  }
  await audit({ userId: user.id, action: update.passwordHash ? "account.password_changed" : "account.updated", ip: clientIp(req) });
  return { ok: true, message: "Saved" };
});
