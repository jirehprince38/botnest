import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { randomToken, sha256 } from "./crypto";
import { HttpError } from "./api";

export const SESSION_COOKIE = "botnest_session";
const TTL_MS = 1000 * 60 * 60 * 24 * 7;

export async function createSession(userId: string, ip?: string, userAgent?: string | null) {
  const token = randomToken(32);
  await prisma.session.create({
    data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MS), ip, userAgent: userAgent?.slice(0, 255) },
  });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
  if (Math.random() < 0.02) await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

export async function getSession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || s.user.status !== "ACTIVE") return null;
  return s;
}

export async function getUser() {
  return (await getSession())?.user ?? null;
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  cookies().delete(SESSION_COOKIE);
}

// ---- Page guards (redirect) ----
export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}
export async function requireAdminPage() {
  const u = await requireUser();
  if (u.role !== "ADMIN") redirect("/dashboard");
  return u;
}

// ---- API guards (throw) ----
export async function apiUser() {
  const u = await getUser();
  if (!u) throw new HttpError(401, "Authentication required");
  return u;
}
export async function apiAdmin() {
  const u = await apiUser();
  if (u.role !== "ADMIN") throw new HttpError(403, "Forbidden");
  return u;
}
