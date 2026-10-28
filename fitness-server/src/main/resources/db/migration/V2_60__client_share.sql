-- 分享卡片（「我的 → 分享给朋友」、右上角转发 / 朋友圈）：后台「系统参数」里可改标题和图片
-- imageUrl 留空用小程序内置的 5:4 分享图；填 https 图片地址（建议 500×400）则用该图
INSERT INTO sys_config (cfg_key, cfg_value, remark) VALUES
('client.share', '{"title": "薄肌日记 · 记训练、算饮食、看进步，AI 按你的记录给建议", "imageUrl": ""}', '分享卡片：title 标题；imageUrl 图片（https，5:4，留空用内置图）');
