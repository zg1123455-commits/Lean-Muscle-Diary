// 多个页面共用的视图数据（芯片、计划列表）
import { WD } from './constants';
import { C, accentAlpha } from './colors';
import { isRequired, scheduleRows } from './training';
import type { AppState } from '../store/state';

/** 一周七天的训练日芯片 */
export function dayChips(s: AppState) {
  const d = s.sched.days;
  return WD.map((l, k) => {
    const on = d.includes(k);
    return { k, l: l.slice(1), bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n500, bg: on ? accentAlpha(14) : 'transparent' };
  });
}

/** 排期 + 每天的动作列表（可展开） */
export function planList(s: AppState, open: Record<number, boolean>) {
  return scheduleRows(s).map((r, i) => {
    const day = s.plan[i % s.plan.length];
    return {
      ...r, i, di: i % s.plan.length, open: !!open[i], chev: open[i] ? 'rotate(90deg)' : 'none', cnt: `${day.ex.length} 个动作`,
      list: day.ex.map((e, k) => ({ k, n: e.name, v: `${e.lo}–${e.hi} 次 × ${e.n} 组`, tag: isRequired(e) ? '必练' : '选练', tagFg: isRequired(e) ? C.accent300 : C.n500 }))
    };
  });
}
