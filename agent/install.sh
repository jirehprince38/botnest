#!/usr/bin/env bash
# BOTNEST node agent installer (Ubuntu/Debian). Run as root on the VPS from the agent/ directory.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root"; exit 1; }

command -v docker >/dev/null || { curl -fsSL https://get.docker.com | sh; }
command -v node >/dev/null || { curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y nodejs; }

id botnest >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin botnest
usermod -aG docker botnest
mkdir -p /opt/botnest-agent /var/lib/botnest/bots
cp index.mjs package.json /opt/botnest-agent/
[ -f /opt/botnest-agent/.env ] || { cp .env.example /opt/botnest-agent/.env; chmod 600 /opt/botnest-agent/.env; }
chown -R botnest:botnest /opt/botnest-agent /var/lib/botnest
(cd /opt/botnest-agent && sudo -u botnest npm install --omit=dev --no-audit --no-fund)
cp botnest-agent.service /etc/systemd/system/
systemctl daemon-reload
echo
echo "Edit /opt/botnest-agent/.env (API URL, node ID, secret), then run:"
echo "  systemctl enable --now botnest-agent && journalctl -u botnest-agent -f"
