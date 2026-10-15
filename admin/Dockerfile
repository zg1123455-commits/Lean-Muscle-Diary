# 管理后台镜像：Nginx 托管静态页，/admin/api/ 转发到 BACKEND_URL（后端服务地址）
# 构建上下文是 admin/ 目录：
#   docker build -t fit-admin admin
#   docker run -p 8090:80 -e BACKEND_URL=http://host.docker.internal:8080 fit-admin   → http://localhost:8090/admin/
FROM node:20.18-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm config set registry https://registry.npmmirror.com && npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# 启动时 envsubst 把模板里的 ${BACKEND_URL} 换成实际值
ENV BACKEND_URL=http://fit-server:8080 NGINX_ENVSUBST_FILTER=^BACKEND_URL$
COPY --from=build /src/dist /usr/share/nginx/html/admin
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
EXPOSE 80
