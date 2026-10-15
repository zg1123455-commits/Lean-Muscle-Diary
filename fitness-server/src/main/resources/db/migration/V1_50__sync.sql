-- 用户数据快照（加密），第一阶段云端同步
CREATE TABLE user_snapshot (
  user_id    BIGINT     NOT NULL PRIMARY KEY,
  version    INT        NOT NULL,
  data_enc   MEDIUMTEXT NOT NULL COMMENT 'AES-GCM 加密的 JSON',
  size       INT        NOT NULL,
  updated_at DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户数据快照';
