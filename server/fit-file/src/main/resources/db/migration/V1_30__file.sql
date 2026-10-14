-- 文件元数据（文件本体在 MinIO 私有桶）
CREATE TABLE file_object (
  id           BIGINT       NOT NULL PRIMARY KEY,
  user_id      BIGINT       NULL,
  purpose      VARCHAR(16)  NOT NULL COMMENT 'avatar / ai / health',
  object_key   VARCHAR(128) NOT NULL,
  content_type VARCHAR(64)  NOT NULL,
  size         BIGINT       NOT NULL,
  sha256       CHAR(64)     NOT NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id, purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='上传文件';
