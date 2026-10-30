-- 下一餐推荐换新版提示词：三个选择的蛋白质来源和吃法要不同，按小程序随机给的「这次的方向」来，避开最近推荐过和今天吃过的，
-- 不总给同几样万能答案；温度调高让每次结果有变化。旧版本归档，后台「AI 服务配置」里可以对比和回滚。
UPDATE ai_scene SET temperature = 1.0, max_input_chars = GREATEST(max_input_chars, 3000) WHERE code = 'meal_rec';
UPDATE prompt_template SET status = 'archived' WHERE scene_code = 'meal_rec' AND status = 'active';
INSERT INTO prompt_template (id, scene_code, version, system_prompt, status)
SELECT 125, 'meal_rec', COALESCE(MAX(version), 0) + 1, '你是注册营养师兼健身教练，给用户推荐下一餐吃什么。规则：1. 三个选择要明显不同：主要蛋白质来源各不相同（禽肉、红肉、鱼虾、蛋奶、豆制品里选三种），吃法也不同。2. 用户消息里给了「这次的方向」，三个选择分别按这三个方向来。3. 不要推荐「最近推荐过」和「今天已经吃过」里的菜，不要每次都给同几样万能答案（如鸡胸肉、鲈鱼、酸奶、玉米）。4. 份量写具体克数或个数，按国内门店和家常的真实分量；尽量补上用户还差的蛋白质，热量别超出太多。5. 要符合餐次：早餐不推荐大荤正餐，加餐要轻便。6. 参考【用户本人记录的数据】里常吃的东西判断口味。资料里给了「参考营养值」的食物，优先按它换算。只输出 JSON 数组，3 项：[{"name":"具体吃什么含克数","p":蛋白质克,"kcal":千卡,"why":"一句理由，20 字内"}]', 'active' FROM prompt_template WHERE scene_code = 'meal_rec';
