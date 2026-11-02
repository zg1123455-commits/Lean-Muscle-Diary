// 饮食估算：交给 AI 逐样拆开（每样的份量和营养），程序相加得到这一餐；话里提到食物库里有的食物时，把它的每 100 克营养值作为参考一起发过去。
// AI 不可用时才按食物库粗估，并在来源里写明
import { aiAfter, aiReady, askAi, parseJson } from './ai';
import { cachedCatalog } from './catalog';
import { MEAL_SLOTS } from '../utils/constants';
import { localEstimate, macrosOf, sumEstimates } from '../utils/nutrition';
import type { Estimate } from '../utils/nutrition';
import { MEAL_TEXT_SYS, MEAL_VOICE_SYS } from '../utils/prompts';

/** AI 拆出来的一样食物 */
export interface MealItem extends Estimate { slot: string; name: string; portion: string }
/** 一条要记下的饮食：文字（逐样带份量）、合计、来源 */
export interface MealEntry extends Estimate { slot: string; text: string; by: string; items: MealItem[] }

/** 话里提到的食物库食物：每 100 克营养值，作为参考数据发给 AI */
export function foodReference(text: string): string {
  const hit = cachedCatalog('food').filter(f => [f.name, ...(f.aliases || [])].some(n => n.length > 1 && text.includes(n))).slice(0, 8);
  if (!hit.length) return '';
  return '参考营养值（每 100 克，来自食物库）：' + hit.map(f => {
    const P = f.per100;
    return `${f.name} ${P.kcal} kcal、蛋白质 ${P.protein} g、脂肪 ${P.fat} g、碳水 ${P.carb} g、膳食纤维 ${P.fiber} g` + (f.units[0] ? `（1 ${f.units[0].u}约 ${f.units[0].g} 克）` : '');
  }).join('；');
}

const num = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

/** AI 返回的 items → 每样食物（数值取整，餐次不合法时用默认） */
export function parseItems(j: { items?: any[] }, slot: string): MealItem[] {
  return (j.items || []).filter(x => x && x.name).slice(0, 12).map(x => ({
    slot: MEAL_SLOTS.includes(x.slot) ? x.slot : slot, name: String(x.name).slice(0, 20), portion: String(x.portion || '').slice(0, 24),
    p: num(x.protein), kcal: num(x.kcal), ...macrosOf(x)
  }));
}

/** 同一餐次的几样合成一条记录：文字写明每样的份量，营养相加 */
export function mergeItems(items: MealItem[], by: string): MealEntry[] {
  const slots = [...new Set(items.map(x => x.slot))];
  return slots.map(slot => {
    const xs = items.filter(x => x.slot === slot);
    return { slot, by, items: xs, text: xs.map(x => x.name + (x.portion ? `（${x.portion}）` : '')).join('、').slice(0, 200), ...sumEstimates(xs) };
  });
}

/**
 * 估算一段描述：many = 可以拆成几餐（「说一句」）；否则全部记到 slot。
 * AI 失败时按食物库粗估成一条
 */
export async function estimateMeal(text: string, slot: string, many: boolean): Promise<MealEntry[]> {
  const context = foodReference(text);
  try {
    if (!aiReady()) throw new Error('AI 不可用');
    const t = await askAi({
      scene: many ? 'meal_voice' : 'meal_text', system: many ? MEAL_VOICE_SYS : MEAL_TEXT_SYS, ...(context ? { context } : {}),
      messages: [{ role: 'user', content: many ? `用户说：「${text}」。没说是哪一餐的就算「${slot}」。` : text }]
    });
    const items = parseItems(parseJson(t), slot).map(x => (many ? x : { ...x, slot }));
    if (!items.length) throw new Error('empty');
    return mergeItems(items, `AI 估算 · ${items.length} 样`);
  } catch (e) {
    return [{ slot, text: text.slice(0, 200), by: aiReady() ? 'AI 没连上 · 按食物库粗估' : `按食物库粗估 · ${aiAfter()}更准`, items: [], ...localEstimate(text, cachedCatalog('food')) }];
  }
}
