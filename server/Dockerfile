# 后端服务镜像（只含后端；管理后台是 admin/ 下的独立镜像）
# 构建上下文是 server/ 目录：
#   docker build -t fit-server server
#   docker run -p 8080:8080 --env-file deploy/cloudrun/.env -e MYSQL_ADDRESS=host.docker.internal:3306 -e MYSQL_USERNAME=root -e MYSQL_PASSWORD=*** fit-server

# 1. 编译（Maven 用腾讯云镜像，云托管构建机在国内）
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY settings.xml /root/.m2/settings.xml
COPY . .
RUN mvn -B -q package -DskipTests -pl fit-app -am

# 2. 运行（非 root；业务端口 8080，监控端口 8081 不对外）
FROM eclipse-temurin:17-jre
RUN groupadd -r fit && useradd -r -g fit fit && mkdir -p /app/logs && chown -R fit:fit /app
WORKDIR /app
COPY --from=build /src/fit-app/target/fit-server.jar app.jar
USER fit
ENV TZ=Asia/Shanghai SPRING_PROFILES_ACTIVE=cloudrun PORT=8080 LOG_DIR=/app/logs \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -Duser.timezone=Asia/Shanghai -Djava.security.egd=file:/dev/./urandom"
EXPOSE 8080 8081
HEALTHCHECK --interval=30s --timeout=3s --start-period=60s CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8081 && printf "GET /actuator/health/readiness HTTP/1.0\r\n\r\n" >&3 && grep -q UP <&3'
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
