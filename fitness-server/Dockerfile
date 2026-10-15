# 后端镜像（构建上下文是 fitness-server/ 目录）：
#   docker build -t fitness-server fitness-server
# 多阶段：Maven 编译（国内镜像源）→ JRE 运行（非 root 用户）
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY settings.xml /root/.m2/settings.xml
COPY pom.xml .
RUN mvn -B -q dependency:go-offline || true
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:17-jre
RUN groupadd -r fit && useradd -r -g fit fit && mkdir -p /app/logs && chown -R fit:fit /app
WORKDIR /app
COPY --from=build /src/target/fitness-server.jar app.jar
USER fit
ENV TZ=Asia/Shanghai SPRING_PROFILES_ACTIVE=prod PORT=8080 LOG_DIR=/app/logs \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -Duser.timezone=Asia/Shanghai -Djava.security.egd=file:/dev/./urandom"
# 8080 业务接口（经 Nginx 对外），8081 健康检查和监控（只在容器网络内）
EXPOSE 8080 8081
HEALTHCHECK --interval=30s --timeout=3s --start-period=60s CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8081 && printf "GET /actuator/health/readiness HTTP/1.0\r\n\r\n" >&3 && grep -q UP <&3'
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
