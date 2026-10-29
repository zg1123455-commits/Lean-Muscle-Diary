-- 意见反馈（小程序「我的 → 意见反馈」）：反馈内容、可选联系方式，以及用户勾选后附带的本机操作日志（用于排查问题）
-- 操作日志只含时间、页面、接口路径与结果、报错信息，不含训练、饮食内容和 AI 对话。注销账号时一并删除
CREATE TABLE feedback (
  id          BIGINT       NOT NULL PRIMARY KEY,
  user_id     BIGINT       NOT NULL,
  content     VARCHAR(500) NOT NULL,
  contact     VARCHAR(64)  NULL,
  op_log      MEDIUMTEXT   NULL COMMENT '本机操作日志（用户勾选才有）',
  app_version VARCHAR(32)  NULL,
  status      TINYINT      NOT NULL DEFAULT 0 COMMENT '0 待处理 1 已处理',
  remark      VARCHAR(500) NULL COMMENT '处理备注（后台）',
  handled_by  BIGINT       NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id),
  KEY idx_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='意见反馈';
