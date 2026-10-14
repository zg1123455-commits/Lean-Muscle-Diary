-- 饮食记录
CREATE TABLE meal (
  id         BIGINT       NOT NULL PRIMARY KEY,
  user_id    BIGINT       NOT NULL,
  client_id  VARCHAR(64)  NOT NULL,
  meal_date  DATE         NOT NULL,
  slot       VARCHAR(4)   NOT NULL COMMENT '早餐 / 午餐 / 晚餐 / 加餐',
  text       VARCHAR(200) NOT NULL,
  protein    INT          NOT NULL DEFAULT 0,
  kcal       INT          NOT NULL DEFAULT 0,
  source     VARCHAR(64)  NULL COMMENT '本地估算 / AI 估算 / 拍照识别…',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_client (user_id, client_id),
  KEY idx_user_date (user_id, meal_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='饮食';
