// 饮食与喝水：每日目标、按食物库 / 本地食物表估算营养、推荐喝水量
import { FOOD, GOALS } from './constants';
import { oneDecimal, thousands } from './format';
import { currentPlan, dayCalc } from './training';
import type { AppState } from '../store/state';
import type { FoodInfo } from '../services/catalog';

/** 每日目标：蛋白质 = 体重 × 2（体重的斤数）；热量 = 基础代谢 × 1.45 + 目标调整（取 50 的整数倍） */
export function dailyTargets(s: AppState) {
  const p = s.profile, g = GOALS.find(x => x[0] === p.goal) || GOALS[2];
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === '男' ? 5 : -161);
  return { p: Math.round(p.weight * 2), kcal: Math.round((bmr * 1.45 + g[3]) / 50) * 50, g };
}

/** 今天已吃的蛋白质、热量 */
export const mealTotals = (s: AppState) => ({
  p: s.meals.reduce((a, m) => a + (m.p || 0), 0),
  kcal: s.meals.reduce((a, m) => a + (m.kcal || 0), 0),
  fiber: s.meals.reduce((a, m) => a + (m.fiber || 0), 0)
});

/** 每天膳食纤维目标（《中国居民膳食指南》建议 25–30 g） */
export const FIBER_GOAL = 25;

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

const UNITS = '个|碗|杯|勺|份|片|块|根|盒|把|只|颗|串|罐|瓶|两|包|段|球|条';
const AMOUNT_AFTER = new RegExp(`^[^\\d，,]{0,2}?(\\d+(?:\\.\\d+)?)\\s*(g|克|ml|毫升|${UNITS})?`), AMOUNT_BEFORE = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNITS})?$`);

/** 文字里第 i 个字开始是一样食物，读它前后写的数量和单位：「鸡胸肉150克」「两个鸡蛋」；没写时为空 */
function amountNear(w: string, i: number, len: number): { q: number; u: string } | null {
  const ma = cnNumber(w.slice(i + len, i + len + 8)).match(AMOUNT_AFTER), mb = cnNumber(w.slice(Math.max(0, i - 4), i)).match(AMOUNT_BEFORE);
  if (ma) return { q: +ma[1], u: ma[2] || '' };
  if (mb) return { q: +mb[1], u: mb[2] || '' };
  return null;
}

/** 一份估算：蛋白质、热量，以及（食物库里有的）脂肪、碳水、膳食纤维 */
export interface Estimate { p: number; kcal: number; fat?: number; carb?: number; fiber?: number }
const MACROS = ['fat', 'carb', 'fiber'] as const;

/** 食物库里的一样食物吃了多少克：写了克数按克数；写了单位按它的常用份量；只写数字（大于 20 当克数）；没写按 1 份 */
export function gramsOf(f: FoodInfo, a: { q: number; u: string } | null): number {
  const first = f.units[0] ? f.units[0].g : 100;
  if (!a) return first;
  if (/g|克|ml|毫升/.test(a.u)) return a.q;
  const unit = f.units.find(x => x.u === a.u);
  if (unit) return a.q * unit.g;
  if (a.u === '两') return a.q * 50;
  return !a.u && a.q > 20 ? a.q : a.q * first;
}

/** 按每 100 克的成分算 g 克的蛋白质、热量、脂肪、碳水、膳食纤维 */
export function nutrientsOf(f: FoodInfo, g: number): Required<Estimate> {
  const k = g / 100, P = f.per100;
  return { p: P.protein * k, kcal: P.kcal * k, fat: P.fat * k, carb: P.carb * k, fiber: P.fiber * k };
}

/** 几样合在一起，四舍五入到整数（热量取 10 的倍数） */
export function sumEstimates(list: Estimate[]): Estimate {
  const r: Estimate = { p: Math.round(list.reduce((a, x) => a + x.p, 0)), kcal: Math.round(list.reduce((a, x) => a + x.kcal, 0) / 10) * 10 };
  MACROS.forEach(k => { if (list.length && list.every(x => x[k] != null)) r[k] = Math.round(list.reduce((a, x) => a + (x[k] as number), 0)); });
  return r;
}

/** AI 返回的 JSON 里的脂肪、碳水、膳食纤维（没给或不是数字时不带） */
export function macrosOf(j: Record<string, unknown>): Pick<Estimate, 'fat' | 'carb' | 'fiber'> {
  const r: Pick<Estimate, 'fat' | 'carb' | 'fiber'> = {};
  MACROS.forEach(k => { const v = Number(j[k]); if (j[k] != null && isFinite(v) && v >= 0) r[k] = Math.round(v); });
  return r;
}

/**
 * 没有 AI 时粗估：先在食物库里找（名称、别名，长的先匹配），找不到的再查内置的简表；一样都没认出时给默认值。
 * 食物库认出的部分带脂肪、碳水、膳食纤维
 */
export function localEstimate(text: string, foods: FoodInfo[] = []): Estimate {
  let w = text;
  const parts: Estimate[] = [];
  const keys = foods.flatMap(f => [f.name, ...(f.aliases || [])].filter(n => n.length > 1).map(n => [n, f] as [string, FoodInfo])).sort((a, b) => b[0].length - a[0].length);
  for (const [key, f] of keys) {
    const i = w.indexOf(key);
    if (i < 0) continue;
    parts.push(nutrientsOf(f, gramsOf(f, amountNear(w, i, key.length))));
    w = w.slice(0, i) + ' '.repeat(key.length) + w.slice(i + key.length);
  }
  for (const [key, fp, fk, base] of FOOD) {
    const i = w.indexOf(key);
    if (i < 0) continue;
    const a = amountNear(w, i, key.length), q = a ? a.q : 1, u = a ? a.u : '';
    const f = /g|克|ml|毫升/.test(u) ? q / base : (base > 1 && q > 20 ? q / base : q);
    parts.push({ p: fp * f, kcal: fk * f });
    w = w.slice(0, i) + ' '.repeat(key.length) + w.slice(i + key.length);
  }
  return parts.length ? sumEstimates(parts) : { p: 15, kcal: 400 };
}

/** 今天推荐喝水量和计算明细（体重、身高、训练、步数） */
export function waterGoal(s: AppState): { g: number; parts: [string, number][] } {
  const p = s.profile, w = p.weight || 65, ht = p.height || 170, P = currentPlan(s), train = !dayCalc(s).rest, st = s.body.steps || 0;
  const parts: [string, number][] = [[`体重 ${oneDecimal(w)} kg × 30 ml`, Math.round(w * 30)], [`身高 ${ht} cm`, Math.round((ht - 170) * 10)]];
  if (train) parts.push([`今天${P.day}日训练（约 1 小时）`, 600]);
  if (s.wFin) parts.push(['已练完 · 补回出汗', 250]);
  if (st > 8000) parts.push([`步数 ${thousands(st)}`, Math.floor((st - 8000) / 1000) * 50]);
  return { g: Math.round(parts.reduce((a, x) => a + x[1], 0) / 50) * 50, parts: parts.filter(x => x[1]) };
}
