// 饮食与喝水：每日目标、本地食物表估算、推荐喝水量
import { FOOD, GOALS } from './constants';
import { oneDecimal, thousands } from './format';
import { currentPlan, dayCalc } from './training';
import type { AppState } from '../store/state';

/** 每日目标：蛋白质 = 体重 × 2（体重的斤数）；热量 = 基础代谢 × 1.45 + 目标调整（取 50 的整数倍） */
export function dailyTargets(s: AppState) {
  const p = s.profile, g = GOALS.find(x => x[0] === p.goal) || GOALS[2];
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === '男' ? 5 : -161);
  return { p: Math.round(p.weight * 2), kcal: Math.round((bmr * 1.45 + g[3]) / 50) * 50, g };
}

/** 今天已吃的蛋白质、热量 */
export const mealTotals = (s: AppState) => ({
  p: s.meals.reduce((a, m) => a + (m.p || 0), 0),
  kcal: s.meals.reduce((a, m) => a + (m.kcal || 0), 0)
});

/** 下一餐（还没记的早 / 午 / 晚餐，都记了就是加餐） */
export const nextSlot = (s: AppState): string =>
  ['早餐', '午餐', '晚餐'].find(x => !s.meals.some(m => m.slot === x)) || '加餐';

const DIGITS: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
/** 中文数字转阿拉伯数字：「一百五十克」→「150克」 */
const cnNumber = (s: string) => s.replace(/[零一二两三四五六七八九十百]+/g, m => {
  let n = 0, c = 0;
  for (const ch of m) {
    if (ch === '百') { n += (c || 1) * 100; c = 0; } else if (ch === '十') { n += (c || 1) * 10; c = 0; } else c = DIGITS[ch];
  }
  return String(n + c);
});

/** 没有 AI 时按本地食物表粗估：认出食物和份量，算蛋白质和热量；一样都没认出时给默认值 */
export function localEstimate(text: string): { p: number; kcal: number } {
  let w = text, p = 0, k = 0, hit = 0;
  for (const [key, fp, fk, base] of FOOD) {
    const i = w.indexOf(key);
    if (i < 0) continue;
    hit++;
    const aft = cnNumber(w.slice(i + key.length, i + key.length + 8)), bef = cnNumber(w.slice(Math.max(0, i - 4), i));
    let q = 1, u = '';
    const ma = aft.match(/^[^\d，,]{0,2}?(\d+(?:\.\d+)?)\s*(g|克|ml|毫升|个|碗|杯|勺|份|片)?/), mb = bef.match(/(\d+(?:\.\d+)?)\s*(个|碗|杯|勺|份|片)?$/);
    if (ma) { q = +ma[1]; u = ma[2] || ''; } else if (mb) { q = +mb[1]; u = mb[2] || ''; }
    const f = /g|克|ml|毫升/.test(u) ? q / base : (base > 1 && q > 20 ? q / base : q);
    p += fp * f;
    k += fk * f;
    w = w.slice(0, i) + ' '.repeat(key.length) + w.slice(i + key.length);
  }
  return hit ? { p: Math.round(p), kcal: Math.round(k / 10) * 10 } : { p: 15, kcal: 400 };
}

/** 今天推荐喝水量和计算明细（体重、身高、训练、步数） */
export function waterGoal(s: AppState): { g: number; parts: [string, number][] } {
  const p = s.profile, w = p.weight || 65, ht = p.height || 170, P = currentPlan(s), train = !dayCalc(s.sched.days, s.plan.length).rest, st = s.body.steps || 0;
  const parts: [string, number][] = [[`体重 ${oneDecimal(w)} kg × 30 ml`, Math.round(w * 30)], [`身高 ${ht} cm`, Math.round((ht - 170) * 10)]];
  if (train) parts.push([`今天${P.day}日训练（约 1 小时）`, 600]);
  if (s.wFin) parts.push(['已练完 · 补回出汗', 250]);
  if (st > 8000) parts.push([`步数 ${thousands(st)}`, Math.floor((st - 8000) / 1000) * 50]);
  return { g: Math.round(parts.reduce((a, x) => a + x[1], 0) / 50) * 50, parts: parts.filter(x => x[1]) };
}
