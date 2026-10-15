-- 站内公告（纯文本展示）
CREATE TABLE notice (
  id         BIGINT      NOT NULL PRIMARY KEY,
  title      VARCHAR(64) NOT NULL,
  content    TEXT        NOT NULL,
  pinned     TINYINT(1)  NOT NULL DEFAULT 0,
  start_at   DATETIME    NOT NULL,
  end_at     DATETIME    NULL,
  enabled    TINYINT(1)  NOT NULL DEFAULT 1,
  updated_by BIGINT      NULL,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_active (enabled, start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站内公告';
