-- 手机号快捷登录（微信手机号快速验证）：号码 AES-GCM 加密存储，列表 / 页面只显示打码后的号码
ALTER TABLE app_user
  ADD COLUMN phone_enc  VARCHAR(255) NULL COMMENT '手机号（AES-GCM 加密）' AFTER avatar_file_id,
  ADD COLUMN phone_mask VARCHAR(16)  NULL COMMENT '打码手机号，如 138****1234' AFTER phone_enc;
