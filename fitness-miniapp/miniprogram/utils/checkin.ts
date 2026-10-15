// 打卡：本周哪几天打过卡
import { DAY_MS, mondayOf, toIso, today, todayWeekday } from './date';

/** 庆祝页里的本周一到周日：打过卡的日子打勾，今天高亮 */
export function checkinWeek(days: string[]): { l: string; on: boolean; today: boolean }[] {
  const wd = todayWeekday(), mon = mondayOf(today()), set = new Set(days || []);
  return ['一', '二', '三', '四', '五', '六', '日'].map((l, i) => ({ l, today: i === wd, on: set.has(toIso(new Date(mon.getTime() + i * DAY_MS))) }));
}

/** 本周已打卡天数 */
export function checkinsThisWeek(days: string[]): number {
  const m = toIso(mondayOf(today())), t = toIso(today());
  return (days || []).filter(d => d >= m && d <= t).length;
}
