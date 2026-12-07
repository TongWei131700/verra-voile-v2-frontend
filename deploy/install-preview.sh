#!/usr/bin/env bash
set -euo pipefail

if [[ $(id -u) != 0 || $# != 2 || ! $2 =~ ^[a-f0-9]{12}$ ]]; then
  echo 'Usage: sudo bash install-preview.sh BUILT_DIRECTORY RELEASE_ID' >&2
  exit 2
fi

staging=$(realpath "$1")
base=/opt/verravoile-2
release="$base/releases/$2"
unit=/etc/systemd/system/verravoile-2.service
test -f "$staging/.next/BUILD_ID"
test ! -e "$base"
test ! -e "$unit"
test -z "$(ss -ltnH 'sport = :3100')"

install -d -m 755 "$base/releases"
mv "$staging" "$release"
chmod 755 "$release"
chown -R root:root "$release"
if [[ -e "$release/.next/cache" ]]; then
  mv "$release/.next/cache" "$release/.next/build-cache"
fi
ln -s /var/cache/verravoile-2 "$release/.next/cache"
ln -s "$release" "$base/current"

cat > "$unit" <<'UNIT'
[Unit]
Description=Verra Voile 2.0 preview
After=network.target

[Service]
DynamicUser=yes
WorkingDirectory=/opt/verravoile-2/current
Environment=NODE_ENV=production
Environment=NEXT_PUBLIC_BASE_PATH=/verravoile
Environment=BACKEND_URL=http://127.0.0.1:3101
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
CacheDirectory=verravoile-2
Nice=5
CPUWeight=25
MemoryHigh=384M
MemoryMax=700M

[Install]
WantedBy=multi-user.target
UNIT

systemd-analyze verify "$unit"
systemctl daemon-reload
systemctl start verravoile-2.service
for attempt in {1..20}; do
  if html=$(curl -fsS --max-time 3 http://127.0.0.1:3100/verravoile 2>/dev/null) &&
     [[ $html == *'id="venue-preview"'* ]]; then
    systemctl enable verravoile-2.service
    echo UPSTREAM_READY
    exit 0
  fi
  sleep 1
done
journalctl -u verravoile-2.service -n 15 --no-pager
exit 1
