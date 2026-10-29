# 薄肌日记（AI 健身助手）

微信小程序 + Java 后端 + 管理后台，部署在自己的云服务器上（Docker Compose）。

## 线上地址

| 用途 | 地址 |
|---|---|
| 小程序接口 | `https://api.bojiriji.cn/api/` |
| 管理后台 | `https://api.bojiriji.cn/admin/` |
| 日志查看（Dozzle，需登录） | `https://api.bojiriji.cn/logs/` |
| 文件下载（签名地址，10 分钟有效） | `https://files.bojiriji.cn` |
| 官网 / 隐私政策 / 用户协议 | `https://bojiriji.cn`、`/privacy`、`/terms` |

- 服务器：腾讯云轻量 `124.220.41.157`（Ubuntu 26.04），代码在 `/opt/fitness`，用 SSH 密钥 `~/.ssh/fitness_tencent` 登录。
- 小程序 AppID：`wx0e7326e38586ddcc`。小程序后台登记的服务器域名：request / uploadFile 为 `https://api.bojiriji.cn`，downloadFile 为 `https://files.bojiriji.cn`（用「自带 Key」时 request 再加 `https://api.deepseek.com`）。

## 功能

- **登录**：首次打开是登录页（协议勾选框默认不勾），「微信一键登录」同时完成微信隐私授权；「我的」页可退出 / 重新登录，退出后不再自动登录。
- **今天**：训练、蛋白质、步数三环；打卡；微信运动步数（点「步数」授权，之后自动同步）。
- **训练**：按计划录入每组；加重建议按器械真实档位（杠铃 +2.5、哑铃 10 kg 以下 1 kg / 以上 2.5 kg、器械 5、绳索 2.5，跳幅大时先加次数，见 `utils/equipment.ts`）。
- **相册与日历**：拍的饭菜自动存相册（「我的 → 提醒与日历」可关）；身体照片可「下载照片」或长按保存；训练计划可加到手机日历（首页问一次，之后在「提醒与日历」里加）。
- **拍照**：小程序内相机页 `pages/camera`（页面里直接取景，可连拍、翻转、补光、从相册选），所有拍照入口都走 `pickImages`。
- **饮食**：拍照识别、照搬昨天、说一句（按住说话，微信「同声传译」插件转文字；也可打字；一句话拆成多条、分餐次）、手动输入、AI 推荐。
- **进步**：动作曲线、个人纪录、身体数据、身体照片（只存手机）、AI 分析报告。
- **我的**：公告栏、分享给朋友、目标、训练计划、体检报告（AI 识图，原图读完即删）、功能开关（含「精简：只留训练和打卡」）、数据导出 / 注销、AI 服务。
- **AI**：只用 DeepSeek。AI 只读取当前登录用户自己的云端记录（服务端按 Token 里的用户 ID 查询）。

## 管理后台能配置的

| 菜单 | 内容 |
|---|---|
| 通知公告 | 发布 / 置顶 / 定时上下线，小程序「我的」页公告栏显示 |
| 系统参数与边界值 | 各项边界值；`client.share` 分享卡片标题和图片；`ai.dailyFree` 每日免费次数等 |
| 功能开关 | 远程停用某个功能 |
| AI 服务配置 | 服务商、模型、各场景提示词（版本、发布、回滚） |
| 隐私与协议 | 协议版本、隐私政策和用户协议网页地址 |
| 用户管理 / 文件管理 / 审计日志 / 管理员与角色 | — |

首次登录账号 `admin`，初始密码见服务器 `deploy/.env` 的 `FIT_ADMIN_INIT_PASSWORD`，登录后强制修改。

## 目录

```
fitness-miniapp/          ① 微信小程序（原生 + TypeScript，标准多页面）—— 开发者工具打开这个目录
  miniprogram/
    app.ts / app.json     入口、20 个页面、自定义底部导航
    pages/<页面>/index.*  每个页面一个目录（ts / wxml / wxss / json）
    components/           公共组件（导航栏、弹层、数字键盘、折线图、拍餐识别…）
    custom-tab-bar/       底部导航
    store/                全局状态（state 结构、记录仓库 records、共用操作 actions、打卡 checkin）
    services/             网络与业务服务（请求签名、登录、AI、记录同步、微信运动、备份导出）
    utils/                纯函数（日期、格式、营养、训练、器械档位、连续周、图表…）
    assets/               图标 logo.png、分享图 share.jpg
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
  src/main/resources/db/migration   Flyway 迁移脚本（已上线的不能改，只能新增）
fitness-admin/            ③ 管理后台（React 18 + Vite + Ant Design）
deploy/                   部署
  docker-compose.yml      mysql、redis、minio、fitness-server、fitness-admin、nginx、dozzle
  nginx/templates/        HTTPS、限流、只开放必要路径（改完要 restart nginx 才生效）
  .env.example            服务器上复制成 .env 填写（.env 不提交）
  cert.sh                 申请 / 续期 Let's Encrypt 证书
  backup.sh               加密备份数据库
  site/                   官网静态页（python3 deploy/site/build.py 生成；隐私政策正文来自 docs/隐私保护指引-补充文档.txt）
  site-cert.sh            安装腾讯云 SSL 证书（Nginx 格式 zip）到官网域名
  local/start-server.sh   本机开发：用本机 MySQL + Redis 启动后端
docs/                     上线方案、测试记录、隐私保护指引补充文档
design/                   设计稿原件（只读）
```

## 本机开发

需要：JDK 17、Maven、Node 18+、MySQL 8（Homebrew 版，3306）、Redis、微信开发者工具。

```bash
deploy/local/start-server.sh                   # 后端 http://127.0.0.1:8080（首次会生成 deploy/local/.env，填 DB_PASSWORD）
cd fitness-admin && npm install && npm run dev # 管理后台 http://127.0.0.1:5173/admin/
```

- **小程序**：微信开发者工具「导入项目」选 `fitness-miniapp/`。模拟器默认连本机后端，想连线上改 `services/config.ts` 的 `LOCAL_IN_DEVTOOLS = false`；真机 / 体验版 / 正式版始终连 `SERVER_URL`。
- 本机后端 `WX_MOCK=false` 时走真实微信登录（需要 `deploy/local/.env` 里的 AppSecret）。
- 后端必须用 JDK 17 编译（Lombok 不支持更新的 JDK）。
- 命令行往本机 MySQL 写中文要加 `--default-character-set=utf8mb4`。

### 测试

```bash
cd fitness-server && mvn test            # 单测 + ArchUnit 分层检查
cd fitness-miniapp && npm test           # 小程序纯逻辑单测
cd fitness-miniapp && npm run typecheck  # TypeScript 类型检查
cd fitness-admin && npm run build        # 管理后台类型检查 + 构建
```

测试记录见 [docs/test-report.md](docs/test-report.md)。

## 部署

首次部署详见 [docs/小程序发布上线方案.md](docs/小程序发布上线方案.md)。简要：

```bash
cd /opt/fitness/deploy
cp .env.example .env        # 填域名、数据库 / Redis / MinIO 密码、CRYPTO_KEY、JWT_SECRET、DeepSeek Key、AppID/Secret、DOZZLE_PASSWORD
./cert.sh                   # 申请 HTTPS 证书（api 和 files 两个域名，自动续期）
docker compose --env-file .env up -d --build
```

### 更新后端和管理后台

在本机仓库根目录执行（只重建后端和管理后台，数据库和文件不受影响；数据库迁移在后端启动时自动执行）：

```bash
COPYFILE_DISABLE=1 tar czf - --no-xattrs --exclude=target --exclude=logs --exclude=node_modules --exclude=dist fitness-server fitness-admin | ssh -i ~/.ssh/fitness_tencent root@124.220.41.157 'cd /opt/fitness && rm -rf .new && mkdir .new && tar xzf - -C .new && for d in fitness-server fitness-admin; do rm -rf $d && mv .new/$d $d; done && cd deploy && docker compose --env-file .env up -d --build fitness-server fitness-admin'
```

### 发布小程序

开发者工具「上传」→ 小程序后台「版本管理」设为体验版并在手机上测 → 提交审核 → 发布。用到的隐私信息（摄像头、麦克风、选中的照片、文件、头像昵称、微信运动步数，以及「微信同声传译」插件）要在小程序后台的隐私保护指引里声明，补充文档见 `docs/隐私保护指引-补充文档.txt`。

### 运维

- 日志：`https://api.bojiriji.cn/logs/`（用户名 `admin`，密码见 `.env` 的 `DOZZLE_PASSWORD`），每个容器保留约 150 MB。
- 备份：`deploy/backup.sh`，建议在服务器上加 crontab 每天执行，备份文件再同步到异地。
- `CRYPTO_KEY` 一旦使用不能更换，`.env` 要另外备份。

## AI

只用 DeepSeek（`https://api.deepseek.com`，文字和图片都用 `deepseek-flash`）。Key 只放在服务器 `.env` 或后台「AI 服务配置」里，**不要写进代码或提交到仓库**。
