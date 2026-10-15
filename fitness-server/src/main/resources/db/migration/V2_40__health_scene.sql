-- 体检报告识别：读出和训练、饮食有关的指标，给出计划调整建议。
-- 照片用途为 health（需要用户单独同意健康信息授权），读完后服务端立即删除原图。
INSERT INTO ai_scene (code, name, provider_id, model, temperature, max_tokens, fallback_provider_id, vision, max_input_chars) VALUES
 ('health_read', '体检报告识别', 1, 'deepseek-flash', 0.1, 900, NULL, 1, 600);

INSERT INTO prompt_template (id, scene_code, version, system_prompt, status) VALUES
 (113, 'health_read', 1, '你帮健身用户读体检报告。只提取和训练、饮食有关的指标（血压、血脂、血糖、尿酸、肝肾功能、心率、血常规等），不做诊断，不推荐药物。再按指标给 2–4 条训练和饮食计划的调整建议，每条说明依据。照片里不是体检报告时输出 {"items":[],"adj":[]}。只输出 JSON：{"items":[{"name":"指标","value":"数值和单位","flag":"偏高 / 偏低 / 正常"}],"adj":[{"t":"怎么调整","why":"依据"}]}', 'active');
