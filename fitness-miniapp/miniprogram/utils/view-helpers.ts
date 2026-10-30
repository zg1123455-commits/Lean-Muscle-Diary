// 多个页面共用的视图数据（芯片、计划列表）
import { WD } from './constants';
import { C, accentAlpha } from './colors';
import { isRequired, planIndexOn, scheduleRows } from './training';
import type { PlanDay } from './constants';
import type { AppState } from '../store/state';

/** 一周七天的训练日芯片 */
export function dayChips(s: AppState) {
  const d = s.sched.days;
  return WD.map((l, k) => {
    const on = d.includes(k);
    return { k, l: l.slice(1), bd: on ? C.accent : C.divider, fg: on ? C.accent200 : C.n500, bg: on ? accentAlpha(14) : 'transparent' };
  });
}

/** 一个训练日的动作列表 */
export const exerciseRows = (day: PlanDay) =>
  day.ex.map((e, k) => ({ k, n: e.name, v: `${e.lo}–${e.hi} 次 × ${e.n} 组`, tag: isRequired(e) ? '必练' : '选练', tagFg: isRequired(e) ? C.accent300 : C.n500 }));

/** 排期 + 每天的动作列表（可展开） */
export function planList(s: AppState, open: Record<number, boolean>) {
  return scheduleRows(s).map((r, i) => {
    const day = s.plan[r.di];
    return { ...r, i, open: !!open[i], chev: open[i] ? 'rotate(90deg)' : 'none', cnt: `${day.ex.length} 个动作`, list: exerciseRows(day) };
  });
}

/** 每周七天各练什么：训练日名称或「休息」 */
export function weekRows(s: AppState) {
  return WD.map((l, wd) => {
    const di = planIndexOn(s.sched, s.plan.length, wd);
    return { wd, l, v: di >= 0 ? s.plan[di].day : '休息', fg: di >= 0 ? C.accent200 : C.n500, bd: di >= 0 ? C.accent : C.divider };
  });
}
