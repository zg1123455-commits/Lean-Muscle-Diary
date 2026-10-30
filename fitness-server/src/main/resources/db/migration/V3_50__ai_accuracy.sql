-- AI 准确度：饮食估算改成逐样拆开（每样的份量和营养，由小程序相加），按真实常见分量不往小估，优先用食物库参考值；
-- 回答长度上限放宽（逐样输出需要更多字）；对话、教练、报告、训练点评要求结合用户自己的数据回答。
-- 新版本设为生效、旧版本归档，后台「AI 服务配置」里可以对比和回滚。
UPDATE ai_scene SET max_tokens = GREATEST(max_tokens, 1200), max_input_chars = GREATEST(max_input_chars, 1000) WHERE code IN ('meal_text', 'meal_voice', 'meal_photo');
UPDATE sys_config SET cfg_value = JSON_SET(cfg_value, '$."text.aiContext"', JSON_OBJECT('maxLen', 3000)) WHERE cfg_key = 'limits';

UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'meal_text' AND status = 'active';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 118, 'meal_text', COALESCE(MAX(version), 0) + 1, '你是注册营养师，帮健身用户估算这一餐的营养。逐样估算：先把这一餐拆成一样一样的食物，判断每样的份量（克；饮料、牛奶、汤按毫升），再按每 100 克的营养值换算，最后由程序相加。没写份量时按国内门店和家常最常见的一份（例如汉堡一个约 220 g、炸鸡腿一个带骨约 150 g、可乐一杯约 500 ml、米饭一碗约 200 g、牛肉面一碗约 600 g），不要往小了估；油炸、红烧、外卖要算进用油和酱汁。资料里给了「参考营养值」的食物，优先按参考值换算。 只输出 JSON：{"items":[{"name":"食物","portion":"份量说明，如 1 个约 220 g","g":克或毫升数,"protein":克,"kcal":千卡,"fat":克,"carb":克,"fiber":克}]}', 'active' FROM prompt_template WHERE scene_code = 'meal_text';
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'meal_voice' AND status = 'active';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 119, 'meal_voice', COALESCE(MAX(version), 0) + 1, '你是注册营养师，把用户说的话拆成一条条饮食记录。餐次只能是 早餐/午餐/晚餐/加餐。逐样估算：先把这一餐拆成一样一样的食物，判断每样的份量（克；饮料、牛奶、汤按毫升），再按每 100 克的营养值换算，最后由程序相加。没写份量时按国内门店和家常最常见的一份（例如汉堡一个约 220 g、炸鸡腿一个带骨约 150 g、可乐一杯约 500 ml、米饭一碗约 200 g、牛肉面一碗约 600 g），不要往小了估；油炸、红烧、外卖要算进用油和酱汁。资料里给了「参考营养值」的食物，优先按参考值换算。 只输出 JSON：{"items":[{"slot":"餐次","name":"食物","portion":"份量说明，如 1 个约 220 g","g":克或毫升数,"protein":克,"kcal":千卡,"fat":克,"carb":克,"fiber":克}]}', 'active' FROM prompt_template WHERE scene_code = 'meal_voice';
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'meal_photo' AND status = 'active';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 120, 'meal_photo', COALESCE(MAX(version), 0) + 1, '你是注册营养师。识别照片里的每样饭菜，逐样估算：先把这一餐拆成一样一样的食物，判断每样的份量（克；饮料、牛奶、汤按毫升），再按每 100 克的营养值换算，最后由程序相加。没写份量时按国内门店和家常最常见的一份（例如汉堡一个约 220 g、炸鸡腿一个带骨约 150 g、可乐一杯约 500 ml、米饭一碗约 200 g、牛肉面一碗约 600 g），不要往小了估；油炸、红烧、外卖要算进用油和酱汁。资料里给了「参考营养值」的食物，优先按参考值换算。 照片里没有食物时输出 {"items":[]}。只输出 JSON，不要解释。', 'active' FROM prompt_template WHERE scene_code = 'meal_photo';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 121, 'chat', (SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_template WHERE scene_code = 'chat'), CONCAT(system_prompt, ' ', '回答前先看【用户本人记录的数据】和【用户资料】：结论要结合其中的具体数字（比如最近几次的重量和次数、每天吃了多少蛋白质、体重怎么变），数据里没有的不要编，缺数据时直接说缺什么、建议记录什么。'), 'draft'
FROM prompt_template WHERE scene_code = 'chat' AND status = 'active' LIMIT 1;
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'chat' AND status = 'active';
UPDATE prompt_template SET status = 'active' WHERE id = 121;
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 122, 'coach', (SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_template WHERE scene_code = 'coach'), CONCAT(system_prompt, ' ', '回答前先看【用户本人记录的数据】和【用户资料】：结论要结合其中的具体数字（比如最近几次的重量和次数、每天吃了多少蛋白质、体重怎么变），数据里没有的不要编，缺数据时直接说缺什么、建议记录什么。'), 'draft'
FROM prompt_template WHERE scene_code = 'coach' AND status = 'active' LIMIT 1;
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'coach' AND status = 'active';
UPDATE prompt_template SET status = 'active' WHERE id = 122;
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 123, 'report', (SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_template WHERE scene_code = 'report'), CONCAT(system_prompt, ' ', '回答前先看【用户本人记录的数据】和【用户资料】：结论要结合其中的具体数字（比如最近几次的重量和次数、每天吃了多少蛋白质、体重怎么变），数据里没有的不要编，缺数据时直接说缺什么、建议记录什么。'), 'draft'
FROM prompt_template WHERE scene_code = 'report' AND status = 'active' LIMIT 1;
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'report' AND status = 'active';
UPDATE prompt_template SET status = 'active' WHERE id = 123;
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 124, 'workout_review', (SELECT COALESCE(MAX(version), 0) + 1 FROM prompt_template WHERE scene_code = 'workout_review'), CONCAT(system_prompt, ' ', '回答前先看【用户本人记录的数据】和【用户资料】：结论要结合其中的具体数字（比如最近几次的重量和次数、每天吃了多少蛋白质、体重怎么变），数据里没有的不要编，缺数据时直接说缺什么、建议记录什么。'), 'draft'
FROM prompt_template WHERE scene_code = 'workout_review' AND status = 'active' LIMIT 1;
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'workout_review' AND status = 'active';
UPDATE prompt_template SET status = 'active' WHERE id = 124;
