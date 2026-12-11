import { apiUser } from "@/lib/auth";
import { body, clientIp, route } from "@/lib/api";
import { createBotSchema } from "@/lib/validators";
import { createBot } from "@/lib/bots";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export const POST = route(async (req) => {
  const user = await apiUser();
  await rateLimit(`bot-create:${user.id}`, 10, 600);
  const data = await body(req, createBotSchema);
  const bot = await createBot(user, data);
  await audit({ userId: user.id, action: "bot.create", targetType: "bot", targetId: bot.id, metadata: { name: bot.name, nodeId: bot.nodeId }, ip: clientIp(req) });
  return { ok: true, id: bot.id };
});
