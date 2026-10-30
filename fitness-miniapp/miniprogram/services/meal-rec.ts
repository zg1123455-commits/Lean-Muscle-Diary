// 下一餐推荐：每次随机给 AI 三个不同的「方向」（按餐次），带上最近推荐过的和今天吃过的让它避开，
// 再从食物库随机抽几样高蛋白食物的每 100 克参考值，避免每次都推荐同几样。AI 不可用时本地推荐也避开最近推荐过的
import type { AppState } from '../store/state';
import { REC_LOCAL } from '../utils/constants';
import { cachedCatalog } from './catalog';

/** 记住最近推荐过的多少个 */
export const REC_SEEN_MAX = 24;

const DIRECTIONS: Record<string, string[]> = {
  早餐: ['包子 / 馒头 / 花卷配蛋奶', '粥 / 豆浆配鸡蛋', '鸡蛋饼 / 手抓饼 / 煎饼果子', '三明治 / 吐司', '牛肉面 / 馄饨 / 米粉', '便利店能买到的', '燕麦 / 谷物碗'],
  午餐: ['外卖盖饭 / 炒菜', '面 / 粉 / 米线', '饺子 / 馄饨', '轻食碗 / 沙拉', '麻辣烫 / 冒菜自选', '烧腊 / 卤味配饭', '日式 / 韩式简餐', '西式 / 汉堡选低脂的', '食堂家常菜', '砂锅 / 煲仔饭'],
  晚餐: ['家常自己做', '外卖盖饭 / 炒菜', '火锅 / 涮菜自选', '清淡汤面', '烤肉 / 烧烤选瘦的', '蒸菜 / 炖菜配杂粮', '饺子 / 馄饨', '轻食碗 / 沙拉', '日式 / 韩式简餐', '海鲜 / 河鲜'],
  加餐: ['便利店能买到的', '奶制品', '水果配坚果', '即食肉 / 蛋', '蛋白粉 / 代餐', '豆制品零食', '烘焙 / 谷物']
};

const shuffle = <T>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** 这次的三个方向（随机、不重复） */
export const pickDirections = (slot: string): string[] => shuffle(DIRECTIONS[slot] || DIRECTIONS['午餐']).slice(0, 3);

/** 食物库里随机几样高蛋白食物的参考值（每 100 克蛋白质 ≥ 8 g） */
function foodPool(n: number): string {
  return shuffle(cachedCatalog('food').filter(f => f.per100 && f.per100.protein >= 8)).slice(0, n)
    .map(f => `${f.name} 每100g 蛋白质${f.per100.protein}g ${f.per100.kcal}kcal`).join('；');
}

/** 发给 AI 的请求 */
export function recRequest(s: AppState, slot: string, day: string, goal: string, rp: number, rk: number): string {
  const seen = (s.recSeen || []).slice(-12), pool = foodPool(8);
  return [
    `今天${day}日，目标「${goal}」。下一餐是${slot}。还差蛋白质 ${rp} g、热量 ${rk} kcal。`,
    `今天已经吃过：${s.meals.map(m => m.slot + ' ' + m.text).join('；') || '无'}。`,
    seen.length ? `最近推荐过（这次别再推荐）：${seen.join('；')}。` : '',
    `这次的方向：${pickDirections(slot).map((d, i) => `${i + 1}. ${d}`).join(' ')}。`,
    pool ? `参考营养值（可选用，不必都用）：${pool}。` : '',
    '推荐 3 个选择。'
  ].filter(Boolean).join('\n');
}

/** 记住这次推荐的名称（新的在后） */
export const rememberRecs = (seen: string[] | undefined, names: string[]): string[] => [...(seen || []).filter(x => !names.includes(x)), ...names].slice(-REC_SEEN_MAX);

/** 本地推荐：先排除最近推荐过的，再按差的蛋白质和热量挑最合适的几个里随机 3 个 */
export function localRecs(seen: string[] | undefined, rp: number, rk: number): [string, number, number, string][] {
  const fresh = REC_LOCAL.filter(r => !(seen || []).includes(r[0])), pool = fresh.length >= 3 ? fresh : REC_LOCAL;
  const score = (r: [string, number, number, string]) => Math.abs(r[1] - rp) + Math.max(0, r[2] - rk) / 20;
  return shuffle([...pool].sort((a, b) => score(a) - score(b)).slice(0, 6)).slice(0, 3);
}
