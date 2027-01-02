#!/usr/bin/env bash
# Updates the Arena Wear website to the newest version on GitHub and
# restarts it. Run as root:  arena-website-update
# What Arena sent (products, photos) is kept: it lives in /var/lib/arena-website.
set -euo pipefail
APP_DIR=/opt/arena-website
ENV_FILE=/etc/arena-website.env
[ "$(id -u)" = 0 ] || { echo "Run this as root (or with sudo)." >&2; exit 1; }
cd "$APP_DIR"
echo "== Getting the newest version"
git pull --ff-only
chown -R arena:arena "$APP_DIR"
install -m 755 "$APP_DIR/deploy/update.sh" /usr/local/bin/arena-website-update
install -m 755 "$APP_DIR/deploy/domain.sh" /usr/local/bin/arena-website-domain
rm -f /usr/local/bin/arena-website-visibility
# The website reads its settings while it is built too.
chown root:arena "$ENV_FILE"
chmod 640 "$ENV_FILE"
echo "== Building (a few minutes)"
sudo -u arena -H npm ci --no-audit --no-fund
sudo -u arena -H bash -c "set -ae; . $ENV_FILE; set +a; npm run build"
echo "== Restarting"
systemctl restart arena-website
for i in $(seq 1 30); do curl -fsS -o /dev/null http://127.0.0.1:3000/en && break; sleep 2; done
echo "Done: $(git log -1 --format='%h %s')"
