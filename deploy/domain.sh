#!/usr/bin/env bash
# Puts the website on a domain, with its https:// certificate:
#
#   arena-website-domain arenawear.com
#
# Used to move from the address the website was checked on (e.g.
# new.arenawear.com) to the real one, once the domain's DNS points at this
# server (DEPLOY.md, step 7). It sets the website's address, tells Caddy
# (which gets the certificate by itself), and rebuilds the website so its
# links use the new address. www.<domain> is sent to <domain> once it
# points here too. Run it as root.
#
# setup-server.sh runs it with --caddy-only (no rebuild; it builds itself).
set -euo pipefail

DOMAIN="${1:-}"
ONLY_CADDY="${2:-}"
ENV_FILE=/etc/arena-website.env
PORT=3000

fail() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || fail "Run this as root (or with sudo)."
[ -n "$DOMAIN" ] || fail "Give the website's domain, e.g.: arena-website-domain arenawear.com"
DOMAIN="$(printf '%s' "$DOMAIN" | tr 'A-Z' 'a-z')"
DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN%%/*}"; DOMAIN="${DOMAIN#www.}"
[[ "$DOMAIN" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || fail "\"$DOMAIN\" doesn't look like a domain (e.g. arenawear.com)."
[ -f "$ENV_FILE" ] || fail "The website isn't set up on this server yet (DEPLOY.md, step 4)."

# The addresses a name points at (IPv4).
addresses() { getent ahostsv4 "$1" 2>/dev/null | awk '{print $1}' | sort -u || true; }
# This server's own addresses.
MINE="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9.]+$' | sort -u || true)"
points_here() {
  local ip
  for ip in $(addresses "$1"); do
    if printf '%s\n' "$MINE" | grep -qx "$ip"; then return 0; fi
  done
  return 1
}

if ! points_here "$DOMAIN"; then
  NOW_AT="$(addresses "$DOMAIN" | tr '\n' ' ')"
  if [ -n "$NOW_AT" ]; then WHERE="it points at ${NOW_AT% }"; else WHERE="it points nowhere yet"; fi
  printf '\n\033[33mNote: %s does not point at this server yet (%s).\033[0m\n' "$DOMAIN" "$WHERE"
  printf 'The https:// certificate comes once it does: Caddy keeps trying by itself.\n'
fi
WWW_BLOCK=""
if points_here "www.$DOMAIN"; then
  WWW_BLOCK="
www.$DOMAIN {
	import security
	redir https://$DOMAIN{uri} permanent
}"
else
  printf 'www.%s does not point here (yet): only %s is served. Once it does, run this again.\n' "$DOMAIN" "$DOMAIN"
fi

# The website's address, for its links (shared on WhatsApp, the sitemap…).
if grep -q '^SITE_URL=' "$ENV_FILE"; then
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$DOMAIN#" "$ENV_FILE"
else
  echo "SITE_URL=https://$DOMAIN" >> "$ENV_FILE"
fi

cat > /etc/caddy/Caddyfile <<CADDY
# Written by arena-website-domain: run it again rather than editing this.

(security) {
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
}

$DOMAIN {
	import security
	encode zstd gzip
	# Nothing a customer sends is near this; Arena's photos are 12 MB at most.
	@visitors not path /api/sync/*
	request_body @visitors {
		max_size 1MB
	}
	reverse_proxy 127.0.0.1:$PORT
}
$WWW_BLOCK
CADDY
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || fail "Caddy refused the new settings: $(caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1 | tail -1)"
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

[ "$ONLY_CADDY" = "--caddy-only" ] && exit 0

echo "== Rebuilding the website for https://$DOMAIN"
/usr/local/bin/arena-website-update
cat <<DONE

  The website is now at:  https://$DOMAIN

  In Arena → Website → Connection, change the website address to
     https://$DOMAIN
  then click Save and "Send everything now".

DONE
