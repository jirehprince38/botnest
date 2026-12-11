import { prisma } from "./db";

export const getSettings = () =>
  prisma.hostingSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
