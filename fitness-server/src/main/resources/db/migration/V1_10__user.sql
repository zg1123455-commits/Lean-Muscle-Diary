-- 小程序用户
CREATE TABLE app_user (
  id                    BIGINT       NOT NULL PRIMARY KEY,
  openid                VARCHAR(64)  NOT NULL,
  unionid               VARCHAR(64)  NULL,
  nickname              VARCHAR(32)  NULL,
  avatar_file_id        VARCHAR(20)  NULL,
  status                TINYINT      NOT NULL DEFAULT 0 COMMENT '0 正常 1 封禁 2 注销冷静期 3 已注销',
  last_login_at         DATETIME     NULL,
  deletion_requested_at DATETIME     NULL,
  created_at            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_openid (openid),
  KEY idx_status_del (status, deletion_requested_at),
  KEY idx_login (last_login_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序用户';
