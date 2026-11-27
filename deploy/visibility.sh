#!/usr/bin/env bash
# Shows the website to Google, or hides it again (while it's being set up).
#   arena-website-visibility public
#   arena-website-visibility hidden
set -euo pipefail
ENV_FILE=/etc/arena-website.env
[ "$(id -u)" = 0 ] || { echo "Run this as root (or with sudo)." >&2; exit 1; }
case "${1:-}" in
  public) value=0 ;;
  hidden) value=1 ;;
  *) echo "Say public or hidden, e.g.: arena-website-visibility public" >&2; exit 1 ;;
esac
if grep -q '^SITE_HIDDEN=' "$ENV_FILE"; then sed -i "s/^SITE_HIDDEN=.*/SITE_HIDDEN=$value/" "$ENV_FILE"; else echo "SITE_HIDDEN=$value" >> "$ENV_FILE"; fi
echo "The website will be $1 once it is rebuilt…"
exec /usr/local/bin/arena-website-update
