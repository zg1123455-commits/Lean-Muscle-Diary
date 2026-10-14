-- 补充颈围、臀围的边界值
UPDATE sys_config SET cfg_value = JSON_SET(cfg_value, '$."body.neck"', JSON_OBJECT('min', 20, 'max', 80), '$."body.hip"', JSON_OBJECT('min', 50, 'max', 200))
WHERE cfg_key = 'limits';
