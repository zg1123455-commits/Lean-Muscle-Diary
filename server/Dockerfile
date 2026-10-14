# 多阶段构建：maven 编译 → JRE 运行（非 root 用户）
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
COPY fit-common/pom.xml fit-common/
COPY fit-config/pom.xml fit-config/
COPY fit-wx/pom.xml fit-wx/
COPY fit-user/pom.xml fit-user/
COPY fit-privacy/pom.xml fit-privacy/
COPY fit-auth/pom.xml fit-auth/
COPY fit-file/pom.xml fit-file/
COPY fit-ai/pom.xml fit-ai/
COPY fit-sync/pom.xml fit-sync/
COPY fit-notice/pom.xml fit-notice/
COPY fit-admin/pom.xml fit-admin/
COPY fit-app/pom.xml fit-app/
RUN mvn -B -q dependency:go-offline -DexcludeReactor=true || true
COPY . .
RUN mvn -B -q package -DskipTests=${SKIP_TESTS:-false}

FROM eclipse-temurin:17-jre
RUN groupadd -r fit && useradd -r -g fit fit && mkdir -p /app/logs && chown -R fit:fit /app
WORKDIR /app
COPY --from=build /src/fit-app/target/fit-server.jar app.jar
USER fit
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom" LOG_DIR=/app/logs
EXPOSE 8080 8081
HEALTHCHECK --interval=30s --timeout=3s --start-period=60s CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8081 && printf "GET /actuator/health/readiness HTTP/1.0\r\n\r\n" >&3 && grep -q UP <&3' 
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
