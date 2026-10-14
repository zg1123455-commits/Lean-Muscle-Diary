-- 隐私协议版本、用户同意记录（同意记录长期留存，作为合规凭证）
CREATE TABLE privacy_policy (
  version      INT          NOT NULL PRIMARY KEY,
  title        VARCHAR(64)  NOT NULL,
  privacy_url  VARCHAR(255) NOT NULL,
  terms_url    VARCHAR(255) NOT NULL,
  summary      TEXT         NULL,
  effective_at DATETIME     NOT NULL,
  created_by   BIGINT       NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='隐私协议版本';

CREATE TABLE privacy_consent (
  id             BIGINT       NOT NULL PRIMARY KEY,
  user_id        BIGINT       NOT NULL,
  policy_version INT          NOT NULL,
  scope          VARCHAR(16)  NOT NULL COMMENT 'basic 基础 / health 体检报告等敏感信息',
  agreed_at      DATETIME     NOT NULL,
  revoked_at     DATETIME     NULL,
  ip             VARCHAR(45)  NULL,
  user_agent     VARCHAR(255) NULL,
  KEY idx_user_scope (user_id, scope, policy_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='隐私同意记录';

INSERT INTO privacy_policy (version, title, privacy_url, terms_url, summary, effective_at)
VALUES (1, '用户隐私保护指引 v1', 'https://www.example.com/privacy-v1.html', 'https://www.example.com/terms-v1.html',
        '首次版本：账号信息、健身数据、AI 处理、可选信息、用户权利', NOW());
