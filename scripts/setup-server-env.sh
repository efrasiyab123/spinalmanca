#!/bin/sh
# Sunucuda bir kez calistirin (Jenkins agent / deploy host).
# .env.example'dan uretim .env uretir. Sifreler repoya gitmez.
set -e

TARGET="${1:-/opt/spinalmanca/.env}"
SRC="${2:-}"

if [ -z "$SRC" ]; then
  for p in \
    ./.env.example \
    /var/jenkins_home/workspace/spinalmanca/.env.example
  do
    if [ -f "$p" ]; then
      SRC="$p"
      break
    fi
  done
fi

if [ -z "$SRC" ] || [ ! -f "$SRC" ]; then
  echo ".env.example bulunamadi. Kullanim:"
  echo "  sh scripts/setup-server-env.sh /opt/spinalmanca/.env /path/to/.env.example"
  exit 1
fi

mkdir -p "$(dirname "$TARGET")"
umask 077
cp "$SRC" "$TARGET"
# Uretim secret'lari burada duzenleyin
grep -q '^PORT=' "$TARGET" || echo 'PORT=3006' >>"$TARGET"
chmod 600 "$TARGET" 2>/dev/null || true
echo "Yazildi: $TARGET"
echo "ADMIN_SESSION_SECRET ve ADMIN_AUTH_SALT degerlerini uretim icin degistirin."
echo "Jenkins tekrar derleyin (spinalmanca -> Simdi derle)."
