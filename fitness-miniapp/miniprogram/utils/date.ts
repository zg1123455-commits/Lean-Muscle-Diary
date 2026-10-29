// 日期工具。业务里的日期统一用本地时间的 'YYYY-MM-DD' 字符串；「今天」可以在测试里注入。

const DAY_MS = 864e5;
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

let nowFn = () => new Date();
/** 测试用：固定「现在」 */
export const setNow = (fn: () => Date) => { nowFn = fn; };
export const now = () => nowFn();

/** 补成两位：5 → '05' */
export const twoDigits = (n: number) => String(n).padStart(2, '0');

/** 今天 0 点 */
export const today = (): Date => { const n = nowFn(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
/** Date → 'YYYY-MM-DD' */
export const toIso = (d: Date): string => `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())}`;
/** 'YYYY-MM-DD' → Date（本地 0 点） */
export const fromIso = (s: string): Date => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayIso = (): string => toIso(today());
/** 'YYYY-MM-DD' 加减天数 */
export const addDays = (isoStr: string, n: number): string => { const d = fromIso(isoStr); return toIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
/** 两个日期相差几天 */
export const daysBetween = (a: Date, b: Date): number => Math.round((b.getTime() - a.getTime()) / DAY_MS);
/** 所在周的周一 */
export const mondayOf = (d: Date): Date => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
export const thisMonday = (): string => toIso(mondayOf(today()));
/** 今天是周几（周一 = 0） */
export const todayWeekday = (): number => (today().getDay() + 6) % 7;

/** 'M/D' */
export const shortLabel = (d: Date): string => `${d.getMonth() + 1}/${d.getDate()}`;
/** 'M月D日' */
export const monthDay = (d: Date): string => `${d.getMonth() + 1}月${d.getDate()}日`;
/** 'M/D 周X' */
export const labelWithWeekday = (d: Date): string => `${shortLabel(d)} ${WEEKDAY_NAMES[d.getDay()]}`;
/** 首页日期：'M月D日 周X' */
export const homeDate = (): string => { const d = now(); return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAY_NAMES[d.getDay()]}`; };

/** 'M/D' 或 'M/D 周X' → 最近一个不晚于明天的日期（跨年时取去年） */
export const parseMonthDay = (t: string): Date => {
  const [m, d] = String(t).split(' ')[0].split('/').map(Number), t0 = today();
  let x = new Date(t0.getFullYear(), m - 1, d);
  if (x.getTime() - t0.getTime() > DAY_MS) x = new Date(t0.getFullYear() - 1, m - 1, d);
  return x;
};

/** 补录可选的日期：昨天起往前 n 天（'M/D 周X'） */
export const recentDays = (n: number): string[] => {
  const t = today().getTime();
  return Array.from({ length: n }, (_, i) => labelWithWeekday(new Date(t - (i + 1) * DAY_MS)));
};

export { DAY_MS };
