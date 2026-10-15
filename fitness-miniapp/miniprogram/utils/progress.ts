// 进步页、训练记录页、个人纪录页共用的统计：最近训练按周分组、本周小结、个人纪录、新手阶段
import { records } from '../store/records';
import type { SessionItem } from '../store/records';
import type { AppState } from '../store/state';
import { C } from './colors';
import { DAY_MS, daysBetween, mondayOf, monthDay, parseMonthDay, today } from './date';
import { thousands } from './format';
import { currentPlan, e1rm } from './training';

/** 一次训练第一个动作的重量（判断「破纪录」用） */
const firstWeight = (x: SessionItem): number => { const m = /([\d.]+)/.exec((x.ex[0] || [])[1] || ''); return m ? +m[1] : 0; };

export interface SessionRow {
  id: string; day: string; wd: string; t: string; pr: boolean; hl: string; m: string;
  ex: { k: number; n: string; v: string }[];
}
export interface SessionWeek { k: number; h: string; sub: string; items: SessionRow[] }

/** 训练记录按周（周一开始）分组，最近的在前 */
export function sessionWeeks(s: AppState): SessionWeek[] {
  const thisMon = mondayOf(today()).getTime(), groups: SessionWeek[] = [];
  s.sess.forEach(x => {
    const d = parseMonthDay(x.d), k = mondayOf(d).getTime();
    let g = groups.find(y => y.k === k);
    if (!g) groups.push(g = { k, h: '', sub: '', items: [] });
    const older = s.sess.filter(y => y.t === x.t && parseMonthDay(y.d) < d), e0 = x.ex[0] || ['', ''];
    g.items.push({
      id: String(x.id), day: String(d.getDate()), wd: x.d.split(' ')[1] || '', t: x.t,
      pr: older.length > 0 && firstWeight(x) > Math.max(...older.map(firstWeight)),
      hl: `${e0[0]} ${String(e0[1]).replace(' × ', ' kg × ').replace('自重 kg', '自重')}`,
      m: `${x.ex.length} 个动作${x.vol ? ` · 容量 ${thousands(x.vol)} kg` : ' · 补录'}`,
      ex: x.ex.map(([n, v], k2) => ({ k: k2, n, v }))
    });
  });
  groups.forEach(g => {
    const diff = Math.round((thisMon - g.k) / (7 * DAY_MS)), vol = s.sess.filter(x => mondayOf(parseMonthDay(x.d)).getTime() === g.k).reduce((a, x) => a + (x.vol || 0), 0);
    g.h = diff === 0 ? '本周' : diff === 1 ? '上周' : `${monthDay(new Date(g.k))} 那周`;
    g.sub = `${g.items.length} 次${vol ? ` · 容量 ${thousands(vol)} kg` : ''}`;
  });
  return groups;
}

/** 本周小结：练了几次、训练容量、新纪录 */
export function weekSummary(s: AppState) {
  const thisMon = mondayOf(today()).getTime(), lastMon = thisMon - 7 * DAY_MS;
  const inWeek = (m: number) => s.sess.filter(x => mondayOf(parseMonthDay(x.d)).getTime() === m);
  const tw = inWeek(thisMon), lw = inWeek(lastMon), vol = (L: SessionItem[]) => L.reduce((a, x) => a + (x.vol || 0), 0), tv = vol(tw), lv = vol(lw);
  const wk0 = sessionWeeks(s).find(w => w.h === '本周'), prN = wk0 ? wk0.items.filter(x => x.pr).length : 0;
  const live = !s.wFin && s.wSets.some(x => x.length);
  return {
    done: String(tw.length),
    goal: `/ ${s.sched.days.length} 次训练${live ? ' · 今天进行中' : ''}`,
    stats: [
      { l: '训练容量', v: tv ? thousands(tv) + ' kg' : lv ? '上周 ' + thousands(lv) + ' kg' : '—', d: lv && tv ? '上周全周 ' + thousands(lv) + ' kg' : '本周练完自动累计', fg: C.n500 },
      { l: '新纪录', v: prN ? prN + ' 次' : '—', d: prN ? '本周破纪录' : '练完自动统计', fg: prN ? C.accent300 : C.n500 }
    ]
  };
}

export interface PrRow { n: string; w: number; r: number; d: string; gain: number; today?: boolean }

/** 每个动作的最好成绩（按估算 1RM），没有历史曲线的动作用计划里的「上次」，今天练出的更好成绩也算 */
export function prRows(s: AppState): { rows: PrRow[]; recent: number } {
  const rows: PrRow[] = [];
  Object.entries(records.hist).forEach(([k, v]) => {
    let b = v[0];
    v.forEach(x => { if (e1rm(x[1], x[2]) > e1rm(b[1], b[2])) b = x; });
    rows.push({ n: k, w: b[1], r: b[2], d: b[0], gain: e1rm(b[1], b[2]) - e1rm(v[0][1], v[0][2]) });
  });
  const seen = new Set(rows.map(r => r.n));
  s.plan.forEach(d => d.ex.forEach(e => {
    if (seen.has(e.name) || !e.last[1].length) return;
    seen.add(e.name);
    rows.push({ n: e.name, w: e.last[0], r: Math.max(...e.last[1]), d: '上次', gain: 0 });
  }));
  currentPlan(s).ex.forEach((e, i) => (s.wSets[i] || []).forEach(x => {
    const r = rows.find(y => y.n === e.name);
    if (r && r.w && e1rm(x.w, x.r) > e1rm(r.w, r.r)) Object.assign(r, { w: x.w, r: x.r, d: '今天', today: true });
  }));
  const from = today().getTime() - 29 * DAY_MS;
  const recent = rows.filter(r => r.today || (/^\d+\/\d+$/.test(r.d) && parseMonthDay(r.d).getTime() >= from && r.gain > 0)).length;
  return { rows, recent };
}

/** 进步页「个人纪录」那一行的说明 */
export function prSummary(s: AppState): string {
  const { rows, recent } = prRows(s);
  return `${rows.length} 个动作 · 近 30 天破纪录 ${recent} 次`;
}

/** 新手阶段（练了不到 3 次）：进度和还差什么 */
export function coldStart(s: AppState) {
  const cn = s.coldN || 0, cd = records.daysUsed();
  const step = (ok: boolean, t: string, d: string, left: string, i: number) => ({
    t, d, st: ok ? '已完成' : left, mark: ok ? '✓' : String(i + 1), bd: ok ? C.accent : C.n600, fg: ok ? C.accent200 : C.n400
  });
  return {
    k: `开始使用第 ${cd} 天 · 已练 ${cn} 次`,
    steps: [
      step(cn >= 1, '完成第 1 次训练', '记下每个动作的起始重量，训练记录从这里开始', '还差 1 次', 0),
      step(cn >= 3, '完成第 3 次训练', '进步曲线出现，能看到重量和次数的变化', `还差 ${3 - cn} 次`, 1),
      step(cn >= 3 && cd >= 7, '记录满 7 天', '生成第一份 AI 周报，附带下周调整建议', cd >= 7 ? `还差 ${3 - cn} 次训练` : `还差 ${7 - cd} 天`, 2)
    ],
    bars: ([['训练', cn, 3, '次'], ['记录天数', cd, 7, '天']] as [string, number, number, string][]).map(([l, n, m, u]) => ({ l, v: `${Math.min(n, m)} / ${m} ${u}`, pct: Math.round(Math.min(n, m) / m * 100) })),
    will: ['训练：每个动作是在稳步进步，还是卡住了', '饮食：哪几天蛋白质和热量没达标，缺在哪一餐', '下周建议：每条都写明依据，直接参考'],
    btn: cn ? `开始第 ${cn + 1} 次训练` : '开始第一次训练'
  };
}

/** 两个日期之间的天数（含首尾） */
export const spanDays = (a: Date, b: Date): number => daysBetween(a, b) + 1;
