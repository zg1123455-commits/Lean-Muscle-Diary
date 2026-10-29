#!/usr/bin/env bash
# 官网证书：腾讯云 SSL 控制台「我的证书 → 下载 → Nginx」得到的 zip，传到服务器后在 deploy/ 目录执行：
#   ./site-cert.sh /root/bojiriji.cn_nginx.zip
# 解压出 *_bundle.crt / *.key，复制成 certs/{SITE_DOMAIN}.pem / .key 并重启 nginx。证书到期前在腾讯云续费 / 重新签发后再执行一次。
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a
ZIP=${1:?用法：./site-cert.sh 证书zip路径}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
unzip -q -o "$ZIP" -d "$TMP"
CRT=$(find "$TMP" -name '*_bundle.crt' -o -name '*_bundle.pem' | head -1)
KEY=$(find "$TMP" -name '*.key' | head -1)
[ -n "$CRT" ] && [ -n "$KEY" ] || { echo "压缩包里没找到 *_bundle.crt 和 *.key，请下载 Nginx 格式"; exit 1; }
openssl x509 -in "$CRT" -noout -subject -enddate
openssl x509 -in "$CRT" -noout -text | grep -q "DNS:$SITE_DOMAIN" || { echo "证书不包含 $SITE_DOMAIN"; exit 1; }
install -m 644 "$CRT" "certs/$SITE_DOMAIN.pem"
install -m 600 "$KEY" "certs/$SITE_DOMAIN.key"
docker compose --env-file .env up -d nginx
docker compose --env-file .env restart nginx
echo "已安装 $SITE_DOMAIN 证书并重启 nginx"
