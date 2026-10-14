# 微信云托管构建入口（仓库根目录）：管理后台静态页 + 后端打成一个镜像、一个服务
# 构建上下文是仓库根目录。本地验证：
#   docker build -f deploy/cloudrun/Dockerfile -t fit-cloudrun .
#   docker run -p 8080:8080 --env-file deploy/cloudrun/.env -e MYSQL_ADDRESS=host.docker.internal:3306 -e MYSQL_USERNAME=root -e MYSQL_PASSWORD=*** fit-cloudrun

# 1. 管理后台
FROM node:20.18-alpine AS admin
WORKDIR /admin
COPY admin/package.json admin/package-lock.json ./
RUN npm config set registry https://registry.npmmirror.com && npm ci --no-audit --no-fund
COPY admin/ ./
RUN npm run build

# 2. 后端（Maven 用腾讯云镜像，云托管构建机在国内）
FROM maven:3.9.9-eclipse-temurin-17 AS server
WORKDIR /src
COPY server/settings.xml /root/.m2/settings.xml
COPY server/ ./
COPY --from=admin /admin/dist/ fit-app/src/main/resources/static/admin/
RUN mvn -B -q package -DskipTests -pl fit-app -am

# 3. 运行（非 root；云托管服务端口 8080，见 container.config.json）
FROM eclipse-temurin:17-jre
RUN groupadd -r fit && useradd -r -g fit fit && mkdir -p /app/logs && chown -R fit:fit /app
WORKDIR /app
COPY --from=server /src/fit-app/target/fit-server.jar app.jar
USER fit
ENV TZ=Asia/Shanghai SPRING_PROFILES_ACTIVE=cloudrun PORT=8080 LOG_DIR=/app/logs \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -Duser.timezone=Asia/Shanghai -Djava.security.egd=file:/dev/./urandom"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
