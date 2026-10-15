// 连续记录（以周为主）+ 保护卡。纯函数，不读写任何状态，便于单测。
// - 本周训练次数 ≥ 计划次数 = 按计划完成，连续周数 +1
// - 每连续 4 周按计划完成送 1 张保护卡，最多存 2 张
// - 没完成：有卡自动用 1 张，连续周数不变；没卡则从这周重新算（最长纪录保留）
// - 休息周：不结算、不扣卡
import { addDays } from './date';

export const CARD_EVERY = 4;
export const CARD_MAX = 2;

export interface StreakState { weeks: number; best: number; cards: number }
export type StreakEvent = 'done' | 'card' | 'used' | 'reset' | 'rest';
export interface SettleResult extends StreakState { event: StreakEvent }

/** 旧数据补默认值：没有保护卡字段时默认 1 张 */
export function normalize(g?: Partial<StreakState> | null): StreakState {
  const x = g || {};
  const weeks = Math.max(0, (x.weeks as number) | 0);
  return {
    weeks,
    best: Math.max(0, (x.best as number) | 0, weeks),
    cards: x.cards == null ? 1 : Math.max(0, Math.min(CARD_MAX, (x.cards as number) | 0))
  };
}

/** 再 Y 周送 1 张保护卡（存满时返回 null） */
export function nextCardIn(weeks: number, cards: number | null | undefined): number | null {
  if (cards != null && cards >= CARD_MAX) return null;
  return CARD_EVERY - (weeks % CARD_EVERY);
}

/** 结算一周：card = 完成且发了卡；used = 用掉 1 张保护卡 */
export function settleWeek(st: Partial<StreakState> | null, week: { done: boolean; rest: boolean }): SettleResult {
  const s = normalize(st);
  if (week.rest) return { ...s, event: 'rest' };
  if (week.done) {
    const weeks = s.weeks + 1, gain = weeks % CARD_EVERY === 0 && s.cards < CARD_MAX;
    return { weeks, best: Math.max(s.best, weeks), cards: s.cards + (gain ? 1 : 0), event: gain ? 'card' : 'done' };
  }
  if (s.cards > 0) return { weeks: s.weeks, best: s.best, cards: s.cards - 1, event: 'used' };
  return { weeks: 0, best: s.best, cards: 0, event: 'reset' };
}

/** 结算事件对应的提示（不制造断签焦虑）；普通完成 / 休息周不提示 */
export function messageOf(r: SettleResult): [string, string] | null {
  if (r.event === 'used') return ['保护卡生效', `已用 1 张保护卡，连续 ${r.weeks} 周没断，剩 ${r.cards} 张`];
  if (r.event === 'reset') return ['新的一周', `连续周数从这周重新算，之前的记录都在，最长 ${r.best} 周`];
  if (r.event === 'card') return ['送你 1 张保护卡', `连续 ${r.weeks} 周按计划完成，哪周没练够会自动用上`];
  return null;
}

/**
 * 把上次结算之后、本周之前的每一周依次结算。
 * @param st      当前状态，settled = 已结算到的那周周一
 * @param thisMon 本周周一
 * @param weekOf  周一 → 这周是否完成 / 是否休息周
 */
export function catchUp(st: Partial<StreakState> & { settled?: string } | null, thisMon: string, weekOf: (mon: string) => { done: boolean; rest: boolean }) {
  let s: StreakState = normalize(st);
  let mon = st && st.settled;
  const events: SettleResult[] = [];
  if (!mon) return { state: { ...s, settled: addDays(thisMon, -7) }, events };
  for (let guard = 0; guard < 520; guard++) {
    const next = addDays(mon, 7);
    if (next >= thisMon) break;
    const r = settleWeek(s, weekOf(next));
    events.push(r);
    s = { weeks: r.weeks, best: r.best, cards: r.cards };
    mon = next;
  }
  return { state: { ...s, settled: mon }, events };
}
