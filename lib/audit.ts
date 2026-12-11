import { prisma } from "./db";
import type { Prisma } from "@prisma/client";

export async function audit(a: {
  userId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string;
}) {
  try {
    await prisma.activityLog.create({ data: { ...a, userId: a.userId ?? null } });
  } catch (e) {
    console.error("audit failed", e);
  }
}
