-- 配置中心：系统参数、功能开关
CREATE TABLE sys_config (
  cfg_key     VARCHAR(64)  NOT NULL PRIMARY KEY,
  cfg_value   MEDIUMTEXT   NOT NULL COMMENT 'JSON',
  remark      VARCHAR(255) NULL,
  updated_by  BIGINT       NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统参数';

CREATE TABLE feature_flag (
  code            VARCHAR(32)  NOT NULL PRIMARY KEY,
  name            VARCHAR(64)  NOT NULL,
  enabled         TINYINT(1)   NOT NULL DEFAULT 1,
  rollout_percent INT          NOT NULL DEFAULT 100,
  whitelist       TEXT         NULL COMMENT 'JSON 用户 ID 数组',
  remark          VARCHAR(255) NULL,
  updated_by      BIGINT       NULL,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='功能开关';

-- 小程序「功能开关」页里的可选功能（与设计稿 FEATS 一一对应），后台可远程关闭
INSERT INTO feature_flag (code, name, enabled, rollout_percent, remark) VALUES
 ('diet', '饮食记录', 1, 100, '关闭后隐藏「饮食」标签和首页饮食卡片'),
 ('quick', '快速记录', 1, 100, '首页体重、睡眠、步数、补剂'),
 ('photo', '身体变化', 1, 100, '围度和照片对比'),
 ('pr', '个人纪录', 1, 100, NULL),
 ('game', '积分与连续打卡', 1, 100, NULL),
 ('cycle', '周期总结', 1, 100, NULL),
 ('report', 'AI 分析报告', 1, 100, NULL),
 ('chat', 'AI 对话', 1, 100, NULL);

-- 边界值（前后端共用）：数值范围、文本长度、文件大小
INSERT INTO sys_config (cfg_key, cfg_value, remark) VALUES
 ('limits', '{
   "body.weight": {"min": 20, "max": 300, "step": 0.1},
   "body.bf": {"min": 2, "max": 70, "step": 0.1},
   "body.sleep": {"min": 0, "max": 24, "step": 0.5},
   "body.steps": {"min": 0, "max": 100000},
   "body.cardio": {"min": 0, "max": 600},
   "body.waist": {"min": 30, "max": 250},
   "body.chest": {"min": 30, "max": 250},
   "body.arm": {"min": 10, "max": 80},
   "body.water": {"min": 0, "max": 10000},
   "profile.height": {"min": 100, "max": 250},
   "profile.age": {"min": 14, "max": 100},
   "workout.weight": {"min": 0, "max": 500, "step": 0.5},
   "workout.reps": {"min": 1, "max": 100},
   "workout.sets": {"min": 1, "max": 20},
   "text.nickname": {"maxLen": 16},
   "text.chat": {"maxLen": 500},
   "text.meal": {"maxLen": 200},
   "text.aiContext": {"maxLen": 1500},
   "ai.messages": {"max": 14},
   "file.avatar": {"maxBytes": 2097152},
   "file.ai": {"maxBytes": 5242880},
   "file.health": {"maxBytes": 10485760},
   "sync.snapshot": {"maxBytes": 2097152}
 }', '边界值：小程序启动时下发，后端始终二次校验'),
 ('ai.dailyFree', '20', '内置 AI 每人每天免费次数'),
 ('ai.dailyTokenCap', '5000000', '全站每天 token 上限，超过后内置 AI 暂停并告警'),
 ('ai.contentCheck', 'true', 'AI 对话、饮食文字是否走微信内容安全检测'),
 ('rate.api', '{"perMinute": 120}', '每个用户每分钟接口次数上限'),
 ('rate.ai', '{"perMinute": 6}', '每个用户每分钟 AI 次数上限'),
 ('rate.ip', '{"perMinute": 300}', '每个 IP 每分钟接口次数上限'),
 ('client.props', '{"weightStep": "2.5", "restPreset": "大动作 3 分 / 小动作 90 秒"}', '小程序默认参数'),
 ('client.fontUrl', '""', 'Inter 字体地址（需登记为 downloadFile 合法域名），留空用系统字体'),
 ('client.tipImages', '{}', '动作示意图：{"平板卧推": "https://..."}'),
 ('deletion.coolingDays', '7', '注销冷静期（天）');
