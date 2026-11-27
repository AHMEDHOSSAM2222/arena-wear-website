#!/usr/bin/env bash
# Sets up the Arena Wear website on a fresh Ubuntu 24.04 server.
#
#   bash /opt/arena-website/deploy/setup-server.sh arenawear.com
#
# Run it as root, after cloning the website into /opt/arena-website (see
# DEPLOY.md). It installs Node.js and Caddy (which gets the https://
# certificate by itself), builds the website, runs it as a service that
# restarts with the server, and prints the key to paste into Arena →
# Website → Connection. Running it again is safe: it keeps the key.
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
apt-get install -y -q curl git ca-certificates ufw caddy openssl sudo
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
git config --global --add safe.directory "$APP_DIR"

if [ ! -f "$ENV_FILE" ]; then
  KEY="$(openssl rand -hex 32)"
  cat > "$ENV_FILE" <<ENV
# The Arena Wear website's settings. After changing them run:
#   arena-website-update
SITE_URL=https://$DOMAIN
SYNC_KEY=$KEY
STORAGE_DIR=$DATA_DIR
# 1 = hidden from Google while the website is being set up.
SITE_HIDDEN=1
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
ENV
  chmod 600 "$ENV_FILE"
else
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$DOMAIN#" "$ENV_FILE"
fi

say "Building the website (a few minutes)"
cd "$APP_DIR"
sudo -u arena -H npm ci --no-audit --no-fund
sudo -u arena -H bash -c "set -a; . $ENV_FILE; set +a; npm run build"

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

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now $SERVICE
systemctl restart $SERVICE

say "https:// with Caddy"
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	encode zstd gzip
	reverse_proxy 127.0.0.1:$PORT
}

www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}
CADDY
systemctl enable caddy
systemctl reload caddy || systemctl restart caddy

say "Firewall: only SSH and the website"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

install -m 755 "$APP_DIR/deploy/update.sh" /usr/local/bin/arena-website-update
install -m 755 "$APP_DIR/deploy/visibility.sh" /usr/local/bin/arena-website-visibility

KEY="$(grep '^SYNC_KEY=' "$ENV_FILE" | cut -d= -f2)"
for i in $(seq 1 30); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/en" && break; sleep 2; done
say "Done"
cat <<DONE

  The website:   https://$DOMAIN
                 (the https certificate can take a minute or two the first time,
                  and needs the domain's DNS pointing at this server)

  In Arena → Website → Connection, enter:
     Website address:  https://$DOMAIN
     Key:              $KEY

  Keep the key private. It is saved in $ENV_FILE.
  To update the website later:  arena-website-update

DONE
