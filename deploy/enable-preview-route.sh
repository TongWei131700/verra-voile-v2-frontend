#!/usr/bin/env bash
set -euo pipefail

host=www.europewedding.cn
server_name='server_name europewedding.cn www.europewedding.cn;'
vhost=$(realpath /etc/nginx/sites-enabled/verra-voile)
snippet=/etc/nginx/snippets/verravoile-2-preview.conf
backup=$(mktemp -d /var/backups/verravoile-2.XXXXXX)

request() {
  curl --fail --silent --show-error --max-time 10 \
    --resolve "$host:443:127.0.0.1" "https://$host$1"
}

test ! -e "$snippet"
test ! -e /etc/nginx/snippets/verravoile-2-proxy.inc
! grep -Eq 'verravoile-2-preview|location.* /verravoile' "$vhost"
test "$(grep -Fc "$server_name" "$vhost")" -eq 1
nginx -t
request / > "$backup/home.before"
request /destinations > "$backup/destinations.before"
html=$(curl -fsS --max-time 5 http://127.0.0.1:3100/verravoile)
[[ $html == *'id="venue-preview"'* ]]

cp -a "$vhost" "$backup/vhost.conf"
echo "VHOST_BACKUP=$backup/vhost.conf"
rollback() {
  cp -a "$backup/vhost.conf" "$vhost"
  rm -f "$snippet" /etc/nginx/snippets/verravoile-2-proxy.inc
  nginx -t && systemctl reload nginx
}
trap rollback ERR

cat > "$snippet" <<'NGINX'
location = /verravoile {
    include /etc/nginx/snippets/verravoile-2-proxy.inc;
}
location ^~ /verravoile/ {
    include /etc/nginx/snippets/verravoile-2-proxy.inc;
}
NGINX
cat > /etc/nginx/snippets/verravoile-2-proxy.inc <<'NGINX'
proxy_pass http://127.0.0.1:3100;
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
NGINX

awk -v name="$server_name" -v snippet="$snippet" '
  { print }
  index($0, name) { print "    include " snippet ";" }
' "$backup/vhost.conf" > "$backup/vhost.new"
cat "$backup/vhost.new" > "$vhost"
nginx -t
systemctl reload nginx

for attempt in {1..15}; do
  if html=$(request /verravoile 2>/dev/null) && [[ $html == *'id="venue-preview"'* ]]; then
    break
  fi
  sleep 1
done
[[ $html == *'id="venue-preview"'* ]]
request / > "$backup/home.after"
request /destinations > "$backup/destinations.after"
cmp "$backup/home.before" "$backup/home.after"
cmp "$backup/destinations.before" "$backup/destinations.after"
trap - ERR
echo PREVIEW_ROUTE_READY
