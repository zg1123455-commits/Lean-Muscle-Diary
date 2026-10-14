#!/usr/bin/env bash
# 每日备份：MySQL 全量导出 → gzip → 用 CRYPTO_KEY 之外的独立口令加密 → 存到 backups/，保留 14 天。
# crontab 示例：30 2 * * * cd /opt/fitness/deploy && ./backup.sh >> data/logs/backup.log 2>&1
# 备份文件应再同步到异地（另一台服务器或云存储），并每月做一次恢复演练。
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a
: "${BACKUP_PASSPHRASE:?请在 .env 里设置 BACKUP_PASSPHRASE（与 CRYPTO_KEY 不同）}"
mkdir -p backups
f="backups/fitness-$(date +%Y%m%d-%H%M%S).sql.gz.enc"
docker compose exec -T mysql sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --set-gtid-purged=OFF fitness' \
  | gzip -9 | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$f"
echo "$(date '+%F %T') 备份完成 $f $(du -h "$f" | cut -f1)"
find backups -name 'fitness-*.sql.gz.enc' -mtime +14 -delete
# 恢复：openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in <文件> | gunzip | docker compose exec -T mysql mysql -uroot -p"$DB_ROOT_PASSWORD" fitness
