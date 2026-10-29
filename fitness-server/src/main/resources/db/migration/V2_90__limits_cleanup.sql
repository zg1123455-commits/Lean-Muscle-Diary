-- 边界值表里删掉两个没有任何代码读取的项（后台改了也不生效，容易误导）：
--   profile.age   年龄只在小程序本机和偏好快照里，后端不单独校验
--   workout.sets  每个动作的组数由接口参数校验（WorkoutDTO），不读这一项
UPDATE sys_config SET cfg_value = JSON_REMOVE(cfg_value, '$."profile.age"', '$."workout.sets"') WHERE cfg_key = 'limits';
