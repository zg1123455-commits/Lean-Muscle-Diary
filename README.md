# AI 健身助手

微信小程序 + Java 后端 + 管理后台，部署在自己的云服务器上（Docker Compose）。

## 目录

```
fitness-miniapp/          ① 微信小程序（原生 + TypeScript，标准多页面）—— 开发者工具打开这个目录
  miniprogram/
    app.ts / app.json     入口、20 个页面、自定义底部导航
    pages/<页面>/index.*  每个页面一个目录（ts / wxml / wxss / json）
    components/           公共组件（导航栏、弹层、数字键盘、折线图、周期总结…）
    custom-tab-bar/       底部导航
    store/                全局状态（state 结构、记录仓库 records、共用操作 actions）
    services/             网络与业务服务（请求签名、登录、AI、记录同步、备份导出）
    utils/                纯函数（日期、格式、营养、训练、连续周、图表…）
    styles/               设计令牌、通用样式、动画
  test/                   单元测试（npm test）
fitness-server/           ② 后端服务（Spring Boot 3 / Java 17，单模块三层架构）
  src/main/java/com/leanmuscle/fitness/
    controller/app        小程序接口 /api/**
    controller/admin      管理后台接口 /admin/api/**
    service(+impl)        业务逻辑
    mapper / entity       数据访问（MyBatis-Plus）
    dto / vo              入参 / 出参
    client                外部服务（微信、DeepSeek、MinIO / 本地文件）
    security / config / common
  src/main/resources/db/migration   Flyway 建表脚本
fitness-admin/            ③ 管理后台（React 18 + Vite + Ant Design）
  src/api  src/pages  src/router  src/layouts  src/store
deploy/                   部署
  docker-compose.yml      mysql、redis、minio、fitness-server、fitness-admin、nginx
  nginx/templates/        HTTPS、限流、只开放必要路径
  .env.example            服务器上复制成 .env 填写（.env 不提交）
  backup.sh               每日加密备份数据库
  local/start-server.sh   本机开发：用本机 MySQL + Redis 启动后端
docs/                     上线步骤、测试记录
design/                   设计稿原件（只读）
```

## 本机开发

需要：JDK 17、Maven、Node 18+、本机 MySQL 8 和 Redis、微信开发者工具。

```bash
deploy/local/start-server.sh                   # 后端 http://127.0.0.1:8080（首次会生成 deploy/local/.env，填 DB_PASSWORD）
cd fitness-admin && npm install && npm run dev # 管理后台 http://127.0.0.1:5173/admin/
```

- **小程序**：微信开发者工具「导入项目」选 `fitness-miniapp/` 目录（AppID `wx0e7326e38586ddcc`）。模拟器里自动请求本机后端（`services/config.ts` 的 `LOCAL_IN_DEVTOOLS`）。
- 后端必须用 JDK 17 编译（Lombok 不支持更新的 JDK）：`JAVA_HOME=$(/usr/libexec/java_home -v 17) mvn package`。

### 测试

```bash
cd fitness-server && mvn test            # 单测 + ArchUnit 分层检查
cd fitness-miniapp && npm test           # 小程序纯逻辑单测
cd fitness-miniapp && npm run typecheck  # TypeScript 类型检查
cd fitness-admin && npm run build        # 管理后台类型检查 + 构建
```

## 部署到自己的服务器

详见 [docs/小程序发布上线方案.md](docs/小程序发布上线方案.md)。简要：

```bash
cd deploy
cp .env.example .env        # 填域名、数据库 / Redis / MinIO 密码、CRYPTO_KEY、JWT_SECRET、DeepSeek Key、AppID/Secret
# 证书放 deploy/certs/<域名>.pem 和 <域名>.key（API 域名、文件域名各一套）
docker compose up -d --build
```

上线前把 `fitness-miniapp/miniprogram/services/config.ts` 里的 `SERVER_URL` 改成你的 API 域名，并在小程序后台登记服务器域名。

## AI

只用 DeepSeek（`https://api.deepseek.com`，文字和图片都用 `deepseek-flash`）。Key 只放在服务器 `.env` 或后台「AI 服务配置」里，**不要写进代码或提交到仓库**。
