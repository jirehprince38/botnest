import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { body, clientIp, Ctx, route } from "@/lib/api";
import { botAction } from "@/lib/bots";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

const schema = z.object({ action: z.enum(["start", "stop", "restart"]) });

export const POST = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  await rateLimit(`bot-action:${user.id}`, 30, 60);
  const { action } = await body(req, schema);
  await botAction(params.id, action, user);
  await audit({ userId: user.id, action: `bot.${action}`, targetType: "bot", targetId: params.id, ip: clientIp(req) });
  return { ok: true };
});
