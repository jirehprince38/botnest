export {};
/**
 * Black-box security checks against a running instance:
 *   BASE_URL=http://localhost:3000 npm run test:security
 * Verifies that protected endpoints reject unauthenticated callers, that the agent API rejects bad
 * credentials, that cross-origin writes are blocked and that login is rate limited.
 */
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const origin = new URL(BASE).origin;
let failed = 0;

async function check(name: string, fn: () => Promise<boolean>) {
  let ok = false;
  try { ok = await fn(); } catch (e) { console.log("   error:", (e as Error).message); }
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed++;
}
const status = async (path: string, init: RequestInit = {}) =>
  (await fetch(BASE + path, { redirect: "manual", ...init, headers: { Origin: origin, "Content-Type": "application/json", ...(init.headers as object) } })).status;

(async () => {
  await check("anonymous cannot create bots", async () => (await status("/api/bots", { method: "POST", body: "{}" })) === 401);
  await check("anonymous cannot read a console", async () => (await status("/api/bots/abc/console")) === 401);
  await check("anonymous cannot list admin node actions", async () => (await status("/api/admin/nodes", { method: "POST", body: "{}" })) === 401);
  await check("anonymous cannot change settings", async () => (await status("/api/admin/settings", { method: "PUT", body: "{}" })) === 401);
  await check("admin pages redirect anonymous users", async () => [307, 308].includes(await status("/admin")));
  await check("agent API rejects missing credentials", async () => (await status("/api/agent/heartbeat", { method: "POST", body: "{}" })) === 401);
  await check("agent API rejects wrong secret", async () =>
    (await status("/api/agent/heartbeat", { method: "POST", body: "{}", headers: { "X-Node-Id": "nonexistent", Authorization: "Bearer bn_wrong" } })) === 401);
  await check("cross-origin writes are blocked", async () =>
    (await fetch(BASE + "/api/auth/login", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: "{}" })).status === 403);
  await check("login is rate limited", async () => {
    let limited = false;
    for (let i = 0; i < 30 && !limited; i++)
      limited = (await status("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password" }) })) === 429;
    return limited;
  });
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
})();
