#!/usr/bin/env bash
# Sets up the Arena Wear website on a fresh Ubuntu 24.04 server.
#
#   bash /opt/arena-website/deploy/setup-server.sh arenawear.com
#
# Run it as root, after cloning the website into /opt/arena-website (see
# DEPLOY.md). It installs Node.js and Caddy (which gets the https://
# certificate by itself), builds the website, runs it as a service that
# restarts with the server, keeps the server safe (security updates
# installed by themselves, password guessing blocked, only SSH and the
# website open), and prints the key to paste into Arena → Website →
# Connection. Running it again is safe: it keeps the key.
set -euo pipefail

DOMAIN="${1:-}"
APP_DIR=/opt/arena-website
DATA_DIR=/var/lib/arena-website
ENV_FILE=/etc/arena-website.env
SERVICE=arena-website
PORT=3000

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || fail "Run this as root (or with sudo)."
[ -n "$DOMAIN" ] || fail "Give the website's domain, e.g.: bash $0 arenawear.com"
DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN%%/*}"; DOMAIN="${DOMAIN#www.}"
[[ "$DOMAIN" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || fail "\"$DOMAIN\" doesn't look like a domain (e.g. arenawear.com)."
[ -f "$APP_DIR/package.json" ] || fail "The website isn't in $APP_DIR yet — clone it first (DEPLOY.md, step 4)."

say "Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q curl git ca-certificates ufw caddy openssl sudo unattended-upgrades fail2ban python3-systemd
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
node -v

# Building needs memory: a small server gets 2 GB of swap.
if [ "$(free -m | awk '/^Mem:/{print $2}')" -lt 2000 ] && ! swapon --show | grep -q /swapfile; then
  say "Swap (2 GB, for building on a small server)"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

say "The website's user and folders"
id -u arena >/dev/null 2>&1 || useradd --system --home "$DATA_DIR" --shell /usr/sbin/nologin arena
mkdir -p "$DATA_DIR"
chown -R arena:arena "$DATA_DIR" "$APP_DIR"
# Customers' orders are in it: for the website alone.
chmod 750 "$DATA_DIR"
git config --global --add safe.directory "$APP_DIR"

if [ ! -f "$ENV_FILE" ]; then
  KEY="$(openssl rand -hex 32)"
  cat > "$ENV_FILE" <<ENV
# The Arena Wear website's settings. After changing them run:
#   arena-website-update
SITE_URL=https://$DOMAIN
SYNC_KEY=$KEY
STORAGE_DIR=$DATA_DIR
# The website is opened to Google from Arena (Website → Connection).
# SITE_HIDDEN=1 here would keep it hidden whatever Arena says.
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
ENV
else
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$DOMAIN#" "$ENV_FILE"
fi
# The website reads its settings while it is built too.
chown root:arena "$ENV_FILE"
chmod 640 "$ENV_FILE"

say "Building the website (a few minutes)"
cd "$APP_DIR"
sudo -u arena -H npm ci --no-audit --no-fund
sudo -u arena -H bash -c "set -ae; . $ENV_FILE; set +a; npm run build"

say "The website as a service"
cat > /etc/systemd/system/$SERVICE.service <<UNIT
[Unit]
Description=Arena Wear website
After=network.target

[Service]
User=arena
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
ExecStart=/usr/bin/env node $APP_DIR/node_modules/next/dist/bin/next start -p $PORT -H 127.0.0.1
Restart=always
RestartSec=3
# It can write in its own folders only, and never gain more rights.
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now $SERVICE
systemctl restart $SERVICE

say "https:// with Caddy"
install -m 755 "$APP_DIR/deploy/domain.sh" /usr/local/bin/arena-website-domain
/usr/local/bin/arena-website-domain "$DOMAIN" --caddy-only

say "Firewall: only SSH and the website"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

say "Security updates by themselves, and password guessing blocked"
# Ubuntu's security updates are installed every day. When one needs a
# restart, the server restarts at 02:00 (4–5 in the morning in Egypt);
# the website is back within a minute.
cat > /etc/apt/apt.conf.d/20auto-upgrades <<APT
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
APT
cat > /etc/apt/apt.conf.d/52arena-website <<APT
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "02:00";
APT
systemctl enable --now unattended-upgrades >/dev/null 2>&1 || true
# Anyone who gets the SSH password wrong 5 times in 10 minutes is shut out for an hour.
cat > /etc/fail2ban/jail.d/arena-website.local <<JAIL
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
JAIL
systemctl enable fail2ban >/dev/null 2>&1 || true
systemctl restart fail2ban || printf '\n\033[33mfail2ban did not start: see  journalctl -u fail2ban -n 30\033[0m\n'

install -m 755 "$APP_DIR/deploy/update.sh" /usr/local/bin/arena-website-update
rm -f /usr/local/bin/arena-website-visibility

KEY="$(grep '^SYNC_KEY=' "$ENV_FILE" | cut -d= -f2)"
for i in $(seq 1 30); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/en" && break; sleep 2; done
say "Done"
cat <<DONE

  The website:   https://$DOMAIN
                 (the https certificate can take a minute or two the first time,
                  and needs the domain's DNS pointing at this server)
                 Hidden from Google until you open it in Arena → Website → Connection.

  In Arena → Website → Connection, enter:
     Website address:  https://$DOMAIN
     Key:              $KEY

  Keep the key private. It is saved in $ENV_FILE.
  To update the website later:  arena-website-update

DONE
