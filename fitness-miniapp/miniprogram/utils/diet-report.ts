// 饮食报表：一段时间里每天的热量、蛋白质、膳食纤维，日均、达标天数、三大营养素占比、吃得最多的几样。纯计算，可在 Node 里测试
import type { MealRecord } from '../store/records';
import type { FoodInfo } from '../services/catalog';
import { addDays, fromIso, shortLabel } from './date';

export interface DayRow { d: string; lbl: string; kcal: number; p: number; fiber: number; n: number }
export interface DietReport {
  days: DayRow[];
  /** 有记录的天数 */
  logged: number;
  /** 有记录的日子平均每天 */
  avg: { kcal: number; p: number; fiber: number };
  /** 蛋白质达标的天数 */
  hit: number;
  /** 热量来自蛋白质 / 脂肪 / 碳水的百分比（只算带了脂肪和碳水的餐；都没有时为空） */
  macro: { p: number; fat: number; carb: number } | null;
  /** 吃得最多的几样：[名称, 次数] */
  top: [string, number][];
}

/** 一餐的文字拆成几样：去掉数量和单位，「米饭1碗、鸡胸肉150克」→ 米饭、鸡胸肉 */
const pieces = (text: string): string[] =>
  String(text || '').split(/[、，,；;+＋和\s]+/).map(x => x.replace(/[\d.]+\s*(g|克|ml|毫升|个|碗|杯|勺|份|片|块|根|盒|把|只|颗|串|罐|瓶|两|包|段|球|条)?/g, '').replace(/[（(].*?[)）]/g, '').trim()).filter(x => x.length > 1 && x.length <= 12);

export function dietReport(meals: MealRecord[], from: string, to: string, proteinGoal: number, foods: FoodInfo[] = []): DietReport {
  const inRange = meals.filter(m => m.date >= from && m.date <= to), days: DayRow[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const ms = inRange.filter(m => m.date === d);
    days.push({ d, lbl: shortLabel(fromIso(d)), kcal: ms.reduce((a, m) => a + (m.kcal || 0), 0), p: ms.reduce((a, m) => a + (m.protein || 0), 0), fiber: ms.reduce((a, m) => a + (m.fiber || 0), 0), n: ms.length });
  }
  const logged = days.filter(x => x.n), n = logged.length || 1;
  const withMacro = inRange.filter(m => m.fat != null && m.carb != null);
  const kp = withMacro.reduce((a, m) => a + m.protein * 4, 0), kf = withMacro.reduce((a, m) => a + (m.fat || 0) * 9, 0), kc = withMacro.reduce((a, m) => a + (m.carb || 0) * 4, 0), kt = kp + kf + kc;
  const names = foods.flatMap(f => [f.name, ...(f.aliases || [])].map(a => [a, f.name] as [string, string])).sort((a, b) => b[0].length - a[0].length);
  const count: Record<string, number> = {};
  inRange.forEach(m => pieces(m.text).forEach(x => { const hit = names.find(([a]) => x.includes(a)); const k = hit ? hit[1] : x; count[k] = (count[k] || 0) + 1; }));
  return {
    days, logged: logged.length,
    avg: { kcal: Math.round(logged.reduce((a, x) => a + x.kcal, 0) / n), p: Math.round(logged.reduce((a, x) => a + x.p, 0) / n), fiber: Math.round(logged.reduce((a, x) => a + x.fiber, 0) / n) },
    hit: logged.filter(x => x.p >= proteinGoal).length,
    macro: kt > 0 ? { p: Math.round(kp / kt * 100), fat: Math.round(kf / kt * 100), carb: 100 - Math.round(kp / kt * 100) - Math.round(kf / kt * 100) } : null,
    top: Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5)
  };
}
