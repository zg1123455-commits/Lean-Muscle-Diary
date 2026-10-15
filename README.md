# AI 健身助手

微信小程序 + Java 后端 + 管理后台。界面与 claude.ai/design 原型「健身助手 原型 v13」一致（v13 = v12 + 新版训练录入）。

```
design/                   设计稿（claude.ai/design 导出，只读；小程序界面由它生成）
miniapp/                  ① 微信小程序（开发者工具打开这个目录）
  project.config.json     开发者工具项目配置
  miniprogram/            ← 小程序代码（app.json 在这里）
    pages/app/            主页面（app.wxml / svg.wxs / gen.wxss 由工具生成，勿手改）
    proto/                logic.js 设计稿逻辑（生成）· app-logic.js 真机适配（手写）
    runtime/              原型运行时：React 外壳、浏览器 API 替身、颜色换算、数据桥接
    services/             网络层（callContainer、签名、登录、AI、上传）
    components/vnode/     渲染动画、相机等动态元素
  tools/                  dc2wxml.mjs 设计稿→小程序转换器、音效生成、冒烟测试
server/                   ② 后端服务（Maven 多模块，见下表；Dockerfile 独立成镜像）
admin/                    ③ 管理后台（React；Dockerfile = Nginx 静态页 + 转发 /admin/api 到后端，独立成镜像）
deploy/
  local/                  本地联调：start.sh、.env（不提交）、data/（本地文件和日志）
  cloudrun/               微信云托管：.env（本机密钥，不提交）
  selfhost/               自建服务器：docker-compose、Nginx、备份脚本
docs/                     测试记录
container.config.json     微信云托管·后端服务构建配置（目标目录 server/）
```

**AI 只用 DeepSeek**：默认模型 `deepseek-flash`（文字和图片识别都用它），可选 `deepseek-v4-pro`。Key 通过环境变量 `DEEPSEEK_API_KEY` 在启动时加密写入数据库，后台也能改；小程序「自带 Key」模式同样只能填 DeepSeek。

## 本地联调（后端 + 小程序 + 管理端）

需要本机的 MySQL 和 Redis。第一次运行时，把 `deploy/local/.env.example` 复制为 `.env`，填好数据库密码和 DeepSeek Key（`start.sh` 会自动复制，并生成本地密钥）。

```bash
deploy/local/start.sh                      # 后端 http://127.0.0.1:8080（首次自动建库建表）
cd admin && npm install && npm run dev     # 管理端 http://127.0.0.1:5173/admin/
```

- **小程序**：用微信开发者工具打开 `miniapp/` 目录，点「编译」。在模拟器里会自动请求本机后端（`miniapp/miniprogram/services/config.ts` 里的 `LOCAL_IN_DEVTOOLS`）；真机预览、体验版和正式版走云托管。
- **微信登录**：本地默认是模拟模式，每次登录都是同一个开发账号。要用真实微信登录，在 `.env` 里填 `WX_SECRET`，并把 `WX_MOCK` 改为 `false`。
- **文件**：存在 `deploy/local/data/files/`，下载地址由后端签名，10 分钟有效。
- **后台账号**：`admin`，初始密码是 `.env` 里的 `FIT_ADMIN_INIT_PASSWORD`，首次登录要改密码。
- **日志**：`deploy/local/data/logs/`。

## 小程序

界面不手写，而是从设计稿生成，保证和原型一模一样：

```bash
cd miniapp
npm install
npm run gen    # 设计稿 → pages/app/app.wxml、svg.wxs、gen.wxss、proto/logic.js
npm test       # 在 Node 里跑主流程冒烟测试（不需要微信开发者工具）
```

- `tools/dc2wxml.mjs`：模板逐节点转 WXML；内联 SVG 转成图片（随数据变化的在 WXS 里拼）；`oklch()` / `color-mix()` 按浏览器同样的算法换算成具体颜色；按压态转 `hover-class`。
- `proto/logic.js`：原型里的交互逻辑原样抽取。浏览器专用的部分（音效、导出文件、相机、录音）由 `runtime/shims.js` 提供小程序实现。
- `proto/app-logic.js`：把原型里「模拟」的部分换成真实实现，包括登录、隐私授权、AI（走后端）、相机拍照、网络状态、协议页、注销、记录同步、跨天重置。
- `proto/data.js`：真实数据仓库。设计稿写死的示例数据（进步曲线、体重曲线、个人纪录、周期总结、报告统计、常吃）都按用户自己的记录计算；新用户从空白开始。
- `services/records.ts`：训练、饮食、身体记录的离线队列。先存手机，有网就按顺序发给后端；服务端按客户端 ID 去重，重复发送不会多记。
- 设计稿更新后，重新导出到 `design/`，再执行 `npm run gen`。

用微信开发者工具打开 **`miniapp/` 目录**（AppID `wx62d08611fea002e6` 已配置）。小程序通过 `wx.cloud.callContainer` 调用云托管服务，不需要登记 request 域名；「自带 Key」模式直连 DeepSeek，需要把 `https://api.deepseek.com` 加入 request 合法域名。

## 后端

模块之间只通过各自的 `api` 包（接口、DTO、领域事件）通信，由 `fit-app` 里的 ArchUnit 测试强制检查。

| 模块 | 职责 |
|---|---|
| fit-common | 统一返回体、错误码、链路追踪、AES-GCM 加密、越权拦截（自动追加 user_id）、限流、领域事件 |
| fit-config | 系统参数、功能开关（灰度 / 白名单）、边界值；Redis 广播，修改即时生效 |
| fit-wx | code2session、access_token、文本内容安全 |
| fit-user | 账号、昵称头像、封禁、注销（7 天冷静期后删除数据） |
| fit-privacy | 协议版本、同意 / 撤回记录 |
| fit-auth | 微信登录、JWT + Redis 会话白名单、HMAC 签名防重放、限流 |
| fit-file | MinIO 私有桶、魔数校验、去 EXIF、10 分钟签名地址 |
| fit-ai | AI 网关：场景路由、服务端提示词（版本 / 回滚）、每日额度、全站熔断、故障切换、SSRF 防护 |
| fit-sync | 偏好设置云端快照（加密存储） |
| fit-training | 训练记录（每次训练、每一组），按客户端 ID 幂等 |
| fit-nutrition | 饮食记录 |
| fit-body | 每日身体数据（体重、围度、睡眠、步数、喝水、不适） |
| fit-notice | 站内公告 |
| fit-admin | 后台账号、RBAC 权限点、TOTP 二次验证、登录锁定、操作审计 |
| fit-app | 组装、Flyway 迁移、启动配置接口 |

```bash
cd server
mvn test                         # 单元测试 + 模块边界检查
mvn -pl fit-app -am package      # 打包 fit-app/target/fit-server.jar
```

本地运行需要 MySQL 8、Redis 7、MinIO，以及以下环境变量：`CRYPTO_KEY`、`JWT_SECRET`（都用 `openssl rand -base64 32` 生成）、`DB_PASSWORD`、`REDIS_PASSWORD`、`MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY`。dev 环境默认 `WX_MOCK=true`，不调用微信接口。

## 管理后台

```bash
cd admin && npm install && npm run dev    # http://localhost:5173/admin/ ，接口代理到 :8080
```

首次启动时，后端用 `FIT_ADMIN_INIT_PASSWORD` 创建 `admin` 账号；第一次登录必须修改密码，建议随后开启二次验证。

## 部署到微信云托管（当前方式）

后端和管理后台是**两个独立的云托管服务**，各自构建、各自发布，互不影响：

| 服务 | 目录 | 端口 | 配置 | 说明 |
|---|---|---|---|---|
| 后端 `springboot-vbqm` | `server/` | 8080 | 根目录 `container.config.json` | 固定 1 个实例 |
| 管理后台（新建，如 `fit-admin`） | `admin/` | 80 | `admin/container.config.json` | 0–1 个实例，没人用时不计费 |

- 键值存储用进程内实现（`fit.kv=memory`），所以后端只能跑单实例。要扩容到多实例，先买腾讯云 Redis，再把环境变量 `FIT_KV` 设为 `redis`，并配置 `REDIS_HOST` / `REDIS_PASSWORD`。
- 文件存在云托管对象存储：小程序用 `wx.cloud.uploadFile` 直传，后端用开放接口读取和删除。
- 数据库连接信息由云托管注入（`MYSQL_ADDRESS` / `MYSQL_USERNAME` / `MYSQL_PASSWORD`）；`fitness` 库首次启动时自动创建，表结构由 Flyway 迁移。

**后端服务**（`springboot-vbqm`）：

1. **服务设置 → 环境变量**：把本机 `deploy/cloudrun/.env` 里的 `CRYPTO_KEY`、`JWT_SECRET`、`FIT_ADMIN_INIT_PASSWORD`、`DEEPSEEK_API_KEY` 填进去，再补上 `WX_APPID`、`WX_SECRET`。
2. **云托管 → 开放接口服务**：开启，并在「微信令牌权限配置」里加入 `/tcb/batchdownloadfile`、`/tcb/batchdeletefile`、`/wxa/msg_sec_check`。
3. **对象存储 → 权限设置**：选「仅创建者可读写」。
4. **版本管理 → 新建版本**：代码仓库 GitHub `Lean-Muscle-Diary`，分支 `main`，**目标目录 `server`**，Dockerfile 名 `Dockerfile`，端口 `8080`。

**管理后台服务**：

1. **新建服务**（如 `fit-admin`）→ 版本管理 → 新建版本：同一个仓库和分支，**目标目录 `admin`**，Dockerfile 名 `Dockerfile`，端口 `80`。
2. **环境变量** `BACKEND_URL` = 后端服务的公网域名，如 `https://springboot-vbqm-328634-10-1506646169.sh.run.tcloudbase.com`（末尾不要加 `/`）。
3. 发布后访问 `https://<管理后台公网域名>/admin/` 登录，用户名 `admin`，初始密码是 `FIT_ADMIN_INIT_PASSWORD`。

本机验证镜像：

```bash
docker build -t fit-server server
docker build -t fit-admin admin
docker run -p 8090:80 -e BACKEND_URL=http://host.docker.internal:8080 fit-admin   # http://localhost:8090/admin/
```

小程序的环境 ID 和服务名在 `miniapp/miniprogram/services/config.ts` 的 `cloud` 字段。

## 自建服务器部署（Docker Compose）

```bash
cd deploy/selfhost
cp .env.example .env    # 填写全部密钥
# 证书放到 certs/{API_DOMAIN}.pem/.key 和 certs/{FILES_DOMAIN}.pem/.key
docker compose --env-file .env up -d --build
```

对外只暴露 Nginx 的 443 端口（80 端口跳转到 443），其余服务都在内部网络。数据库表结构由 Flyway 在启动时迁移。每日备份见 `deploy/selfhost/backup.sh`。
