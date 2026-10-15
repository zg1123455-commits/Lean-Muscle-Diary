-- 训练记录：一次训练一行，每组一行（个人纪录、进步曲线按组计算）
CREATE TABLE workout (
  id           BIGINT      NOT NULL PRIMARY KEY,
  user_id      BIGINT      NOT NULL,
  client_id    VARCHAR(64) NOT NULL COMMENT '客户端生成，幂等去重',
  work_date    DATE        NOT NULL,
  day_name     VARCHAR(8)  NOT NULL COMMENT '推 / 拉 / 腿',
  plan_index   INT         NOT NULL DEFAULT 0,
  volume       INT         NOT NULL DEFAULT 0 COMMENT '容量 kg = Σ 重量×次数',
  kcal         INT         NOT NULL DEFAULT 0,
  duration_min INT         NOT NULL DEFAULT 0,
  sets_count   INT         NOT NULL DEFAULT 0,
  created_at   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_client (user_id, client_id),
  KEY idx_user_date (user_id, work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='训练';

CREATE TABLE workout_set (
  id         BIGINT       NOT NULL PRIMARY KEY,
  workout_id BIGINT       NOT NULL,
  user_id    BIGINT       NOT NULL,
  exercise   VARCHAR(32)  NOT NULL,
  ex_seq     INT          NOT NULL COMMENT '动作在本次训练里的顺序',
  lo         INT          NOT NULL,
  hi         INT          NOT NULL,
  big        TINYINT(1)   NOT NULL DEFAULT 0,
  set_no     INT          NOT NULL COMMENT '0 = 只记了动作没做组',
  weight     DECIMAL(6,2) NOT NULL DEFAULT 0,
  reps       INT          NOT NULL DEFAULT 0,
  feel       VARCHAR(4)   NULL,
  KEY idx_workout (workout_id),
  KEY idx_user_ex (user_id, exercise)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='训练组';
