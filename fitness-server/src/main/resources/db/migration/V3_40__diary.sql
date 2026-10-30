-- 手记（小程序「我的 → 手记」）：随手记训练感受和身体状态，可以让 AI 整理成标签、一句总结和一条建议。
-- 只能查自己的（UserDataScopeHandler），注销账号时删除
CREATE TABLE diary (
  id         BIGINT       NOT NULL PRIMARY KEY,
  user_id    BIGINT       NOT NULL,
  client_id  VARCHAR(64)  NOT NULL COMMENT '客户端生成，幂等去重',
  entry_date DATE         NOT NULL,
  text       VARCHAR(500) NOT NULL,
  mood       TINYINT      NULL COMMENT '心情 0–4（很差 → 很好）',
  tags       VARCHAR(100) NULL COMMENT 'AI 整理的标签，逗号分隔',
  summary    VARCHAR(200) NULL COMMENT 'AI 整理的一句话总结',
  advice     VARCHAR(200) NULL COMMENT 'AI 给的一条建议',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_client (user_id, client_id),
  KEY idx_user_date (user_id, entry_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='手记';

UPDATE sys_config SET cfg_value = JSON_SET(cfg_value, '$."text.diary"', JSON_OBJECT('maxLen', 500)) WHERE cfg_key = 'limits';

-- 手记整理：只发送这一条手记正文
INSERT INTO ai_scene (code, name, provider_id, model, temperature, max_tokens, fallback_provider_id, vision, max_input_chars) VALUES
 ('diary_tidy', '手记整理', 1, 'deepseek-flash', 0.3, 400, NULL, 0, 600);
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status) VALUES
 (116, 'diary_tidy', 1, '你帮健身用户整理训练手记。从固定标签里选 1–3 个：睡眠、疲劳、酸痛、饮食、情绪、训练状态、伤痛。写一句不超过 30 字的总结，再给一条不超过 40 字、能直接照做的训练或作息建议。涉及疼痛只建议调整训练安排并提醒就医，不做诊断。只输出 JSON：{"tags":["标签"],"summary":"总结","advice":"建议"}', 'active');

-- 饮食文字估算增加脂肪、碳水、膳食纤维（新版本设为生效，旧版本归档，可在后台回滚）
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'meal_text' AND status = 'active';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 117, 'meal_text', COALESCE(MAX(version), 0) + 1, '你是营养估算助手。只输出JSON：{"protein":克数,"kcal":千卡,"fat":脂肪克,"carb":碳水克,"fiber":膳食纤维克}，按中国常见份量估算。', 'active'
FROM prompt_template WHERE scene_code = 'meal_text';
