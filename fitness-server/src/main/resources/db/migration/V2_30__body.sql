-- 每日身体数据（每人每天一行）
CREATE TABLE body_daily (
  id         BIGINT       NOT NULL PRIMARY KEY,
  user_id    BIGINT       NOT NULL,
  day        DATE         NOT NULL,
  weight     DECIMAL(5,2) NULL,
  bf         DECIMAL(4,1) NULL COMMENT '体脂率 %',
  steps      INT          NULL,
  sleep      DECIMAL(4,1) NULL COMMENT '小时',
  cardio     INT          NULL COMMENT '有氧分钟',
  waist      DECIMAL(5,1) NULL,
  chest      DECIMAL(5,1) NULL,
  arm        DECIMAL(5,1) NULL,
  neck       DECIMAL(5,1) NULL,
  hip        DECIMAL(5,1) NULL,
  water      INT          NULL COMMENT 'ml',
  energy     TINYINT      NULL COMMENT '0 很累 1 一般 2 好',
  supp       VARCHAR(255) NULL COMMENT 'JSON 补剂',
  pain       VARCHAR(255) NULL COMMENT 'JSON 不适部位',
  pain_level TINYINT      NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_day (user_id, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='每日身体数据';
