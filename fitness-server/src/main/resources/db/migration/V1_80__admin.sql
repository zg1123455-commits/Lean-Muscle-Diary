-- 后台账号、角色、审计日志。初始超级管理员由环境变量 FIT_ADMIN_INIT_PASSWORD 在首次启动时创建（不写死在脚本里）
CREATE TABLE admin_user (
  id              BIGINT       NOT NULL PRIMARY KEY,
  username        VARCHAR(32)  NOT NULL,
  display_name    VARCHAR(32)  NULL,
  password_hash   VARCHAR(100) NOT NULL COMMENT 'BCrypt',
  totp_secret_enc VARCHAR(255) NULL COMMENT '二次验证密钥，AES-GCM 加密',
  role_codes      VARCHAR(255) NOT NULL DEFAULT '',
  enabled         TINYINT(1)   NOT NULL DEFAULT 1,
  must_change_pwd TINYINT(1)   NOT NULL DEFAULT 1,
  last_login_at   DATETIME     NULL,
  last_login_ip   VARCHAR(45)  NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台账号';

CREATE TABLE admin_role (
  code        VARCHAR(32) NOT NULL PRIMARY KEY,
  name        VARCHAR(32) NOT NULL,
  permissions TEXT        NOT NULL COMMENT 'JSON 权限点数组',
  updated_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台角色';

CREATE TABLE admin_audit_log (
  id         BIGINT       NOT NULL PRIMARY KEY,
  admin_id   BIGINT       NULL,
  admin_name VARCHAR(32)  NULL,
  action     VARCHAR(64)  NOT NULL,
  target     VARCHAR(255) NULL,
  detail     TEXT         NULL COMMENT '参数摘要，密钥类字段已打码',
  success    TINYINT(1)   NOT NULL,
  ip         VARCHAR(45)  NULL,
  trace_id   VARCHAR(64)  NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_admin (admin_id, created_at),
  KEY idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台操作审计';

INSERT INTO admin_role (code, name, permissions) VALUES
 ('operator', '运营', '["dashboard:read","user:read","notice:write","config:read","flag:write","privacy:read"]'),
 ('ai_admin', 'AI 配置', '["dashboard:read","ai:read","ai:write","config:read"]'),
 ('auditor', '审计', '["dashboard:read","audit:read","privacy:read","user:read","ai:read"]');
