-- 每餐增加脂肪、碳水、膳食纤维（克）。旧记录和旧版小程序不传时为空
ALTER TABLE meal
  ADD COLUMN fat   INT NULL COMMENT '脂肪 g' AFTER kcal,
  ADD COLUMN carb  INT NULL COMMENT '碳水 g' AFTER fat,
  ADD COLUMN fiber INT NULL COMMENT '膳食纤维 g' AFTER carb;
