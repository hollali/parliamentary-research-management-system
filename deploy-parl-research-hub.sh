#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/apps/parl-research-hub}"
BRANCH="${DEPLOY_BRANCH:-main}"
PORT="${APP_PORT:-3001}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/api/health}"

if [ -d "$APP_DIR/.git" ] && [ -w "$APP_DIR" ]; then
  cd "$APP_DIR"
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git reset --hard "origin/$BRANCH"
else
  cd "$(dirname "$(readlink -f "$0")")"
fi

if [ ! -f .env ]; then
  echo "WARNING: no .env in $PWD; relying on the environment for compose variables." >&2
fi

run() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif sudo -n true 2>/dev/null; then
    sudo -n "$@"
  else
    "$@"
  fi
}

if run docker compose version >/dev/null 2>&1; then
  run docker compose up -d --build --remove-orphans
else
  run docker-compose up -d --build --remove-orphans
fi

echo "Containers started; waiting for health at $HEALTH_URL"
for _ in $(seq 1 45); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "Health check passed."
    exit 0
  fi
  sleep 2
done

echo "Health check failed after 90s." >&2
exit 1
