// 训练、饮食、身体的原始记录（以服务端为准，本机缓存一份供离线启动），以及由它们算出来的统计：
// 每个动作的历史曲线、体重曲线、身体测量对比、4 周周期总结、任意时间段汇总、「照搬昨天 / 常吃」。
// 纯计算、无界面依赖，可以在 Node 里测试。
import { STARTER } from '../utils/constants';
import type { PlanDay, PlanExercise } from '../utils/constants';
import { DAY_MS, daysBetween, fromIso, labelWithWeekday, mondayOf, monthDay, shortLabel, toIso, today } from '../utils/date';
import { oneDecimal, signed, thousands } from '../utils/format';

export interface SetRecord { w: number; r: number; f: string }
export interface ExerciseRecord { name: string; lo: number; hi: number; big: boolean; sets: SetRecord[] }
export interface WorkoutRecord { id?: string; clientId: string; date: string; dayName: string; planIndex: number; kcal: number; durationMin: number; exercises: ExerciseRecord[] }
/** 一条手记：心情 0–4；tags / summary / advice 是 AI 整理的结果 */
export interface DiaryRecord { clientId: string; date: string; text: string; mood: number | null; tags: string[]; summary: string | null; advice: string | null }
export interface MealRecord { id?: string; clientId: string; date: string; slot: string; text: string; protein: number; kcal: number; source: string; fat?: number | null; carb?: number | null; fiber?: number | null }
export interface BodyRecord {
  date: string; weight: number | null; bf: number | null; steps: number | null; sleep: number | null; cardio: number | null;
  waist: number | null; chest: number | null; arm: number | null; neck: number | null; hip: number | null;
  water: number | null; energy: number | null; supp: Record<string, boolean> | null; pain: string[] | null; painLevel: number | null;
}

/** 进步页「最近训练」里的一次训练：每个动作 [名称, '重量 × 次数·次数'] */
export interface SessionItem { id: string; d: string; t: string; vol: number; ex: [string, string][] }
/** 曲线上的一个点 */
export interface ChartRow { d: Date; lbl: string; v: number; w?: number; r?: number }
/** 身体测量：[M/D, 第几天, 体重, 腰围, 胸围, 体脂率] */
export type PhotoRow = [string, number, number, number, number, number];

export interface CycleSummary {
  cur: string; curSub: string; k: string; h: string; doneWeeks: number;
  stats: [string, string, string][]; pr: [string, string][]; ai: string;
  /** 周期内训练次数 / 计划次数 */
  done: number; planned: number;
  /** 体重、腰围的变化：[项目, 变化值, 单位]，没有记录时变化值为 — */
  big: [string, string, string][];
}

/** 报告各时间段：[[训练次数, 日均蛋白质, 体重], [[段落标题, 内容]…]] */
export type ReportSample = [[string, string, string], [string, string][]];

export const volumeOf = (w: WorkoutRecord): number => Math.round(w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.w * s.r, 0), 0));

class RecordStore {
  workouts: WorkoutRecord[] = [];
  meals: MealRecord[] = [];
  body: BodyRecord[] = [];
  /** 手记（新的在前） */
  diary: DiaryRecord[] = [];
  /** 本机缓存或服务端的记录已经就绪（新装还没拉到记录前不做周结算） */
  ready = false;
  /** 第一条记录的日期 */
  firstDay: string | null = null;
  /** 每周计划训练几次（周结算用） */
  schedCount = 3;

  // ── 派生数据
  /** 每个负重动作每次训练的 [M/D, 最大重量, 对应次数]，至少 2 次才有 */
  hist: Record<string, [string, number, number][]> = {};
  /** 全部体重记录 */
  bodyWeights: ChartRow[] = [];
  /** 身体测量（腰围 / 胸围 / 体脂，缺的沿用上一次） */
  photoRows: PhotoRow[] = [];
  /** 身体测量第一次和最新一次的对比：[项目, 第一次, 最新, 变化] */
  photoDiff: [string, string, string, string][] = [];
  cycle: CycleSummary = { cur: '', curSub: '', k: '', h: '', stats: [], pr: [], ai: '', doneWeeks: 0, done: 0, planned: 12, big: [] };
  /** 「照搬昨天 / 常吃」：每一餐 [标签, 吃了什么, 蛋白质, 热量] */
  favorites: [string, string, number, number][] = [];

  constructor() {
    this.rebuild();
  }

  // ── 读取
  /** 补录 / 报告用：今天往前 off 天那天有没有训练 */
  workedOn(off: number): boolean {
    const d = toIso(new Date(today().getTime() + off * DAY_MS));
    return this.workouts.some(w => w.date === d);
  }
  /** 某周（周一）训练了几次 */
  weekCount(mon: string): number {
    const end = toIso(new Date(fromIso(mon).getTime() + 7 * DAY_MS));
    return this.workouts.filter(w => w.date >= mon && w.date < end).length;
  }
  /** 报告的结束日 / 开始日 */
  reportEnd(): string { return toIso(today()); }
  reportStart(): string { const t = toIso(today()); return this.firstDay && this.firstDay < t ? this.firstDay : t; }
  /** 开始使用第几天 */
  daysUsed(): number { return this.firstDay ? daysBetween(fromIso(this.firstDay), today()) + 1 : 1; }
  /** 自定义报告区间的快捷选项：[名称, 开始, 结束] */
  quickRanges(): [string, string, string][] {
    const t = today(), m0 = new Date(t.getFullYear(), t.getMonth(), 1), p0 = new Date(t.getFullYear(), t.getMonth() - 1, 1), p1 = new Date(t.getFullYear(), t.getMonth(), 0);
    return [['本月', toIso(m0), toIso(t)], ['上个月', toIso(p0), toIso(p1)], ['最近两周', toIso(new Date(t.getTime() - 13 * DAY_MS)), toIso(t)], ['开始至今', this.reportStart(), toIso(t)]];
  }
  /** 某动作历史最好重量（里程碑进度用） */
  bestOf(name: string): number {
    let b = 0;
    this.workouts.forEach(w => w.exercises.forEach(e => { if (e.name === name) e.sets.forEach(s => { if (s.w > b) b = s.w; }); }));
    return b;
  }
  /** 计划里某动作的「上次」：今天之前最近一次做这个动作的最大重量和那几组的次数；没有记录时用起始重量 */
  lastOf(e: { name: string; big?: boolean }): [number, number[]] {
    const t = toIso(today());
    for (const w of this.workouts) { // 已按日期倒序
      if (w.date >= t) continue;
      const x = w.exercises.find(y => y.name === e.name && y.sets.length);
      if (!x) continue;
      const top = Math.max(...x.sets.map(s => s.w));
      return [top, x.sets.filter(s => s.w === top).map(s => s.r)];
    }
    return [STARTER[e.name] != null ? STARTER[e.name] : e.big ? 20 : 5, []];
  }
  /** 计划里每个动作的「上次」换成真实记录 */
  withLast(plan: PlanDay[]): PlanDay[] {
    return plan.map(d => ({ ...d, ex: d.ex.map((e: PlanExercise) => ({ ...e, last: this.lastOf(e) })) }));
  }
  /** 进步页「最近训练」列表 */
  sessionList(): SessionItem[] {
    return this.workouts.map(w => ({
      id: w.clientId, d: labelWithWeekday(fromIso(w.date)), t: w.dayName, vol: volumeOf(w),
      ex: w.exercises.filter(e => e.sets.length).map(e => [e.name, `${e.sets[0].w || '自重'} × ${e.sets.map(s => s.r).join('·')}`] as [string, string])
    }));
  }
  /** 本周之前连续按计划完成的周数和历史最长（只用于给老用户初始化连续周数，之后按周结算） */
  weekStreak(): { weeks: number; best: number } {
    const target = Math.max(1, this.schedCount), cnt: Record<string, number> = {};
    this.workouts.forEach(w => { const k = toIso(mondayOf(fromIso(w.date))); cnt[k] = (cnt[k] || 0) + 1; });
    let best = 0, run = 0;
    const thisMon = mondayOf(today());
    const first = this.workouts.length ? mondayOf(fromIso(this.workouts[this.workouts.length - 1].date)) : thisMon;
    for (let d = new Date(first); d < thisMon; d = new Date(d.getTime() + 7 * DAY_MS)) {
      if ((cnt[toIso(d)] || 0) >= target) { run++; best = Math.max(best, run); } else run = 0;
    }
    return { weeks: run, best };
  }
  workoutByClientId(cid: string): WorkoutRecord | null { return this.workouts.find(w => w.clientId === cid) || null; }

  // ── 写入（每次都重算派生数据）
  setAll(r: { workouts?: WorkoutRecord[]; meals?: MealRecord[]; body?: BodyRecord[]; diary?: DiaryRecord[] }) {
    if (r.diary) this.diary = r.diary.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (r.workouts) this.workouts = r.workouts.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (r.meals) this.meals = r.meals.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (r.body) this.body = r.body.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    this.rebuild();
  }
  upsertWorkout(w: WorkoutRecord) { this.setAll({ workouts: [w, ...this.workouts.filter(x => x.clientId !== w.clientId)] }); }
  removeWorkout(cid: string) { this.setAll({ workouts: this.workouts.filter(x => x.clientId !== cid) }); }
  upsertMeal(m: MealRecord) { this.setAll({ meals: [...this.meals.filter(x => x.clientId !== m.clientId), m] }); }
  removeMeal(cid: string) { this.setAll({ meals: this.meals.filter(x => x.clientId !== cid) }); }
  upsertDiary(d: DiaryRecord) { this.setAll({ diary: [d, ...this.diary.filter(x => x.clientId !== d.clientId)] }); }
  removeDiary(cid: string) { this.setAll({ diary: this.diary.filter(x => x.clientId !== cid) }); }
  upsertBody(b: BodyRecord) { this.setAll({ body: [...this.body.filter(x => x.date !== b.date), b] }); }

  // ── 派生数据
  rebuild() {
    const W = this.workouts, asc = W.slice().reverse(), B = this.body, M = this.meals, t = today();
    const dates = [...W.map(w => w.date), ...M.map(m => m.date), ...B.map(b => b.date)].sort();
    this.firstDay = dates[0] || this.firstDay;

    const h: Record<string, [string, number, number][]> = {};
    asc.forEach(w => w.exercises.forEach(e => {
      const ws = e.sets.filter(s => s.w > 0);
      if (!ws.length) return;
      const top = Math.max(...ws.map(s => s.w)), r = Math.max(...ws.filter(s => s.w === top).map(s => s.r));
      (h[e.name] = h[e.name] || []).push([shortLabel(fromIso(w.date)), top, r]);
    }));
    this.hist = Object.fromEntries(Object.entries(h).filter(([, v]) => v.length >= 2));

    this.bodyWeights = B.filter(b => b.weight != null).map(b => ({ d: fromIso(b.date), lbl: shortLabel(fromIso(b.date)), v: Number(b.weight) }));

    const ph: PhotoRow[] = [], last: Record<string, number> = {}, first = this.firstDay ? fromIso(this.firstDay) : t;
    B.forEach(b => {
      (['weight', 'waist', 'chest', 'bf'] as const).forEach(k => { if (b[k] != null) last[k] = Number(b[k]); });
      if (b.waist != null || b.chest != null || b.bf != null) ph.push([shortLabel(fromIso(b.date)), daysBetween(first, fromIso(b.date)) + 1, last.weight || 0, last.waist || 0, last.chest || 0, last.bf || 0]);
    });
    this.photoRows = ph;
    const photoChangeRow = (i: number, l: string, u: string): [string, string, string, string] => {
      const a = ph[0][i] as number, z = ph[ph.length - 1][i] as number, d = Math.round((z - a) * 10) / 10;
      return [l, `${oneDecimal(a)} ${u}`, `${oneDecimal(z)} ${u}`, d ? `${signed(d)} ${u}` : '持平'];
    };
    this.photoDiff = ph.length ? [photoChangeRow(2, '体重', 'kg'), photoChangeRow(3, '腰围', 'cm'), photoChangeRow(4, '胸围', 'cm'), photoChangeRow(5, '体脂率', '%')] : [];

    this.rebuildCycle();
    this.rebuildFavorites();
  }

  /** 4 周一个周期，从第一次训练那周的周一算起 */
  private rebuildCycle() {
    const W = this.workouts, t = today(), planned4 = Math.max(1, this.schedCount) * 4;
    if (!W.length) {
      this.cycle = {
        cur: '第 1 周期 · 还没开始', curSub: '完成第一次训练后开始计算', k: '第 1 周期', h: '还没有训练记录', doneWeeks: 0, pr: [], done: 0, planned: planned4,
        big: [['体重', '—', 'kg'], ['腰围', '—', 'cm']],
        stats: [['训练', `0 / ${planned4} 次`, '完成率 0%'], ['总容量', '0 kg', '练完自动累计'], ['体重', '—', ''], ['腰围', '—', '']],
        ai: '完成一个 4 周周期后，这里会总结这 4 周的变化。'
      };
      return;
    }
    const start = mondayOf(fromIso(W[W.length - 1].date)), since = daysBetween(start, t), idx = Math.floor(since / 28), week = Math.floor((since % 28) / 7) + 1;
    const cs = new Date(start.getTime() + idx * 28 * DAY_MS), ce = new Date(cs.getTime() + 27 * DAY_MS);
    // 有上一个完整周期就总结上一个，否则总结本周期到目前为止
    const ri = idx > 0 ? idx - 1 : idx, rs = new Date(start.getTime() + ri * 28 * DAY_MS), re = new Date(rs.getTime() + 27 * DAY_MS);
    const inRange = W.filter(w => { const d = fromIso(w.date); return d >= rs && d <= re; }).reverse();
    const vol = inRange.reduce((a, w) => a + volumeOf(w), 0);
    const weekVol = (k: number) => inRange.filter(w => Math.floor(daysBetween(rs, fromIso(w.date)) / 7) === k).reduce((a, w) => a + volumeOf(w), 0);
    const v1 = weekVol(0), v4 = weekVol(idx > 0 ? 3 : week - 1);
    const bodyValuesInCycle = (k: 'weight' | 'waist') => this.body.filter(b => b[k] != null && fromIso(b.date) >= rs && fromIso(b.date) <= re).map(b => Number(b[k]));
    const bodyDeltaRow = (k: 'weight' | 'waist', l: string, u: string): [string, string, string] => {
      const v = bodyValuesInCycle(k);
      return [l, v.length > 1 ? signed(Math.round((v[v.length - 1] - v[0]) * 10) / 10) || '0' : '—', u];
    };
    const bodyChange = (k: 'weight' | 'waist', u: string): [string, string] => {
      const v = bodyValuesInCycle(k);
      if (!v.length) return ['—', ''];
      const d = Math.round((v[v.length - 1] - v[0]) * 10) / 10;
      return [`${oneDecimal(v[0])} → ${oneDecimal(v[v.length - 1])} ${u}`, d ? `${signed(d)} ${u}` : '持平'];
    };
    const firstTop: Record<string, number> = {}, bestTop: Record<string, number> = {};
    inRange.forEach(w => w.exercises.forEach(e => {
      if (!e.big) return;
      const ws = e.sets.filter(s => s.w > 0);
      if (!ws.length) return;
      const top = Math.max(...ws.map(s => s.w));
      if (firstTop[e.name] == null) firstTop[e.name] = top;
      bestTop[e.name] = Math.max(bestTop[e.name] || 0, top);
    }));
    const pr: [string, string][] = Object.keys(firstTop).slice(0, 4).map(n => [n, `${oneDecimal(firstTop[n])} → ${oneDecimal(bestTop[n])} kg`]);
    const up = pr.filter(([n]) => bestTop[n] > firstTop[n]).map(([n]) => n);
    const done = inRange.length;
    this.cycle = {
      cur: `第 ${idx + 1} 周期 · 第 ${week} 周`,
      curSub: `还剩 ${daysBetween(t, ce) + 1} 天 · 完成 +200`,
      k: `第 ${ri + 1} 周期 · ${monthDay(rs)} – ${monthDay(re)}`,
      h: idx > 0 ? `4 周练了 ${done} 次${done >= planned4 ? '，一次没落' : `，计划 ${planned4} 次`}` : `本周期已练 ${done} 次 · 第 ${week} / 4 周`,
      doneWeeks: week - 1, done, planned: planned4,
      big: [bodyDeltaRow('weight', '体重', 'kg'), bodyDeltaRow('waist', '腰围', 'cm')],
      stats: [
        ['训练', `${done} / ${planned4} 次`, `完成率 ${Math.round(done / planned4 * 100)}%`],
        ['总容量', `${thousands(vol)} kg`, v1 && v4 && v4 !== v1 ? `最近一周比第 1 周 ${v4 > v1 ? '+' : '−'}${Math.round(Math.abs(v4 - v1) / v1 * 100)}%` : '练完自动累计'],
        ['体重', ...bodyChange('weight', 'kg')],
        ['腰围', ...bodyChange('waist', 'cm')]
      ],
      pr,
      ai: up.length ? `${up.join('、')}在涨，继续按计划一次比一次多一点。` : pr.length ? '重量还没有变化：先把每组次数做满，再加重。' : '完成大动作训练后，这里会显示每个动作的变化。'
    };
  }

  /** 某段时间（含首尾，'YYYY-MM-DD'）的汇总：[训练次数, 日均蛋白质, 体重 / 体重变化] + 训练、饮食、身体三段文字 */
  summarize(from: string, to: string, days: number): ReportSample {
    const inR = (x: { date: string }) => x.date >= from && x.date <= to;
    const W = this.workouts.filter(inR), M = this.meals.filter(inR), B = this.body.filter(inR);
    const mDays = new Set(M.map(m => m.date)).size, p = M.reduce((a, m) => a + (m.protein || 0), 0), kc = M.reduce((a, m) => a + (m.kcal || 0), 0);
    const avgP = mDays ? Math.round(p / mDays) : 0, avgK = mDays ? Math.round(kc / mDays) : 0;
    const ws = B.filter(b => b.weight != null).map(b => Number(b.weight)), sl = B.filter(b => b.sleep != null).map(b => Number(b.sleep));
    const wTxt = !ws.length ? (days === 1 ? '未记录' : '—') : days === 1 ? `${oneDecimal(ws[ws.length - 1])} kg` : `${signed(Math.round((ws[ws.length - 1] - ws[0]) * 10) / 10) || '0'} kg`;
    const sets = W.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0), vol = W.reduce((a, w) => a + volumeOf(w), 0);
    return [[`${W.length} 次`, `${avgP} g`, wTxt], [
      ['训练', W.length ? `${days} 天里练了 ${W.length} 次，共 ${sets} 组，总容量 ${thousands(vol)} kg。` : '这段时间还没有训练记录。'],
      ['饮食', mDays ? `记录了 ${mDays} 天饮食，蛋白质日均 ${avgP} g，热量日均 ${thousands(avgK)} kcal。` : '这段时间还没有饮食记录。'],
      ['身体', ws.length ? `体重 ${oneDecimal(ws[0])} → ${oneDecimal(ws[ws.length - 1])} kg${sl.length ? `，睡眠平均 ${oneDecimal(sl.reduce((a, x) => a + x, 0) / sl.length)} 小时` : ''}。` : '这段时间还没称体重。']
    ]];
  }

  /** 「照搬昨天 / 常吃」：昨天同一餐优先，其次这一餐最常吃的，再次所有餐里最常吃的 */
  private rebuildFavorites() {
    const y = toIso(new Date(today().getTime() - DAY_MS)), M = this.meals;
    const mostEaten = (list: MealRecord[]) => {
      const c: Record<string, { n: number; m: MealRecord }> = {};
      list.forEach(m => { c[m.text] = c[m.text] || { n: 0, m }; c[m.text].n++; });
      return Object.values(c).sort((a, b) => b.n - a.n)[0];
    };
    this.favorites = ['早餐', '午餐', '晚餐', '加餐'].map(slot => {
      const yd = M.filter(m => m.date === y && m.slot === slot).pop();
      if (yd) return [`昨天${slot}`, yd.text, yd.protein || 0, yd.kcal || 0] as [string, string, number, number];
      const f = mostEaten(M.filter(m => m.slot === slot)) || mostEaten(M);
      return f ? [`常吃 · ${f.n} 次`, f.m.text, f.m.protein || 0, f.m.kcal || 0] as [string, string, number, number] : ['', '', 0, 0] as [string, string, number, number];
    });
  }
}

/** 全局唯一的记录仓库 */
export const records = new RecordStore();
