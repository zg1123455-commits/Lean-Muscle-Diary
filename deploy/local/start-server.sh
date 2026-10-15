#!/usr/bin/env bash
# 本机启动后端（fitness-server）：用本机 MySQL + Redis，文件存 deploy/local/data/files，接口 http://127.0.0.1:8080
# 用法：deploy/local/start-server.sh            先编译再启动
#       deploy/local/start-server.sh --no-build 直接启动上次编译的包
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
ENV="$HERE/.env"
[ -f "$ENV" ] || cp "$HERE/.env.example" "$ENV"
# 首次运行生成本地密钥
grep -q '^CRYPTO_KEY=.\+' "$ENV" || sed -i '' "s#^CRYPTO_KEY=.*#CRYPTO_KEY=$(openssl rand -base64 32)#" "$ENV"
grep -q '^JWT_SECRET=.\+' "$ENV" || sed -i '' "s#^JWT_SECRET=.*#JWT_SECRET=$(openssl rand -base64 48)#" "$ENV"
set -a; source "$ENV"; set +a
: "${DB_PASSWORD:?请在 deploy/local/.env 填 DB_PASSWORD（本机 MySQL 密码）}"
# 项目用 Java 17 编译运行（Lombok 不支持更新的 JDK 编译）
if [ -x /usr/libexec/java_home ] && J17=$(/usr/libexec/java_home -v 17 2>/dev/null); then export JAVA_HOME="$J17"; fi
JAVA="${JAVA_HOME:+$JAVA_HOME/bin/}java"

if [ "${1:-}" != "--no-build" ]; then
  echo "▶ 编译后端…"
  (cd "$ROOT/fitness-server" && mvn -q -B -DskipTests package)
fi
mkdir -p "$HERE/data/files" "$HERE/data/logs"
export SPRING_PROFILES_ACTIVE=dev FIT_STORAGE=local FIT_LOCAL_STORAGE_DIR="$HERE/data/files" LOG_DIR="$HERE/data/logs"
echo "▶ 启动后端 http://127.0.0.1:8080 （Ctrl+C 停止；日志也写到 deploy/local/data/logs/；接口文档 /swagger-ui.html）"
exec "$JAVA" -jar "$ROOT/fitness-server/target/fitness-server.jar"
