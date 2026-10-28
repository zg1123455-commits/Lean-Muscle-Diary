#!/usr/bin/env bash
# HTTPS 证书（Let's Encrypt 免费证书，90 天有效，certbot 定时任务自动续期）。在服务器 deploy/ 目录下用 root 执行一次：./cert.sh
# 申请和续期时临时停掉 nginx 占用的 80 端口（约 10 秒），完成后把证书复制到 certs/{域名}.pem / .key 再启动 nginx
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a
DIR=$(pwd)
mkdir -p certs /etc/letsencrypt/renewal-hooks/deploy
cat > /etc/letsencrypt/renewal-hooks/deploy/fitness.sh <<HOOK
#!/bin/sh
for d in $API_DOMAIN $FILES_DOMAIN; do
  cp -L /etc/letsencrypt/live/$API_DOMAIN/fullchain.pem $DIR/certs/\$d.pem
  cp -L /etc/letsencrypt/live/$API_DOMAIN/privkey.pem  $DIR/certs/\$d.key
done
chmod 600 $DIR/certs/*.key
HOOK
chmod +x /etc/letsencrypt/renewal-hooks/deploy/fitness.sh
certbot certonly --standalone --non-interactive --agree-tos --register-unsafely-without-email \
  --cert-name "$API_DOMAIN" -d "$API_DOMAIN" -d "$FILES_DOMAIN" \
  --pre-hook "sh -c 'cd $DIR && docker compose stop nginx || true'" \
  --post-hook "sh -c 'cd $DIR && docker compose start nginx || true'"
/etc/letsencrypt/renewal-hooks/deploy/fitness.sh
ls -l certs
