# BOTNEST - Your Bots. Your Infrastructure.

Bot hosting platform: customer dashboard, admin panel, multi-node infrastructure, Docker-isolated runtimes.

```
 Browser ──► Web Panel + Central Backend (Next.js on Vercel) ──► PostgreSQL
                         ▲
                         │ HTTPS, outbound-only, bearer-authenticated
                         │
        Node Agent (VPS #1)   Node Agent (VPS #2)  ...   each runs bot containers in Docker
```

* **Web panel** - Next.js App Router, TypeScript, Tailwind, shadcn-style components (`app/`, `components/`).
* **Central backend** - Next.js route handlers (`app/api/**`) + Prisma/PostgreSQL (`lib/`, `prisma/`). Owns auth, permissions, quotas, node scheduling, audit logs.
* **Node agent** - `agent/` (plain Node.js + dockerode). Installed on every VPS. Only makes **outbound** HTTPS calls; it opens no port.

Nothing long-running executes on Vercel. Bots run only on your VPS nodes.

## How it works

1. Admin adds a node → the backend creates a unique secret (shown once, only its SHA-256 hash is stored).
2. The agent registers, then sends a heartbeat every ~4 s with CPU, RAM, disk, container list, new log lines and command results.
3. The heartbeat response carries pending commands (`START`, `STOP`, `RESTART`, `DELETE`, `AGENT_RESTART`). User actions in the panel only *queue* commands after permission checks; the agent executes them.
4. On `START` the agent fetches a spec for that one bot (files, decrypted env vars, limits) - released only while a start command for it is in flight - writes the files, and creates a hardened container.
5. The console page polls `/api/bots/:id/console`; logs flow agent → heartbeat → `BotLog` table → browser.

Node status is derived by the backend: `Disabled` / `Maintenance` come from the stored node mode, `Online` / `Offline` from heartbeat freshness (20 s). `createBot()` and `botAction()` reject non-active or offline nodes server-side, so the UI is never the gatekeeper. Disabling a node lets the admin choose **keep running** or **stop** existing bots; data is never deleted.

## What is implemented (and where)

| Feature | Backend | UI |
|---|---|---|
| Register / login / logout, bcrypt, DB-backed sessions (hashed token, httpOnly cookie) | `app/api/auth/*`, `lib/auth.ts` | `(auth)/` |
| Roles, admin-only routes, bot ownership checks (404 on foreign bots) | `lib/auth.ts`, `lib/bots.ts#getOwnedBot` | layouts |
| Create / start / stop / restart / delete bot, quotas, node selection, row-locked capacity check | `lib/bots.ts`, `app/api/bots/**` | `(user)/bots` |
| Live console (stdout/stderr/system, timestamps, auto-scroll) | `console/route.ts`, agent log followers | `components/console.tsx` |
| File manager (create/edit/delete; synced on every start) | `files/route.ts`, symlink-safe sync in agent | `components/file-manager.tsx` |
| Backups (snapshot / restore / delete, 10 per bot) | `backups/**` | `(user)/backups` |
| Encrypted bot env vars (AES-256-GCM) | `lib/crypto.ts` | bot settings |
| Node CRUD, enable / disable / maintenance, health check, restart agent, rotate secret | `app/api/admin/nodes/**` | `admin/nodes` |
| Node metrics history, containers, assigned bots | `api/agent/heartbeat` | `admin/nodes/[id]` |
| Users: search, suspend (ends sessions, stops bots), reactivate, limits, activity | `api/admin/users/[id]` | `admin/users` |
| Announcements, maintenance mode, registrations / deployments toggles, hosting status | `api/admin/*`, `lib/settings.ts` | `admin/settings` |
| Audit log | `lib/audit.ts` | `admin/logs` |
| Rate limiting (Postgres, works on serverless) | `lib/rate-limit.ts` | - |

**Not built (so the UI doesn't pretend):** payments (Billing page shows real quotas and says so), per-container *disk* quotas (Docker needs special storage drivers for that; the panel caps stored file size instead), TLS termination for nodes (Vercel handles the panel; the agent only needs outbound HTTPS).

> **Honest status:** this code was written without a database or Docker daemon available, so it has **not been run end-to-end**. The agent passes a syntax check; the Next.js code was type-checked except for Prisma-generated types. Expect to fix small issues on the first run - follow the checklist below and run `npm run typecheck` once `prisma generate` has run.

## Setup

### 1. Database
Create a PostgreSQL database (Neon, Supabase, Railway, or your own). Use the **pooled** connection string for Vercel.

### 2. Run the panel locally
```bash
cp .env.example .env            # fill DATABASE_URL, ENCRYPTION_KEY (openssl rand -base64 32), ADMIN_*
npm install                     # also runs `prisma generate`
npm run typecheck
npx prisma db push              # create tables
npm run db:seed                 # creates the admin account + settings row
npm run dev
```
Sign in at http://localhost:3000/login with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then open **Admin panel**.

### 3. Deploy the panel to Vercel
Push to GitHub → import the repo in Vercel → add env vars `DATABASE_URL`, `ENCRYPTION_KEY` (and optionally `AGENT_HEARTBEAT_MS`). Run `npx prisma db push` and `npm run db:seed` once from your machine against the production `DATABASE_URL`.
Heartbeats are ordinary serverless invocations (about 21k/day per node at 4 s). Raise `AGENT_HEARTBEAT_MS` (e.g. 10000) to reduce usage; commands then take up to that long to reach the node.

### 4. Add a node (each VPS)
1. In **Admin → Nodes → Add node**, enter name, location, public IP and capacity. Copy the three `BOTNEST_*` lines shown - the secret appears once.
2. On the VPS (Ubuntu/Debian, root):
   ```bash
   git clone <your-repo> && cd <repo>/agent
   sudo ./install.sh                      # installs Docker + Node 20 if missing, creates the `botnest` user + systemd unit
   sudo nano /opt/botnest-agent/.env      # paste the 3 lines
   sudo systemctl enable --now botnest-agent
   journalctl -u botnest-agent -f         # expect: registered as "<node name>"
   ```
3. The node turns **Online** in the panel within seconds. Users can now deploy to it.

### 5. Security checks
```bash
BASE_URL=http://localhost:3000 npm run test:security
```
Verifies unauthenticated access is rejected on user/admin/agent endpoints, cross-origin writes are blocked, and login rate limiting triggers.

## Security model

* Passwords: bcrypt cost 12, min length 10, timing-equalised login, per-IP and per-email rate limits.
* Sessions: random 256-bit token in an httpOnly/SameSite=Lax/Secure cookie; only its SHA-256 is stored; suspending a user or changing the password revokes sessions.
* CSRF: state-changing API calls must carry a same-origin `Origin` header (`middleware.ts`).
* Authorization: every API route calls `apiUser()` / `apiAdmin()`; bots are loaded through `getOwnedBot()`; admin pages re-check the role server-side.
* Input validation: zod on every body; file paths, startup file and env keys are strictly validated.
* Node auth: unique secret per node, stored hashed, constant-time compare, failed-auth rate limit, secret rotation. Secrets never reach the browser except the one-time display at creation/rotation.
* The agent exposes **no** inbound API and no generic "run command" path: commands are a fixed enum, bot IDs are regex-validated, images must be on a local allow-list, memory/CPU are clamped locally, and bot data lives outside anything the bot can control.
* Container hardening: non-root user, all capabilities dropped, `no-new-privileges`, read-only root filesystem, tmpfs `/tmp`, memory (no swap) / CPU / PID limits, no Docker socket or host mounts, per-bot bind mount only, dedicated bridge network with inter-container communication disabled. The agent never follows symlinks created by bots when syncing files.
* Docker socket access exists only on the VPS, only for the `botnest` user running the agent.

**Hardening you should still do on each VPS:** add a `DOCKER-USER` iptables rule blocking container → host and container → private ranges (otherwise bots can reach services on the host/LAN), keep the OS patched, and run the agent as the unprivileged `botnest` user (the systemd unit does).

## Project layout
```
app/                Next.js pages + API routes (customer, admin, agent)
components/         UI components (ui/ = shadcn-style primitives)
lib/                auth, crypto, rate limiting, bot + node services, validators
prisma/             schema.prisma, seed.ts
agent/              Node Agent (index.mjs, install.sh, systemd unit)
scripts/            security-check.ts
```
