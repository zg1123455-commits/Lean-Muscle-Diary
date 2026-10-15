-- AI：服务商、场景路由、提示词模板（版本化）、调用日志（不存对话内容）
CREATE TABLE ai_provider (
  id                 BIGINT       NOT NULL PRIMARY KEY,
  name               VARCHAR(32)  NOT NULL,
  base_url           VARCHAR(255) NOT NULL,
  api_key_enc        VARCHAR(512) NULL COMMENT 'AES-GCM 加密',
  default_model      VARCHAR(64)  NOT NULL,
  enabled            TINYINT(1)   NOT NULL DEFAULT 0,
  timeout_ms         INT          NOT NULL DEFAULT 15000,
  price_per_m_tokens INT          NOT NULL DEFAULT 0 COMMENT '每百万 token 价格（分），用于费用估算',
  remark             VARCHAR(255) NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 服务商';

CREATE TABLE ai_scene (
  code                 VARCHAR(32)  NOT NULL PRIMARY KEY,
  name                 VARCHAR(32)  NOT NULL,
  provider_id          BIGINT       NULL,
  model                VARCHAR(64)  NULL COMMENT '为空用服务商默认模型',
  temperature          DOUBLE       NOT NULL DEFAULT 0.3,
  max_tokens           INT          NOT NULL DEFAULT 800,
  fallback_provider_id BIGINT       NULL,
  vision               TINYINT(1)   NOT NULL DEFAULT 0,
  max_input_chars      INT          NOT NULL DEFAULT 2000,
  enabled              TINYINT(1)   NOT NULL DEFAULT 1,
  updated_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 场景路由';

CREATE TABLE prompt_template (
  id            BIGINT      NOT NULL PRIMARY KEY,
  scene_code    VARCHAR(32) NOT NULL,
  version       INT         NOT NULL,
  system_prompt TEXT        NOT NULL,
  status        VARCHAR(16) NOT NULL COMMENT 'draft / active / archived',
  created_by    BIGINT      NULL,
  created_at    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_scene_ver (scene_code, version),
  KEY idx_scene_status (scene_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='提示词模板';

CREATE TABLE ai_call_log (
  id                BIGINT      NOT NULL PRIMARY KEY,
  user_id           BIGINT      NULL,
  scene             VARCHAR(32) NOT NULL,
  provider_id       BIGINT      NULL,
  model             VARCHAR(64) NULL,
  prompt_tokens     INT         NOT NULL DEFAULT 0,
  completion_tokens INT         NOT NULL DEFAULT 0,
  latency_ms        INT         NOT NULL DEFAULT 0,
  success           TINYINT(1)  NOT NULL,
  error             VARCHAR(64) NULL,
  created_at        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_created (created_at),
  KEY idx_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 调用日志（不含对话内容）';

-- 只用 DeepSeek（https://api.deepseek.com，OpenAI 兼容接口）。deepseek-flash 同时支持文字和图片。
-- Key 不写在脚本里：启动时从环境变量 DEEPSEEK_API_KEY 加密写入，或在后台「AI 服务配置」里填。
INSERT INTO ai_provider (id, name, base_url, default_model, enabled, timeout_ms, price_per_m_tokens, remark) VALUES
 (1, 'DeepSeek', 'https://api.deepseek.com', 'deepseek-flash', 0, 30000, 200, '默认：文字和图片识别都用 deepseek-flash');

INSERT INTO ai_scene (code, name, provider_id, model, temperature, max_tokens, fallback_provider_id, vision, max_input_chars) VALUES
 ('coach', '通用教练', 1, 'deepseek-flash', 0.3, 800, NULL, 0, 4000),
 ('chat', 'AI 对话', 1, 'deepseek-flash', 0.5, 500, NULL, 0, 4000),
 ('progression', '加重建议', 1, 'deepseek-flash', 0.2, 300, NULL, 0, 2000),
 ('meal_text', '饮食文字估算', 1, 'deepseek-flash', 0.2, 200, NULL, 0, 600),
 ('meal_voice', '语音饮食拆分', 1, 'deepseek-flash', 0.2, 500, NULL, 0, 800),
 ('meal_photo', '饮食识图', 1, 'deepseek-flash', 0.2, 500, NULL, 1, 800),
 ('meal_rec', '下一餐推荐', 1, 'deepseek-flash', 0.6, 600, NULL, 0, 2000),
 ('swap', '替代动作', 1, 'deepseek-flash', 0.4, 600, NULL, 0, 1500),
 ('report', '周期报告', 1, 'deepseek-flash', 0.3, 1200, NULL, 0, 6000),
 ('workout_review', '训练点评', 1, 'deepseek-flash', 0.3, 500, NULL, 0, 3000),
 ('ping', '连接测试', 1, 'deepseek-flash', 0, 20, NULL, 0, 100),
 ('general', '其他', 1, 'deepseek-flash', 0.3, 600, NULL, 0, 2000);

-- 提示词 v1：与原型 v12 里的提示词一致；后台可编辑新版本、对比、发布、回滚
SET @SYS = '你是用户的私人健身助手。原则：薄肌=有一定肌肉量+较低体脂；坚持渐进式超负荷（下次加重量，加不上就同重量多做次数）；大动作4–6次×3组，小动作8–12次×3–4组；蛋白质每天约等于体重斤数的克数；偏瘦小幅热量盈余，偏胖适度缺口；少加工糖。回答用中文，简洁、具体到数字，不说空话。';
SET @SAFE = '你不是医生：涉及疼痛、受伤、疾病、用药、孕期、心脏不适时不做诊断，明确建议就医。不推荐任何药物、激素或违禁补剂。';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status) VALUES
 (101, 'coach', 1, CONCAT(@SYS, ' ', @SAFE), 'active'),
 (102, 'chat', 1, CONCAT(@SYS, ' 你在和用户对话。用中文，简短具体，先给结论再给理由，不超过 200 字，不用 Markdown。', @SAFE, '与健身、饮食、作息无关的问题，礼貌地说明只回答这些。'), 'active'),
 (103, 'progression', 1, '你是力量训练教练，负责决定用户今天这个动作怎么进步。硬性规则：
1. 大动作始终保持每组 4–6 下、3 组；小动作 8–12 下。不要为了加重让次数掉到下限以下。
2. 不要求每次都加重。可选方式：加 1 kg、加 3 磅(1.36 kg)、加 5 磅(2.27 kg)、加 2.5 kg、重量不变加次数、重量不变加 1 组。加组在一个 4 周周期内最多 1–2 次。
3. 上肢推类（卧推、肩推）优先小幅加重（1 kg 或 3 磅）；下肢（深蹲、硬拉）可以 2.5 kg。
4. 上次没做满上限次数就不加重，先加次数。同一重量连续两次卡住，考虑减 5–10% 重新爬。
5. 睡眠少于 6 小时、自述很累、标记了不适、体检指标异常时，倾向保持或减量。
6. 目标是每组结束时还剩 1–2 下余力（RIR 1–2），不要建议做到力竭。
只能从给定选项中选一个。只输出 JSON：{"rec":"选项key","why":"一到两句理由，提到具体数字"}', 'active'),
 (104, 'meal_text', 1, '你是营养估算助手。只输出JSON：{"protein":克数,"kcal":千卡}，按中国常见份量估算。', 'active'),
 (105, 'meal_voice', 1, '你是营养估算助手，按中国常见份量估算。只输出 JSON，不要解释。', 'active'),
 (106, 'meal_photo', 1, '你是营养估算助手。识别照片里的饭菜，按中国常见份量估算。只输出 JSON，不要解释。照片里没有食物时输出 {"items":[]}。', 'active'),
 (107, 'meal_rec', 1, CONCAT(@SYS, ' 只输出JSON数组，3项：[{"name":"具体吃什么含克数","p":蛋白质克,"kcal":千卡,"why":"一句理由"}]。用中国家常或外卖能买到的。'), 'active'),
 (108, 'swap', 1, '你是健身教练。用户在健身房，当前动作的器械被占了。给 3 个替代动作：练同一部位、同样的动作模式，健身房常见，且不和今天计划里的其他动作重复。按用户上次的重量和次数换算起始重量（哑铃写每只手的重量，自重动作重量写 0），宁可偏轻，取 2.5 kg 的整数倍（哑铃 1 kg 或 2 kg 的整数倍）。只输出 JSON 数组：[{"name":"动作名","kg":数字,"reps":次数,"note":"每只手 / 自重 / 空","why":"一句话：为什么能替代、重量怎么算的，30 字内"}]', 'active'),
 (109, 'report', 1, CONCAT(@SYS, ' ', @SAFE, ' 报告最后不要写免责声明，界面会固定显示。'), 'active'),
 (110, 'workout_review', 1, CONCAT(@SYS, ' ', @SAFE), 'active'),
 (111, 'ping', 1, '你是连通性测试助手，只回复：连接成功', 'active'),
 (112, 'general', 1, CONCAT(@SYS, ' ', @SAFE), 'active');
