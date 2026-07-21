#!/bin/sh
# spinalmanca production deploy — POSIX sh (dash uyumlu)
# nw-website ile aynı Docker yapısı: bridge_network, compose up
set -e

read_env_var() {
  _key=$1
  _file=$2
  [ -f "$_file" ] || return 1
  _line=$(grep -E "^${_key}=" "$_file" | tail -1) || return 1
  _val=${_line#*=}
  _val=$(printf '%s' "$_val" | tr -d '\r' | sed -e 's/^"//' -e "s/^'//" -e 's/"$//' -e "s/'$//" -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
  [ -n "$_val" ] || return 1
  printf '%s' "$_val"
}

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker komutu bulunamadi. Jenkins calistigi ortama docker kurun veya docker socket baglayin."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker daemon erisimi yok. Jenkins container icin /var/run/docker.sock baglantisini kontrol edin."
  exit 1
fi

ENV_FILE=""
for CANDIDATE in \
  "${DEPLOY_ENV_FILE:-}" \
  /opt/spinalmanca/.env \
  /etc/spinalmanca/.env \
  .env
do
  if [ -n "$CANDIDATE" ] && [ -f "$CANDIDATE" ]; then
    ENV_FILE="$CANDIDATE"
    echo "Deploy env dosyasi: $ENV_FILE"
    break
  fi
done

if [ -z "$ENV_FILE" ]; then
  echo "WARN: Uretim .env bulunamadi — .env.example kopyalanacak."
  echo "Kalici kurulum: sudo mkdir -p /opt/spinalmanca && sudo cp .env.example /opt/spinalmanca/.env"
  cp .env.example .env
elif [ "$ENV_FILE" != ".env" ] && [ "$(realpath "$ENV_FILE" 2>/dev/null || echo "$ENV_FILE")" != "$(realpath .env 2>/dev/null || echo .env)" ]; then
  cp "$ENV_FILE" .env
else
  echo "Workspace .env kullaniliyor (kopyalama yok)"
fi

# Compose / container icin port ve host sabitleri
grep -q '^PORT=' .env || echo 'PORT=3006' >> .env
grep -q '^LISTEN_HOST=' .env || echo 'LISTEN_HOST=0.0.0.0' >> .env
grep -q '^NODE_ENV=' .env || echo 'NODE_ENV=production' >> .env
# Eski hatalı HOSTNAME satırını temizle (Docker konteyner adıyla cakisir)
sed -i '/^HOSTNAME=/d' .env 2>/dev/null || true

if ! docker network inspect bridge_network >/dev/null 2>&1; then
  echo "bridge_network yok — olusturuluyor"
  docker network create bridge_network
fi

docker compose down || true
docker compose build --no-cache
docker compose up -d --force-recreate
docker compose ps

echo "spinalmanca ayakta: http://HOST:3006"
