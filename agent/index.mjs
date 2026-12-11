#!/usr/bin/env node
/**
 * BOTNEST Node Agent
 *
 * Runs on each VPS. It only ever makes OUTBOUND HTTPS calls to the panel:
 *   - registers on startup,
 *   - sends a heartbeat (metrics, containers, logs, command results) every few seconds,
 *   - receives a short list of typed commands (START / STOP / RESTART / DELETE / AGENT_RESTART).
 *
 * It exposes no network port and never executes arbitrary commands: every command maps to a fixed
 * function, bot IDs are validated, images must be on a local allowlist, and limits are clamped locally.
 */
import Docker from "dockerode";
import os from "node:os";
import fs from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { Writable } from "node:stream";

const VERSION = "1.0.0";
const API = (process.env.BOTNEST_API_URL || "").replace(/\/$/, "");
const NODE_ID = process.env.BOTNEST_NODE_ID;
const SECRET = process.env.BOTNEST_NODE_SECRET;
const DATA_DIR = path.resolve(process.env.BOTNEST_DATA_DIR || "/var/lib/botnest/bots");
const MANIFEST_DIR = path.join(path.dirname(DATA_DIR), "manifests"); // outside the bind mounts, bots can't touch it
const ALLOWED_IMAGES = (process.env.BOTNEST_ALLOWED_IMAGES || "node:18-alpine,node:20-alpine,node:22-alpine").split(",").map((s) => s.trim());
const MAX_MEMORY_MB = parseInt(process.env.BOTNEST_MAX_MEMORY_MB || "8192", 10);
const NETWORK = "botnest-bots";
const BOT_ID = /^[a-z0-9]{20,32}$/;
const ENTRY = /^(?!.*\.\.)(?!\/)[\w./-]+\.(js|mjs|cjs)$/;
const ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

if (!API || !NODE_ID || !SECRET) {
  console.error("Missing BOTNEST_API_URL, BOTNEST_NODE_ID or BOTNEST_NODE_SECRET");
  process.exit(1);
}
if (!API.startsWith("https://") && process.env.BOTNEST_ALLOW_INSECURE !== "1") {
  console.error("BOTNEST_API_URL must use https:// (set BOTNEST_ALLOW_INSECURE=1 only for local testing)");
  process.exit(1);
}

const docker = new Docker({ socketPath: process.env.DOCKER_SOCKET || "/var/run/docker.sock" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function api(p, { method = "GET", body } = {}) {
  const res = await fetch(API + p, {
    method,
    headers: { Authorization: `Bearer ${SECRET}`, "X-Node-Id": NODE_ID, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`${method} ${p} -> ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return res.json();
}

// ---------- metrics ----------
let prevCpu = cpuTimes();
function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) { for (const k of Object.keys(c.times)) total += c.times[k]; idle += c.times.idle; }
  return { idle, total };
}
function cpuUsage() {
  const cur = cpuTimes();
  const di = cur.idle - prevCpu.idle, dt = cur.total - prevCpu.total;
  prevCpu = cur;
  return dt > 0 ? Math.round((1 - di / dt) * 1000) / 10 : 0;
}
async function ramUsedMb() {
  try {
    const m = await fs.readFile("/proc/meminfo", "utf8");
    const total = +/MemTotal:\s+(\d+)/.exec(m)[1], avail = +/MemAvailable:\s+(\d+)/.exec(m)[1];
    return Math.round((total - avail) / 1024);
  } catch {
    return Math.round((os.totalmem() - os.freemem()) / 1048576);
  }
}
async function disk() {
  try {
    const s = await fs.statfs(path.dirname(DATA_DIR));
    return { totalGb: (s.blocks * s.bsize) / 1e9, usedGb: ((s.blocks - s.bfree) * s.bsize) / 1e9 };
  } catch { return { totalGb: 0, usedGb: 0 }; }
}

// ---------- containers & logs ----------
const name = (id) => `botnest-${id}`;
async function containerStats(c) {
  try {
    const s = await c.stats({ stream: false });
    const cd = s.cpu_stats.cpu_usage.total_usage - s.precpu_stats.cpu_usage.total_usage;
    const sd = s.cpu_stats.system_cpu_usage - s.precpu_stats.system_cpu_usage;
    const cpu = sd > 0 && cd > 0 ? (cd / sd) * (s.cpu_stats.online_cpus || os.cpus().length) * 100 : 0;
    const mem = (s.memory_stats.usage || 0) - (s.memory_stats.stats?.inactive_file ?? s.memory_stats.stats?.cache ?? 0);
    return { cpuPercent: +cpu.toFixed(1), memoryMb: +(Math.max(mem, 0) / 1048576).toFixed(1) };
  } catch { return { cpuPercent: 0, memoryMb: 0 }; }
}
async function listContainers() {
  const list = await docker.listContainers({ all: true, filters: { label: ["botnest.managed=true"] } });
  const out = [];
  await Promise.all(list.map(async (info) => {
    const botId = info.Labels?.["botnest.bot"];
    if (!BOT_ID.test(botId || "")) return;
    const c = docker.getContainer(info.Id);
    if (info.State === "running") {
      out.push({ botId, state: "running", exitCode: null, ...(await containerStats(c)) });
    } else {
      let exitCode = null;
      try { exitCode = (await c.inspect()).State.ExitCode; } catch {}
      out.push({ botId, state: info.State, exitCode, cpuPercent: 0, memoryMb: 0 });
    }
  }));
  return out;
}

const logBuffer = [];
const followers = new Set();
function pushLog(botId, stream, line) {
  if (logBuffer.length > 5000) logBuffer.shift();
  logBuffer.push({ botId, stream, line: line.slice(0, 4000), ts: new Date().toISOString() });
}
function lineSink(botId, stream) {
  let partial = "";
  return new Writable({
    write(chunk, _e, cb) {
      partial += chunk.toString("utf8");
      const parts = partial.split("\n");
      partial = parts.pop();
      for (const l of parts) if (l.length) pushLog(botId, stream, l.replace(/\r$/, ""));
      cb();
    },
    final(cb) { if (partial) pushLog(botId, stream, partial); cb(); },
  });
}
function follow(botId) {
  if (followers.has(botId)) return;
  followers.add(botId);
  docker.getContainer(name(botId)).logs({ follow: true, stdout: true, stderr: true, tail: 200 }, (err, stream) => {
    if (err || !stream) { followers.delete(botId); return; }
    docker.modem.demuxStream(stream, lineSink(botId, "stdout"), lineSink(botId, "stderr"));
    stream.on("end", () => followers.delete(botId));
    stream.on("error", () => followers.delete(botId));
  });
}

// ---------- filesystem (symlink-safe: bots can write inside their dir, the agent must not follow their links) ----------
function runUser() {
  const uid = process.getuid?.() ?? 1000, gid = process.getgid?.() ?? 1000;
  return uid === 0 ? { uid: 1000, gid: 1000, chown: true } : { uid, gid, chown: false };
}
async function ensureDir(root, rel, u) {
  let cur = root;
  for (const seg of rel.split("/").filter(Boolean)) {
    cur = path.join(cur, seg);
    const st = await fs.lstat(cur).catch(() => null);
    if (!st) { await fs.mkdir(cur); if (u.chown) await fs.lchown(cur, u.uid, u.gid); }
    else if (!st.isDirectory()) throw new Error(`Refusing to write through non-directory: ${seg}`);
  }
  return cur;
}
async function safeWrite(root, rel, content, u) {
  if (rel.includes("..") || rel.startsWith("/")) throw new Error("bad path");
  const dir = await ensureDir(root, path.posix.dirname(rel) === "." ? "" : path.posix.dirname(rel), u);
  const target = path.join(dir, path.basename(rel));
  const fh = await fs.open(target, fsc.O_WRONLY | fsc.O_CREAT | fsc.O_TRUNC | fsc.O_NOFOLLOW, 0o644);
  try { await fh.writeFile(content); if (u.chown) await fh.chown(u.uid, u.gid); } finally { await fh.close(); }
}
async function syncFiles(botId, dir, files, u) {
  await fs.mkdir(MANIFEST_DIR, { recursive: true });
  const mf = path.join(MANIFEST_DIR, `${botId}.json`);
  const prev = JSON.parse(await fs.readFile(mf, "utf8").catch(() => "[]"));
  const next = files.map((f) => f.path);
  for (const f of files) await safeWrite(dir, f.path, f.content, u);
  for (const old of prev.filter((p) => !next.includes(p))) {
    try {
      const parent = await fs.realpath(path.join(dir, path.posix.dirname(old)));
      if (parent === dir || parent.startsWith(dir + path.sep)) await fs.rm(path.join(parent, path.basename(old)), { force: true });
    } catch {}
  }
  await fs.writeFile(mf, JSON.stringify(next));
}

// ---------- docker actions ----------
async function ensureNetwork() {
  const nets = await docker.listNetworks({ filters: { name: [NETWORK] } });
  if (nets.some((n) => n.Name === NETWORK)) return;
  await docker.createNetwork({ Name: NETWORK, Driver: "bridge", Options: { "com.docker.network.bridge.enable_icc": "false" }, Labels: { "botnest.managed": "true" } });
}
async function ensureImage(image) {
  try { await docker.getImage(image).inspect(); return; } catch {}
  await new Promise((res, rej) => docker.pull(image, (err, stream) => err ? rej(err) : docker.modem.followProgress(stream, (e) => (e ? rej(e) : res()))));
}
async function removeContainer(botId) {
  try { await docker.getContainer(name(botId)).remove({ force: true }); } catch (e) { if (e.statusCode !== 404) throw e; }
}

const STARTUP = 'if [ -f package.json ]; then npm install --omit=dev --no-audit --no-fund --loglevel=error; fi; exec node "$BOTNEST_ENTRY"';

async function startBot(botId) {
  const spec = await api(`/api/agent/bots/${botId}/spec`);
  if (spec.botId !== botId) throw new Error("spec mismatch");
  if (!ALLOWED_IMAGES.includes(spec.image)) throw new Error(`Image not allowed on this node: ${spec.image}`);
  const mem = Math.floor(spec.memoryMb);
  if (!(mem >= 64 && mem <= MAX_MEMORY_MB)) throw new Error("memory limit out of range");
  const cpu = Math.min(Math.max(Number(spec.cpu) || 0.25, 0.1), os.cpus().length);
  if (!ENTRY.test(spec.startupFile)) throw new Error("invalid startup file");
  const env = [];
  for (const [k, v] of Object.entries(spec.env || {})) {
    if (ENV_KEY.test(k) && typeof v === "string") env.push(`${k}=${v}`);
  }

  const u = runUser();
  const dir = path.join(DATA_DIR, botId);
  await fs.mkdir(dir, { recursive: true });
  if (u.chown) await fs.chown(dir, u.uid, u.gid);
  await syncFiles(botId, dir, spec.files || [], u);

  await removeContainer(botId);
  await ensureImage(spec.image);
  await ensureNetwork();
  const container = await docker.createContainer({
    name: name(botId),
    Image: spec.image,
    Cmd: ["sh", "-c", STARTUP],
    WorkingDir: "/app",
    User: `${u.uid}:${u.gid}`,
    Env: ["HOME=/tmp", "npm_config_cache=/tmp/.npm", "NODE_ENV=production", ...env, `BOTNEST_ENTRY=${spec.startupFile}`],
    Labels: { "botnest.managed": "true", "botnest.bot": botId },
    HostConfig: {
      Binds: [`${dir}:/app:rw`],
      Memory: mem * 1048576,
      MemorySwap: mem * 1048576,
      NanoCpus: Math.round(cpu * 1e9),
      PidsLimit: 256,
      CapDrop: ["ALL"],
      SecurityOpt: ["no-new-privileges:true"],
      ReadonlyRootfs: true,
      Tmpfs: { "/tmp": "rw,nosuid,size=256m" },
      NetworkMode: NETWORK,
      RestartPolicy: { Name: "no" },
      Privileged: false,
      Ulimits: [{ Name: "nofile", Soft: 4096, Hard: 4096 }],
      LogConfig: { Type: "json-file", Config: { "max-size": "10m", "max-file": "2" } },
    },
  });
  await container.start();
  followers.delete(botId);
  follow(botId);
  pushLog(botId, "system", `Container started (${spec.image}, ${mem} MB, ${cpu} CPU)`);
}

async function stopBot(botId) {
  try { await docker.getContainer(name(botId)).stop({ t: 10 }); }
  catch (e) { if (e.statusCode !== 304 && e.statusCode !== 404) throw e; }
}

async function deleteBot(botId) {
  await removeContainer(botId);
  await fs.rm(path.join(DATA_DIR, botId), { recursive: true, force: true });
  await fs.rm(path.join(MANIFEST_DIR, `${botId}.json`), { force: true });
}

// ---------- command queue (separate from the heartbeat loop so long pulls don't make the node look offline) ----------
const results = [];
const queue = [];
let working = false;
let restartRequested = false;

async function execute(cmd) {
  if (cmd.type === "AGENT_RESTART") { restartRequested = true; return; }
  if (!BOT_ID.test(cmd.botId || "")) throw new Error("invalid bot id");
  switch (cmd.type) {
    case "START": case "RESTART": return startBot(cmd.botId);
    case "STOP": return stopBot(cmd.botId);
    case "DELETE": return deleteBot(cmd.botId);
    default: throw new Error(`unsupported command: ${String(cmd.type).slice(0, 20)}`);
  }
}
async function work() {
  if (working) return;
  working = true;
  while (queue.length) {
    const cmd = queue.shift();
    try { await execute(cmd); results.push({ commandId: cmd.id, ok: true }); log("ok", cmd.type, cmd.botId || ""); }
    catch (e) {
      log("failed", cmd.type, cmd.botId || "", e.message);
      results.push({ commandId: cmd.id, ok: false, error: String(e.message).slice(0, 400) });
    }
  }
  working = false;
}

// ---------- heartbeat loop ----------
let intervalMs = 4000;
async function tick() {
  const containers = await listContainers();
  for (const c of containers) if (c.state === "running") follow(c.botId);
  const d = await disk();
  const logs = logBuffer.splice(0, 1000);
  const sent = results.splice(0, 50);
  try {
    const res = await api("/api/agent/heartbeat", {
      method: "POST",
      body: { version: VERSION, cpuUsage: cpuUsage(), ramUsedMb: await ramUsedMb(), diskUsedGb: +d.usedGb.toFixed(2), containers, logs, results: sent },
    });
    intervalMs = res.intervalMs || 4000;
    for (const cmd of res.commands || []) queue.push(cmd);
    work();
  } catch (e) {
    logBuffer.unshift(...logs);
    results.unshift(...sent);
    throw e;
  }
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const d = await disk();
  const dv = await docker.version();
  for (;;) {
    try {
      const r = await api("/api/agent/register", {
        method: "POST",
        body: { version: VERSION, hostname: os.hostname(), platform: `${os.platform()} ${os.release()}`.slice(0, 100), cpus: os.cpus().length, ramMb: Math.round(os.totalmem() / 1048576), diskGb: +d.totalGb.toFixed(1), dockerVersion: dv.Version },
      });
      intervalMs = r.intervalMs || 4000;
      log(`registered as "${r.name}"`);
      break;
    } catch (e) { log("register failed:", e.message); await sleep(5000); }
  }
  for (;;) {
    const t = Date.now();
    try { await tick(); } catch (e) { log("heartbeat failed:", e.message); }
    if (restartRequested && !working && queue.length === 0) {
      try { await tick(); } catch {} // flush the AGENT_RESTART result
      log("restart requested - exiting (systemd will restart the agent)");
      process.exit(0);
    }
    await sleep(Math.max(500, intervalMs - (Date.now() - t)));
  }
}

process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));
main().catch((e) => { console.error(e); process.exit(1); });
