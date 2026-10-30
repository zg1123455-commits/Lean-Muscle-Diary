#!/usr/bin/env python3
"""从美国农业部 FoodData Central（SR Legacy，公共领域 CC0）生成食物库种子数据 src/main/resources/seed/foods.json：
    下载 https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip 并解压
    python3 -I fitness-server/tools/usda_foods.py <解压出的 CSV 目录> fitness-server/src/main/resources/seed/foods.json
L 里每行：[编码, 中文名, 分类, 别名(逗号分隔), USDA 描述（原文，精确匹配）, 常用份量「单位 克数」(| 分隔)]。
营养值取每 100 克：热量 1008、蛋白质 1003、脂肪 1004、碳水 1005、膳食纤维 1079。"""
import csv, json, os, sys
X = os.path.join(sys.argv[1], '')
L = [
# 主食
('rice','米饭','主食','白米饭','Rice, white, medium-grain, enriched, cooked','碗 200|两 50'),
('brown-rice','糙米饭','主食','糙米',"Rice, brown, medium-grain, cooked (Includes foods for USDA's Food Distribution Program)",'碗 200'),
('glutinous-rice','糯米饭','主食','糯米','Rice, white, glutinous, unenriched, cooked','碗 200'),
('oats','燕麦片','主食','燕麦,麦片,即食燕麦','Cereals, oats, regular and quick, not fortified, dry','份 40|勺 10'),
('oatmeal','燕麦粥','主食','','Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt','碗 250'),
('millet','小米','主食','小米粥','Millet, cooked','碗 200'),
('quinoa','藜麦','主食','','Quinoa, cooked','碗 150'),
('noodles','面条','主食','挂面,汤面,拉面','Pasta, cooked, enriched, without added salt','碗 300|两 100'),
('egg-noodles','鸡蛋面','主食','','Noodles, egg, enriched, cooked','碗 300'),
('rice-noodles','米粉','主食','米线,河粉','Rice noodles, cooked','碗 300'),
('white-bread','白面包','主食','吐司,面包','Bread, white, commercially prepared (includes soft bread crumbs)','片 30'),
('wholewheat-bread','全麦面包','主食','全麦吐司','Bread, whole-wheat, commercially prepared','片 30'),
('sweet-potato','红薯','主食','地瓜,番薯','Sweet potato, cooked, baked in skin, flesh, without salt','个 200'),
('potato','土豆','主食','马铃薯,洋芋','Potatoes, boiled, cooked without skin, flesh, without salt','个 150'),
('corn','玉米','主食','甜玉米,玉米粒','Corn, sweet, yellow, cooked, boiled, drained, without salt','根 100'),
('taro','芋头','主食','芋艿','Taro, cooked, without salt','个 100'),
('yam','山药','主食','淮山','Yam, cooked, boiled, drained, or baked, without salt','段 100'),
# 肉类
('chicken-breast','鸡胸肉','肉类','鸡胸,鸡脯肉','Chicken, broilers or fryers, breast, meat only, cooked, roasted','块 150|两 50'),
('chicken-thigh','鸡腿肉','肉类','鸡腿,去皮鸡腿','Chicken, broilers or fryers, thigh, meat only, cooked, roasted','个 100'),
('lean-beef','瘦牛肉','肉类','牛肉,牛腱,牛里脊','Beef, round, eye of round, roast, separable lean only, trimmed to 1/8" fat, select, cooked, roasted','份 100|两 50'),
('ground-beef','牛肉末','肉类','牛肉馅','Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned','份 100'),
('pork-tenderloin','猪里脊','肉类','里脊,瘦猪肉,猪肉','Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted','份 100|两 50'),
('pork-belly','五花肉','肉类','红烧肉','Pork, fresh, belly, raw','份 100'),
('pork-ribs','排骨','肉类','猪排骨,肋排','Pork, fresh, spareribs, separable lean and fat, cooked, braised','块 30'),
('lamb','羊肉','肉类','瘦羊肉,羊腿','Lamb, leg, shank half, separable lean only, trimmed to 1/4" fat, choice, cooked, roasted','份 100'),
('duck','鸭肉','肉类','','Duck, domesticated, meat only, cooked, roasted','份 100'),
('turkey-breast','火鸡胸','肉类','','Turkey, whole, breast, meat only, cooked, roasted','份 100'),
('ham','火腿片','肉类','火腿','Ham, sliced, regular (approximately 11% fat)','片 20'),
('bacon','培根','肉类','','Pork, cured, bacon, cooked, baked','片 10'),
# 水产
('salmon','三文鱼','水产','鲑鱼','Fish, salmon, Atlantic, farmed, cooked, dry heat','块 100'),
('tilapia','罗非鱼','水产','','Fish, tilapia, cooked, dry heat','份 100'),
('cod','鳕鱼','水产','','Fish, cod, Atlantic, cooked, dry heat','块 100'),
('mackerel','鲭鱼','水产','青花鱼,鲐鱼','Fish, mackerel, Atlantic, cooked, dry heat','条 150'),
('shrimp','虾仁','水产','虾,大虾,基围虾','Crustaceans, shrimp, cooked','份 100|只 10'),
('tuna','金枪鱼罐头','水产','金枪鱼,吞拿鱼',"Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)",'罐 120'),
('crab','螃蟹','水产','蟹','Crustaceans, crab, blue, cooked, moist heat','只 100'),
('squid','鱿鱼','水产','','Mollusks, squid, mixed species, raw','份 100'),
('clam','蛤蜊','水产','花甲,蛤','Mollusks, clam, mixed species, cooked, moist heat','份 100'),
# 蛋奶
('egg','鸡蛋','蛋奶','蛋,水煮蛋,煮鸡蛋','Egg, whole, cooked, hard-boiled','个 50'),
('egg-white','蛋白','蛋奶','鸡蛋白,蛋清','Egg, white, raw, fresh','个 33'),
('milk','全脂牛奶','蛋奶','牛奶,纯牛奶','Milk, whole, 3.25% milkfat, with added vitamin D','盒 250|杯 250'),
('milk-lowfat','低脂牛奶','蛋奶','','Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D','盒 250|杯 250'),
('milk-skim','脱脂牛奶','蛋奶','','Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)','盒 250|杯 250'),
('yogurt','无糖酸奶','蛋奶','酸奶,原味酸奶','Yogurt, plain, low fat','杯 200'),
('greek-yogurt','希腊酸奶','蛋奶','',"Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program)",'杯 150'),
('cheese','奶酪片','蛋奶','芝士,奶酪','Cheese, cheddar, sharp, sliced','片 20'),
('whey','乳清蛋白粉','蛋奶','蛋白粉,乳清','Beverages, Protein powder whey based','勺 30'),
# 豆制品
('tofu-firm','北豆腐','豆制品','老豆腐,豆腐','Tofu, firm, prepared with calcium sulfate and magnesium chloride (nigari)','块 100'),
('tofu-soft','嫩豆腐','豆制品','南豆腐,内酯豆腐','Tofu, soft, prepared with calcium sulfate and magnesium chloride (nigari)','盒 300'),
('soymilk','无糖豆浆','豆制品','豆浆','Soymilk (all flavors), unsweetened, with added calcium, vitamins A and D','杯 250'),
('edamame','毛豆','豆制品','','Edamame, frozen, prepared','碗 100'),
('black-beans','黑豆','豆制品','','Beans, black, mature seeds, cooked, boiled, without salt','碗 150'),
('chickpeas','鹰嘴豆','豆制品','','Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt','碗 150'),
('lentils','小扁豆','豆制品','扁豆','Lentils, mature seeds, cooked, boiled, without salt','碗 150'),
('mung-beans','绿豆','豆制品','绿豆汤','Mung beans, mature seeds, cooked, boiled, without salt','碗 150'),
# 蔬菜
('broccoli','西蓝花','蔬菜','西兰花,绿花菜','Broccoli, cooked, boiled, drained, without salt','份 150'),
('spinach','菠菜','蔬菜','','Spinach, cooked, boiled, drained, without salt','份 150'),
('bok-choy','小白菜','蔬菜','青菜,上海青,油菜','Cabbage, chinese (pak-choi), cooked, boiled, drained, without salt','份 150'),
('napa-cabbage','大白菜','蔬菜','白菜','Cabbage, chinese (pe-tsai), cooked, boiled, drained, without salt','份 150'),
('tomato','西红柿','蔬菜','番茄','Tomatoes, red, ripe, raw, year round average','个 150'),
('cucumber','黄瓜','蔬菜','','Cucumber, with peel, raw','根 200'),
('carrot','胡萝卜','蔬菜','红萝卜','Carrots, raw','根 100'),
('lettuce','生菜','蔬菜','罗马生菜','Lettuce, cos or romaine, raw','份 100'),
('mushroom','蘑菇','蔬菜','口蘑,白蘑菇','Mushrooms, white, raw','份 100'),
('shiitake','香菇','蔬菜','冬菇','Mushrooms, shiitake, cooked, without salt','份 100'),
('green-pepper','青椒','蔬菜','甜椒,菜椒','Peppers, sweet, green, raw','个 120'),
('eggplant','茄子','蔬菜','','Eggplant, cooked, boiled, drained, without salt','份 150'),
('celery','芹菜','蔬菜','西芹','Celery, raw','份 100'),
('onion','洋葱','蔬菜','','Onions, raw','个 150'),
('cauliflower','菜花','蔬菜','花菜,花椰菜','Cauliflower, cooked, boiled, drained, without salt','份 150'),
('green-beans','四季豆','蔬菜','豆角,芸豆','Beans, snap, green, cooked, boiled, drained, without salt','份 150'),
('pumpkin','南瓜','蔬菜','','Pumpkin, cooked, boiled, drained, without salt','份 150'),
('zucchini','西葫芦','蔬菜','','Squash, summer, zucchini, includes skin, cooked, boiled, drained, without salt','份 150'),
('lotus-root','莲藕','蔬菜','藕','Lotus root, cooked, boiled, drained, without salt','份 100'),
('asparagus','芦笋','蔬菜','','Asparagus, frozen, cooked, boiled, drained, without salt','份 100'),
('bean-sprouts','绿豆芽','蔬菜','豆芽','Mung beans, mature seeds, sprouted, cooked, boiled, drained, without salt','份 100'),
('kelp','海带','蔬菜','昆布','Seaweed, kelp, raw','份 100'),
# 水果
('apple','苹果','水果','',"Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)",'个 200'),
('banana','香蕉','水果','','Bananas, raw','根 120'),
('orange','橙子','水果','橙,脐橙','Oranges, raw, all commercial varieties','个 150'),
('grapes','葡萄','水果','提子','Grapes, red or green (European type, such as Thompson seedless), raw','串 150'),
('watermelon','西瓜','水果','','Watermelon, raw','块 250'),
('strawberry','草莓','水果','','Strawberries, raw','颗 15|盒 250'),
('blueberry','蓝莓','水果','','Blueberries, raw','盒 125'),
('kiwi','猕猴桃','水果','奇异果','Kiwifruit, green, raw','个 75'),
('pear','梨','水果','雪梨,梨子','Pears, raw','个 200'),
('peach','桃子','水果','黄桃,桃','Peaches, yellow, raw','个 150'),
('mango','芒果','水果','','Mangos, raw','个 200'),
('pineapple','菠萝','水果','凤梨','Pineapple, raw, all varieties','块 100'),
('cherry','樱桃','水果','车厘子','Cherries, sweet, raw','颗 8|把 100'),
('grapefruit','西柚','水果','葡萄柚','Grapefruit, raw, pink and red, all areas','个 250'),
('avocado','牛油果','水果','鳄梨','Avocados, raw, all commercial varieties','个 150'),
('dates','椰枣','水果','','Dates, medjool','颗 24'),
# 坚果
('almonds','杏仁','坚果','巴旦木','Nuts, almonds','把 25'),
('walnuts','核桃','坚果','核桃仁','Nuts, walnuts, english','把 25|个 5'),
('peanuts','花生','坚果','花生米','Peanuts, all types, dry-roasted, without salt','把 25'),
('cashews','腰果','坚果','','Nuts, cashew nuts, dry roasted, without salt added','把 25'),
('pistachios','开心果','坚果','','Nuts, pistachio nuts, dry roasted, without salt added','把 25'),
('sunflower-seeds','瓜子仁','坚果','葵花籽,瓜子','Seeds, sunflower seed kernels, dry roasted, without salt','把 25'),
('chia','奇亚籽','坚果','','Seeds, chia seeds, dried','勺 10'),
('sesame','芝麻','坚果','','Seeds, sesame seeds, whole, roasted and toasted','勺 10'),
('peanut-butter','花生酱','坚果','','Peanut butter, smooth style, without salt','勺 16'),
# 饮品
('coffee','黑咖啡','饮品','美式,咖啡','Beverages, coffee, brewed, prepared with tap water','杯 250'),
('tea','茶','饮品','红茶,绿茶','Beverages, tea, black, brewed, prepared with tap water','杯 250'),
('orange-juice','鲜榨橙汁','饮品','橙汁,果汁',"Orange juice, raw (Includes foods for USDA's Food Distribution Program)",'杯 250'),
('cola','可乐','饮品','汽水','Beverages, carbonated, cola, regular','罐 330'),
('beer','啤酒','饮品','','Alcoholic beverage, beer, regular, all','罐 330|瓶 500'),
# 零食调味
('olive-oil','橄榄油','零食调味','','Oil, olive, salad or cooking','勺 10'),
('cooking-oil','花生油','零食调味','食用油,油','Oil, peanut, salad or cooking','勺 10'),
('sugar','白糖','零食调味','糖,砂糖','Sugars, granulated','勺 10'),
('honey','蜂蜜','零食调味','','Honey','勺 20'),
('soy-sauce','酱油','零食调味','生抽','Soy sauce made from soy and wheat (shoyu)','勺 15'),
('dark-chocolate','黑巧克力','零食调味','巧克力','Chocolate, dark, 70-85% cacao solids','块 10'),
('cookies','曲奇饼干','零食调味','曲奇','Cookies, chocolate chip, refrigerated dough, baked','块 15'),
('soda-crackers','苏打饼干','零食调味','饼干','Crackers, saltines (includes oyster, soda, soup)','包 30'),
('potato-chips','薯片','零食调味','','Snacks, potato chips, plain, salted','包 40'),
('ice-cream','冰淇淋','零食调味','雪糕','Ice creams, vanilla','球 70'),
('sponge-cake','蛋糕','零食调味','海绵蛋糕','Cake, sponge, commercially prepared','块 60'),
]
foods={f['description']:f['fdc_id'] for f in csv.DictReader(open(X+'food.csv'))}
need={'1008':'kcal','1003':'protein','1004':'fat','1005':'carb','1079':'fiber'}
ids={foods.get(r[4]) for r in L}
nut={}
for r in csv.DictReader(open(X+'food_nutrient.csv')):
    if r['fdc_id'] in ids and r['nutrient_id'] in need:
        nut.setdefault(r['fdc_id'],{})[need[r['nutrient_id']]]=float(r['amount'])
out=[]; miss=[]
for code,zh,cat,al,desc,units in L:
    fid=foods.get(desc)
    if not fid: miss.append((zh,desc)); continue
    n=nut.get(fid,{})
    if 'kcal' not in n: miss.append((zh,'no kcal '+desc)); continue
    per={k: round(n.get(k,0.0),1) for k in ('kcal','protein','fat','carb','fiber')}
    per['kcal']=round(per['kcal'])
    out.append({'code':code,'name':zh,'category':cat,'aliases':[a for a in al.split(',') if a],'per100':per,
                'units':[{'u':u.split(' ')[0],'g':float(u.split(' ')[1])} for u in units.split('|')],'usda':int(fid)})
print('ok',len(out),'miss',miss, file=sys.stderr)
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
