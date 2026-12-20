#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
export MYSQL_HOST=127.0.0.1 MYSQL_PORT=3312 MYSQL_USER=trial MYSQL_DATABASE=arena_mobile_test TZ=UTC
export ARENA_TRIAL=1 SITE_HIDDEN=1 STORAGE_DIR="$PWD/storage"
export SYNC_KEY="$(openssl rand -hex 32)" JWT_SECRET="$(openssl rand -hex 32)"
: "${MYSQL_PASSWORD:?Set the password of the isolated trial database}"
if [ "${1:-}" = init ]; then
  if [ -e storage ]; then echo 'Use a fresh checkout without storage'; exit 1; fi
  mkdir storage
  cp -R shopify-preview/media storage/
  (cd ../arena-wear-backend && SEED_ADMIN_PASSWORD="$(openssl rand -hex 32)" npm run seed)
  node trial/init.cjs
  npm run build
else
  test -f storage/site.json
  exec node trial/serve.cjs 3110
fi
